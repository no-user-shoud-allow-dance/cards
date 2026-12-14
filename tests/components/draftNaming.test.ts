import { describe, expect, test } from "bun:test";
import { resolveDraft } from "#components/model/draftNaming";
import { makeRawMarkdown, parseCollect } from "#lib/core/deck/parse";
import { parseDeckTitle } from "#lib/core/deck/identity";

// The #55 draft-naming rule as one matrix: uploads keep the file's own
// `# Titel`, else take the sanitized filename stem, else `Draft-{n}`;
// without a fallback filename (create / import / share) the draft
// keeps today's `Draft-{n}` naming.

/** The resolved source must parse, and its record name must be `title`. */
function parsesTo(source: string, title: string): void {
    const { doc, errors } = parseCollect(makeRawMarkdown(source));
    expect(errors).toHaveLength(0);
    expect(String(doc?.title)).toBe(title);
}

describe("resolveDraft: upload naming (fallback filename present)", () => {
    test("a source with its own H1 keeps title and source verbatim", () => {
        const src = "# Spanisch Vokabeln\n\namo - lieben\n";
        const draft = resolveDraft(src, "datei.md", "Draft-1");
        expect(draft).toEqual({ name: "Spanisch Vokabeln", source: src });
        parsesTo(draft.source, "Spanisch Vokabeln");
    });

    test("an untitled source takes the sanitized filename stem as the inserted H1", () => {
        const draft = resolveDraft("amo - lieben\n", "spanisch.md", "Draft-2");
        expect(draft.name).toBe("spanisch");
        expect(draft.source).toBe("# spanisch\namo - lieben\n");
        parsesTo(draft.source, "spanisch");
    });

    test("only the final extension is stripped, whitespace collapses", () => {
        const draft = resolveDraft("amo - lieben\n", "  Vokabeln. Teil 2.md ", "Draft-9");
        expect(draft.name).toBe("Vokabeln. Teil 2");
    });

    test("an empty stem falls back to Draft-{n} (today's rule)", () => {
        const draft = resolveDraft("amo - lieben\n", ".md", "Draft-3");
        expect(draft).toEqual({ name: "Draft-3", source: "# Draft-3\namo - lieben\n" });
    });

    test("an over-long stem is truncated to the title limit", () => {
        const stem = "s".repeat(120);
        const draft = resolveDraft("amo - lieben\n", `${stem}.md`, "Draft-4");
        expect(draft.name).toBe("s".repeat(100));
        parsesTo(draft.source, "s".repeat(100));
    });

    test("an over-long own title is truncated and rewritten so the file still parses", () => {
        const long = "l".repeat(120);
        const draft = resolveDraft(`# ${long}\namo - lieben\n`, "datei.md", "Draft-5");
        expect(draft.name).toBe("l".repeat(100));
        parsesTo(draft.source, "l".repeat(100));
    });

    test("a kept title is valid under parseDeckTitle (whitespace-heavy titles)", () => {
        // 105 raw chars, but collapsing the runs of spaces yields 44:
        // parseDeckTitle accepts it, so the source is kept verbatim.
        const own = ("ab" + "     ").repeat(15);
        expect(own.length).toBeGreaterThan(100);
        const src = `# ${own}\n\namo - lieben\n`;
        const draft = resolveDraft(src, "datei.md", "Draft-6");
        expect(draft.source).toBe(src);
        parsesTo(draft.source, parseDeckTitle(own));
    });
});

describe("resolveDraft: create/import/share naming (no fallback)", () => {
    test("the own H1 is overwritten with Draft-{n} — today's behavior", () => {
        const draft = resolveDraft("# Geteilter Stapel\n\namo - lieben\n", "", "Draft-7");
        expect(draft).toEqual({
            name: "Draft-7",
            source: "# Draft-7\n\namo - lieben\n",
        });
    });

    test("an untitled source also gets Draft-{n}", () => {
        const draft = resolveDraft("amo - lieben\n", "", "Draft-8");
        expect(draft).toEqual({ name: "Draft-8", source: "# Draft-8\namo - lieben\n" });
    });
});
