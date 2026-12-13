<script lang="ts">
    import Button from "#components/shared/ui/Button.svelte";
    import FullscreenOverlay from "#components/sharing/FullscreenOverlay.svelte";
    import { toastStore } from "#lib/state/toasts.svelte";
    import { UI } from "#messages/locale.svelte";

    let { onScan }: { onScan: (value: string) => void } = $props();

    // Frames are decoded in pure JS with jsQR, not the native
    // BarcodeDetector: that API is GMS-backed on Android and fails
    // silently without Play Services, and it is absent or disabled on
    // Firefox and iOS Safari (#32). jsQR is imported on demand, so the
    // main bundle stays untouched. Decoding runs on downscaled canvas
    // frames — small images keep the 300 ms loop fast on mobile CPUs.
    const FRAME_MAX_WIDTH = 480;

    let scanButton = $state<HTMLDivElement | null>(null);
    let video = $state<HTMLVideoElement | null>(null);
    let scanning = $state(false);

    let stream: MediaStream | null = null;
    let scanTimer: number | null = null;
    let decodeFrame: ((source: HTMLVideoElement) => string | null) | null = null;

    function scannerSupported(): boolean {
        return (
            typeof navigator !== "undefined" &&
            typeof navigator.mediaDevices?.getUserMedia === "function"
        );
    }

    function openScanner(): void {
        if (!scannerSupported()) {
            toastStore.error(UI.scannerUnsupported);
            return;
        }
        scanning = true;
    }

    function closeScanner(): void {
        scanning = false;
    }

    function stopCamera(): void {
        if (scanTimer !== null) {
            clearInterval(scanTimer);
            scanTimer = null;
        }
        stream?.getTracks().forEach((track) => track.stop());
        stream = null;
        decodeFrame = null;
        if (video) video.srcObject = null;
    }

    /**
     * Builds the per-session frame decoder: draws the video frame onto a
     * downscaled canvas and reads the QR content with jsQR (default
     * `inversionAttempts` also covers dark-theme QRs).
     */
    function makeDecoder(
        jsQR: (typeof import("jsqr"))["default"]
    ): (source: HTMLVideoElement) => string | null {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return () => null;
        return (source) => {
            if (!source.videoWidth) return null;
            const scale = Math.min(1, FRAME_MAX_WIDTH / source.videoWidth);
            canvas.width = Math.round(source.videoWidth * scale);
            canvas.height = Math.round(source.videoHeight * scale);
            ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
            const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
            return jsQR(image.data, image.width, image.height)?.data ?? null;
        };
    }

    function scan(): void {
        if (!decodeFrame || !video || video.readyState < video.HAVE_CURRENT_DATA) return;
        const value = decodeFrame(video);
        if (value) {
            closeScanner();
            onScan(value);
        }
    }

    /** Opens the camera and starts the decode loop; rejects on camera failure. */
    async function startCamera(element: HTMLVideoElement, isStale: () => boolean): Promise<void> {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            // The rear camera scans codes far more reliably.
            video: { facingMode: { ideal: "environment" } },
        });
        element.srcObject = stream;
        element.muted = true;
        await element.play();
        if (isStale()) return stopCamera();
        const { default: jsQR } = await import("jsqr");
        if (isStale()) return stopCamera();
        decodeFrame = makeDecoder(jsQR);
        scanTimer = window.setInterval(() => scan(), 300);
    }

    // Start the camera once the overlay's video element exists; the
    // cleanup stops it again when the overlay closes.
    $effect(() => {
        if (!scanning) return;
        const element = video;
        if (!element) return;
        let cancelled = false;
        void startCamera(element, () => cancelled).catch(() => {
            if (!cancelled) {
                // Close the overlay again — the toast explains what
                // happened.
                scanning = false;
                toastStore.error(UI.scannerCameraFailed);
            }
        });
        return () => {
            cancelled = true;
            stopCamera();
        };
    });
</script>

<div class="qr-scanner" bind:this={scanButton} tabindex="-1">
    <Button onclick={openScanner}>{UI.scanQrAction}</Button>
</div>

<FullscreenOverlay
    open={scanning}
    label={UI.scanQrAction}
    onclose={closeScanner}
    restoreFocus={() => scanButton}
>
    <div class="scanner-frame">
        <video bind:this={video} class="scanner-video" autoplay playsinline muted></video>
        <div class="scanner-reticle" aria-hidden="true"></div>
    </div>
    <p class="scanner-hint">{UI.scannerHint}</p>
</FullscreenOverlay>

<style lang="postcss">
    .qr-scanner {
        margin-top: 0.6rem;
    }

    .scanner-frame {
        position: relative;

        width: min(100%, 22rem);
        aspect-ratio: 1;
        overflow: hidden;

        border: 1px solid var(--border-strong);
        border-radius: var(--radius-lg);

        background: var(--scanner-bg);
        box-shadow: var(--shadow-card);
    }

    .scanner-video {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
    }

    /* Reticle: the square the QR code should be held into. */
    .scanner-reticle {
        position: absolute;
        inset: 12%;

        border: 2px solid color-mix(in srgb, var(--on-backdrop) 85%, transparent);
        border-radius: var(--radius-md);

        animation: reticle-pulse 2.2s ease-in-out infinite;

        pointer-events: none;
    }

    @keyframes reticle-pulse {
        50% {
            opacity: 0.45;
        }
    }

    .scanner-hint {
        margin: 0;

        color: color-mix(in srgb, var(--on-backdrop) 80%, transparent);
        font-size: var(--fs-3);
        line-height: 1.5;
        text-align: center;
    }
</style>
