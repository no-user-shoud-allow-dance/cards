import { describe, expect, test } from "bun:test";
import { isMarkdownFile } from "#components/model/markdownFiles";

// The upload type guard (#54): the picker's `accept` filters the file
// dialog, but an OS "all files" selection bypasses it — every selected
// file is re-checked, so a foreign type becomes a visible result row
// instead of a silent skip.

describe("isMarkdownFile", () => {
    test(".md extension passes (no MIME from the OS)", () => {
        expect(isMarkdownFile({ name: "spanisch.md", type: "" })).toBe(true);
    });

    test("text/markdown MIME passes (extensionless name)", () => {
        expect(isMarkdownFile({ name: "stapel", type: "text/markdown" })).toBe(true);
    });

    test("the extension check is case-insensitive", () => {
        expect(isMarkdownFile({ name: "SPANISCH.MD", type: "" })).toBe(true);
    });

    test("a foreign MIME with an .md name still passes via the extension", () => {
        expect(isMarkdownFile({ name: "notiz.md", type: "application/octet-stream" })).toBe(true);
    });

    test("foreign types fail", () => {
        expect(isMarkdownFile({ name: "foto.png", type: "image/png" })).toBe(false);
        expect(isMarkdownFile({ name: "tabelle.csv", type: "text/csv" })).toBe(false);
        expect(isMarkdownFile({ name: "datei.txt", type: "text/plain" })).toBe(false);
    });
});
