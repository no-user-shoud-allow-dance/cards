import { describe, expect, test } from "bun:test";
import { ErrorCode, NscError } from "#lib/core/errors";
import { TITLE_MAX_LENGTH } from "#lib/core/deck/identity";
import { applyRenamePattern } from "#components/model/renamePattern";

function expectCode(fn: () => unknown, code: ErrorCode): void {
    try {
        fn();
    } catch (e) {
        expect(e instanceof NscError && e.code === code).toBe(true);
        return;
    }
    throw new Error(`expected NscError ${code}`);
}

// The bulk-rename pattern of /manage (#61 D4): prefix, suffix,
// find/replace-all — validated through parseDeckTitle semantics, so a
// result that empties or over-lengthens a name is the title error.
describe("applyRenamePattern", () => {
    test("a plain prefix lands in front of the name", () => {
        expect(applyRenamePattern("Lektion 1", { prefix: "Latein – " })).toBe("Latein – Lektion 1");
    });

    test("a plain suffix lands behind the name", () => {
        expect(applyRenamePattern("Lektion 1", { suffix: " (alt)" })).toBe("Lektion 1 (alt)");
    });

    test("find/replace rewrites every occurrence", () => {
        expect(applyRenamePattern("Lektion 1 - Teil 1", { find: "1", replace: "2" })).toBe(
            "Lektion 2 - Teil 2"
        );
    });

    test("prefix, suffix and find/replace compose in that order", () => {
        expect(
            applyRenamePattern("Lektion 1", {
                prefix: "Latein ",
                suffix: "!",
                find: "Lektion",
                replace: "Kapitel",
            })
        ).toBe("Latein Kapitel 1!");
    });

    test("an empty pattern keeps the name (parseDeckTitle-normalized)", () => {
        expect(applyRenamePattern("  Lektion   1  ", {})).toBe("Lektion 1");
    });

    test("an empty replacement deletes every occurrence of find", () => {
        expect(applyRenamePattern("Lektion (Kopie)", { find: " (Kopie)" })).toBe("Lektion");
    });

    test("a result that empties the name is the title error", () => {
        expectCode(() => applyRenamePattern("Lektion", { find: "Lektion" }), ErrorCode.TITLE_EMPTY);
        expectCode(
            () => applyRenamePattern("  ", { find: " ", replace: " " }),
            ErrorCode.TITLE_EMPTY
        );
    });

    test("a result over 100 characters is the title error", () => {
        expectCode(
            () => applyRenamePattern("a".repeat(TITLE_MAX_LENGTH), { suffix: "b" }),
            ErrorCode.TITLE_TOO_LONG
        );
    });

    test("results collapse inner whitespace like parseDeckTitle", () => {
        expect(applyRenamePattern("Lektion", { prefix: "  Latein  ", suffix: "  " })).toBe(
            "Latein Lektion"
        );
    });
});
