import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import { decks } from "#components";
import { resolveDraft } from "#components/model/draftNaming";
import { core, stashDraftDeck, toastStore } from "#lib";
import { UI } from "#messages/locale.svelte";

/** The barebones deck (frontmatter + header, no cards) from static/decks/. */
async function barebonesSource(): Promise<string> {
    const response = await fetch("/decks/barebones-deck.md");
    if (!response.ok) throw new Error("barebones-deck.md missing");
    return response.text();
}

function gotoEditor(slug: string): void {
    goto(resolve("/(deck)/edit/[slug]", { slug }));
}

/**
 * The upload/import path of the entry workflow: creates the draft from
 * the given source (resolveDraft's naming) and opens its editor.
 * Invalid content (parse errors): the draft is still created, but
 * barebones, and the original source is stashed for the editor — the
 * editor opens with it and lists the parse errors there.
 */
async function draftFromContent(
    content: string,
    fallbackName: string,
    draftName: string
): Promise<void> {
    const { name, source } = resolveDraft(content, fallbackName, draftName);
    const result = await decks.createDraft(source);
    if (result.deck) return gotoEditor(result.deck.slug);
    // Invalid upload/import: keep the source for the editor, the
    // draft itself stays barebones — with the same resolved name.
    const { doc } = core.parseCollect(core.makeRawMarkdown(content));
    stashDraftDeck({
        raw: content,
        deckType: doc?.type ?? "english",
        name,
        title: null,
    });
    const fallback = await decks.createDraft(
        core.setDeckTitleSource(await barebonesSource(), name)
    );
    if (fallback.deck) return gotoEditor(fallback.deck.slug);
    toastStore.error(fallback.errors[0] ?? UI.draftCreateFailed);
}

/** The create path: an empty draft from the barebones template. */
async function draftFromTemplate(draftName: string): Promise<void> {
    try {
        const result = await decks.createDraft(
            core.setDeckTitleSource(await barebonesSource(), draftName)
        );
        if (result.deck) return gotoEditor(result.deck.slug);
        toastStore.error(result.errors[0] ?? UI.draftCreateFailed);
    } catch {
        toastStore.error(UI.templateLoadFailed);
    }
}

/**
 * The shared entry workflow of create/upload/import: creates a draft
 * deck in the folder "Drafts" and redirects to its editor. `content`
 * is the source put into the deck (uploaded file / shared link); null
 * uses the barebones deck.
 *
 * Naming (#55): a source with its own `# Titel` keeps it; an untitled
 * source takes the sanitized filename stem of `fallbackName` (the
 * upload passes the file's name); without either, the draft is named
 * `Draft-{n}` (n = latest + 1). Create/import/share pass no fallback:
 * they keep today's `Draft-{n}` naming.
 */
export async function startDraft(content: string | null, fallbackName?: string): Promise<void> {
    await decks.init();
    const draftName = decks.nextDraftName();
    if (content !== null) return draftFromContent(content, fallbackName ?? "", draftName);
    return draftFromTemplate(draftName);
}
