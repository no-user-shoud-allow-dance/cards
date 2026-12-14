/**
 * The upload type guard (#54): a file is a deck source when it carries
 * the `.md` extension or the `text/markdown` MIME type. The picker's
 * `accept` attribute filters the file dialog, but an OS "all files"
 * selection bypasses it — the flow re-checks every file so a foreign
 * type gets a visible result row instead of a silent skip. Pure on
 * (name, type), so it is bun-testable without DOM File objects.
 */
export function isMarkdownFile(file: { name: string; type: string }): boolean {
    return file.name.toLowerCase().endsWith(".md") || file.type === "text/markdown";
}
