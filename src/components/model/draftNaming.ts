import { draftTitleFor, setDeckTitleSource } from "#lib/core/deck/format";
import { TITLE_MAX_LENGTH } from "#lib/core/deck/identity";

/**
 * The draft-naming rule of #55 as a pure function — the companion of
 * the draft flow (`draftFlow.ts` is not bun-testable: it imports the
 * SvelteKit navigation and the reactive locale). One implementation
 * shared by the single-file path (`startDraft`) and the batch variant
 * (`createDraftFromFile`, #54).
 */

/** What a draft write needs: the deck's name and its writable source. */
export interface ResolvedDraft {
    name: string;
    source: string;
}

/**
 * Resolves a draft's name and writable source from raw content (#55).
 * With a fallback filename (upload): a source with its own `# Titel`
 * keeps it — the file's intended title is the deck's name, the source
 * is not rewritten; without one, the sanitized filename stem is
 * inserted as the H1; without a usable stem either, `draftName`
 * (`Draft-{n}`) applies. Without a fallback (create / import / share)
 * the draft keeps today's naming: `Draft-{n}` as the H1. An own title
 * that would not parse (over the length limit) is truncated and
 * rewritten — a name problem must not reject a readable file, and the
 * truncation is visible and fixable in the editor.
 */
export function resolveDraft(
    content: string,
    fallbackName: string,
    draftName: string
): ResolvedDraft {
    if (fallbackName === "") {
        return { name: draftName, source: setDeckTitleSource(content, draftName) };
    }
    const own = draftTitleFor(content, "");
    const name = (draftTitleFor(content, fallbackName) ?? draftName).slice(0, TITLE_MAX_LENGTH);
    // parseDeckTitle collapses inner whitespace before the length
    // check — mirror that, so a kept title always parses.
    const keepsOwnTitle = own !== null && own.replace(/\s+/g, " ").length <= TITLE_MAX_LENGTH;
    return {
        name,
        source: keepsOwnTitle ? content : setDeckTitleSource(content, name),
    };
}
