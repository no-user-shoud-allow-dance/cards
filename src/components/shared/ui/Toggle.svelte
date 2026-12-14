<script lang="ts">
    import type { HTMLAttributes } from "svelte/elements";

    let {
        label,
        checked = $bindable(false),
        onchange,
        disabled = false,
        indeterminate = false,
        variant = "primary",
        size = "md",
        "aria-describedby": describedBy,
        ...rest
    }: {
        label: string;
        checked?: boolean;
        onchange?: (checked: boolean) => void;
        disabled?: boolean;
        /**
         * Renders the in-between state: knob centered; the native
         * checkbox property reports `aria-checked="mixed"`, and a
         * click checks the input (the caller's write resolves it).
         */
        indeterminate?: boolean;
        variant?: "primary" | "success" | "danger" | "warning" | "info" | "overview" | "tertiary";
        size?: "sm" | "md" | "lg";
        /** Wired onto the input (the control), never the label. */
        "aria-describedby"?: string;
    } & Omit<HTMLAttributes<HTMLLabelElement>, "onchange" | "aria-describedby"> = $props();
</script>

<label {...rest} class={["toggle", variant, size, rest.class]} class:disabled>
    <input
        type="checkbox"
        bind:checked
        {disabled}
        {indeterminate}
        aria-describedby={describedBy}
        onchange={(e) => onchange?.(e.currentTarget.checked)}
    />
    <span>{label}</span>
</label>

<style lang="postcss">
    .toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.65rem;
        color: var(--text-muted);
        font-size: var(--fs-4);
        font-weight: 500;
        cursor: pointer;
        user-select: none;

        &.disabled {
            opacity: 0.55;
            cursor: not-allowed;
        }

        & input {
            position: relative;
            appearance: none;
            flex: 0 0 auto;
            width: 2.1rem;
            height: 1.2rem;
            margin: 0;
            border: 1px solid var(--border-strong);
            border-radius: var(--radius-pill);
            background: var(--surface-soft);
            cursor: pointer;
            transition:
                background var(--transition-fast),
                border-color var(--transition-fast);
        }
    }

    .toggle input::after {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 0.78rem;
        height: 0.78rem;
        border-radius: 50%;
        transform: translateY(1px);
        background: var(--text-muted);
        content: "";
        transition:
            transform var(--transition-fast),
            background var(--transition-fast);
    }

    .toggle input:focus-visible {
        outline: 3px solid var(--focus-ring);
        outline-offset: 3px;
    }

    /* Between (md): the knob parks at the travel's midpoint while
       indeterminate. The checked rule follows, so a click on an
       in-between checkbox (native: checks it, `indeterminate` stays)
       immediately renders the on position. */
    .toggle input:indeterminate::after {
        transform: translateX(0.45rem) translateY(1px);
    }

    /* Default (md) thumb travel when checked. */
    .toggle input:checked::after {
        transform: translateX(0.9rem) translateY(1px);
    }

    /* ── Size variants ──────────────────────────────────────────── */
    .toggle.sm {
        gap: 0.5rem;
        font-size: var(--fs-3);
        & input {
            width: 1.7rem;
            height: 0.95rem;
        }
    }
    .toggle.sm input::after {
        width: 0.6rem;
        height: 0.6rem;
    }
    .toggle.sm input:indeterminate::after {
        transform: translateX(0.36rem) translateY(1px);
    }
    .toggle.sm input:checked::after {
        transform: translateX(0.72rem) translateY(1px);
    }

    .toggle.lg {
        gap: 0.75rem;
        font-size: var(--fs-5);
        & input {
            width: 2.5rem;
            height: 1.4rem;
        }
    }
    .toggle.lg input::after {
        width: 0.95rem;
        height: 0.95rem;
    }
    .toggle.lg input:indeterminate::after {
        transform: translateX(0.54rem) translateY(1px);
    }
    .toggle.lg input:checked::after {
        transform: translateX(1.08rem) translateY(1px);
    }

    /* ── Color variants (checked state) ─────────────────────────── */
    .toggle.primary input:checked {
        border-color: var(--primary);
        background: var(--primary);
    }
    .toggle.primary input:checked::after {
        background: var(--primary-on);
    }

    .toggle.success input:checked {
        border-color: var(--success-text);
        background: var(--success-text);
    }
    .toggle.success input:checked::after {
        background: var(--success-bg);
    }

    .toggle.danger input:checked {
        border-color: var(--danger-text);
        background: var(--danger-text);
    }
    .toggle.danger input:checked::after {
        background: var(--danger-bg);
    }

    .toggle.warning input:checked {
        border-color: var(--warning-text);
        background: var(--warning-text);
    }
    .toggle.warning input:checked::after {
        background: var(--warning-bg);
    }

    .toggle.info input:checked {
        border-color: var(--info-text);
        background: var(--info-text);
    }
    .toggle.info input:checked::after {
        background: var(--info-bg);
    }

    .toggle.overview input:checked {
        border-color: var(--overview);
        background: var(--overview);
    }
    .toggle.overview input:checked::after {
        background: var(--overview-on);
    }

    .toggle.tertiary input:checked {
        border-color: var(--tertiary);
        background: var(--tertiary);
    }
    .toggle.tertiary input:checked::after {
        background: var(--tertiary-on);
    }
</style>
