import { imageToken, KKIMG_SCHEME } from "#lib/core/deck/inline";
import {
    assertImageFile,
    IMAGE_ACCEPT,
    type ImageFileIssue,
} from "#lib/repositories/imagesRepository";
import { imagesStore } from "#lib/state/images.svelte";
import { toastStore } from "#lib/state/toasts.svelte";
import { UI } from "#messages/locale.svelte";

/**
 * The one insert path for local images („Lokale Bilder"): the editor's
 * paste/drop handlers and the toolbar's „Bild" button both come
 * through here — validate at the edge, store the blob (WebP
 * recompression and content-hash dedupe happen in the repository) and
 * build the `![alt](kkimg:hash)` token the editor inserts at the
 * caret. Rejections toast their message; null means "insert nothing".
 */

export { IMAGE_ACCEPT };

/** Alt text of an inserted image: the file name, without brackets or extension. */
function altOf(file: File): string {
    const name = (file.name.split(/[\\/]/).pop() ?? file.name).replace(/[[\]]/g, "");
    const withoutExt = name.replace(/\.[^.]+$/, "").trim();
    return withoutExt.length > 0 ? withoutExt : UI.imageInsert;
}

function toastIssue(issue: ImageFileIssue): void {
    toastStore.error(issue === "too-large" ? UI.imageTooLarge : UI.imageUnsupported);
}

/** Stores one image file and returns its markdown token, or null when rejected. */
export async function storeImageToken(file: File): Promise<string | null> {
    await imagesStore.init();
    if (!imagesStore.available) {
        toastStore.error(UI.imageStorageUnavailable);
        return null;
    }
    const issue = assertImageFile(file);
    if (issue !== null) {
        toastIssue(issue);
        return null;
    }
    try {
        const hash = await imagesStore.store(file);
        return imageToken({ alt: altOf(file), url: KKIMG_SCHEME + hash });
    } catch {
        toastStore.error(UI.saveFailed);
        return null;
    }
}
