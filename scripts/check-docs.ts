/**
 * Machine-checked drift contract between the agent-facing docs and the code
 * (the agent-for-agents plan, issue #15). Dependency-free: Bun + TypeScript.
 *
 * Run via `bun run docs`. It fails when:
 *  1. a file path referenced by a doc does not exist (aliases resolve through
 *     package.json `imports`; `file:line` references and typed branch names
 *     are understood; gitignored names are exempt);
 *  2. a `shipped` terminology term is missing from a locale file, or a
 *     `planned` row carries no issue number;
 *  3. the routing table disagrees with `src/routes/`;
 *  4. docs or package scripts invoke banned package-manager commands, or a
 *     `bun run <script>` mention names an undefined script;
 *  5. an AGENTS.md rule bullet carries no `[enforced: …]` tag;
 *  6. a commit on the open task branch breaks the Conventional Commits
 *     subject contract (skipped when no local `main` ref exists).
 *
 * Fix drift by fixing the doc or the code — never by weakening a check.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const DOCS_DIR = path.join(ROOT, "docs");
const ROUTES_DIR = path.join(ROOT, "src", "routes");

/** Banned package-manager invocations ("npm install" style), not mere mentions. */
const BANNED_INVOCATION = /\b(?:npm|npx)\s+[a-z]/i;
/** Typed branch names (docs/git.md) look like paths but are not. */
const BRANCH_NAME =
    /^(?:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert|merge)\/[a-z0-9-]*$/i;
/** Root-level file references worth checking (everything else needs a slash). */
const ROOT_FILE =
    /^[A-Za-z0-9._-]+\.(?:md|ts|js|cjs|mjs|json|yaml|yml|pcss|svelte|svx|lock|example|txt|html)$/;
/** Conventional Commit subjects (docs/git.md) — full spec types. */
const CONVENTIONAL =
    /^(?:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(?:\([^)]+\))?!?: ./;
/** Merge commits carry the normative integration subject (docs/git.md). */
const MERGE_SUBJECT = /^merge: pull request #\d+ from \S+$/;
const SUBJECT_MAX = 72;
/** The AGENTS.md sections whose bullets are rules and must carry a tag. */
const RULE_SECTIONS = ["Rules", "Svelte 5", "Architecture", "Styling", "Code Review Standards"];
const ENFORCED_TAG = /\[enforced: (?:lint|check|drift|test|manual)\]/;

interface PkgJson {
    imports?: Record<string, string>;
    scripts?: Record<string, string>;
}

const failures: string[] = [];

function fail(message: string): void {
    failures.push(message);
}

function read(relative: string): string {
    return readFileSync(path.join(ROOT, relative), "utf8");
}

/** The agent-facing documents the path check covers. */
function docFiles(): string[] {
    const inDocs = readdirSync(DOCS_DIR)
        .filter((name) => name.endsWith(".md"))
        .map((name) => path.join("docs", name));
    return ["AGENTS.md", "README.md", "ARCHITECTURE.md", ...inDocs];
}

/** Top-level gitignore entries (names only) — exempt from existence checks. */
function gitignoredNames(): string[] {
    return read(".gitignore")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith("#"))
        .map((line) => line.replace(/^\//, "").split("/")[0]!);
}

/** Strips a trailing `:12` / `:12-34` line reference from a path token. */
function stripLineRef(token: string): string {
    return token.replace(/:\d+(?:-\d+)?$/, "");
}

/** Whether a backtick token should be treated as a repo path reference. */
function isPathLike(token: string): boolean {
    if (/\s/.test(token) || /[<>{}*$]/.test(token)) return false;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(token)) return false;
    if (token.startsWith("@")) return false;
    if (token.startsWith("nsc/")) return false; // ESLint plugin rule ids (eslint.config.ts)
    if (BRANCH_NAME.test(token)) return false;
    if (token.startsWith("#")) return true;
    if (token.startsWith("/")) return false;
    if (token.startsWith("./") || token.includes("/")) return true;
    return ROOT_FILE.test(token);
}

/** Maps an import alias to its target, or null when no imports key matches. */
function aliasTarget(token: string, imports: Record<string, string>): string | null {
    if (imports[token] !== undefined) return imports[token]!;
    const keys = Object.keys(imports)
        .filter((key) => key.endsWith("/*"))
        .sort((a, b) => b.length - a.length);
    const prefix = keys.find((key) => token.startsWith(key.slice(0, -1)));
    return prefix ? token.replace(prefix.slice(0, -1), imports[prefix]!.slice(0, -1)) : null;
}

/** Vite-style resolution: the raw target plus appended extensions. */
function candidates(target: string): string[] {
    return [target, `${target}.ts`, `${target}.js`, path.join(target, "index.ts")];
}

function checkReferencedPaths(docs: string[]): void {
    const pkg: PkgJson = JSON.parse(read("package.json"));
    const imports = pkg.imports ?? {};
    const ignored = gitignoredNames();
    for (const file of docs) {
        // Fenced code blocks are diagrams/examples; the routing table is
        // validated against src/routes/ by its own check — neither is a
        // repo-root path reference.
        const text = stripRoutingTable(read(file).replace(/```[\s\S]*?```/g, ""));
        for (const match of text.matchAll(/`([^`]+)`/g)) {
            const token = match[1]!;
            if (!isPathLike(token)) continue;
            if (/^#\d+$/.test(token)) continue;
            if (token.startsWith("#")) {
                const target = aliasTarget(token, imports);
                if (target === null) {
                    fail(`${file}: unknown import alias \`${token}\``);
                    continue;
                }
                checkExists(file, token, candidates(target));
            } else {
                const rel = stripLineRef(token).replace(/\/$/, "").replace(/^\.\//, "");
                if (ignored.includes(rel.split("/")[0]!)) continue;
                checkExists(file, token, [rel]);
            }
        }
    }
}

/** Removes the first table after the Routing heading (route groups are check 3's domain). */
function stripRoutingTable(md: string): string {
    const lines = md.split("\n");
    const start = lines.findIndex((line) => line.startsWith("## Routing"));
    if (start === -1) return md;
    let end = lines.length;
    for (let i = start; i < lines.length; i++) {
        if (i > start && lines[i]!.trim().startsWith("|")) {
            end = i;
            break;
        }
    }
    for (let i = end; i < lines.length; i++) {
        if (!lines[i]!.trim().startsWith("|")) {
            lines.splice(end, i - end);
            break;
        }
    }
    return lines.join("\n");
}

function checkExists(file: string, token: string, relPaths: string[]): void {
    const found = relPaths.some((rel) => existsSync(path.join(ROOT, rel)));
    if (!found) fail(`${file}: referenced path \`${token}\` does not exist`);
}

/** Parses the first markdown table after a `## heading`. */
function tableAfter(md: string, heading: string): string[][] {
    const lines = md.split("\n");
    const start = lines.findIndex((line) => line.startsWith(heading));
    if (start === -1) return [];
    const first = lines.findIndex((line, i) => i > start && line.trim().startsWith("|"));
    const rows: string[][] = [];
    for (const line of lines.slice(first)) {
        if (!line.trim().startsWith("|")) break;
        const cells = line
            .split("|")
            .slice(1, -1)
            .map((cell) => cell.trim());
        if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) continue;
        rows.push(cells);
    }
    return rows;
}

function checkTerminology(): void {
    const rows = tableAfter(read("ARCHITECTURE.md"), "## Messages & terminology");
    if (rows.length === 0 || !rows[0]!.includes("Status")) {
        fail("ARCHITECTURE.md: terminology table is missing or has no Status column");
        return;
    }
    const de = read("src/messages/languages/de.ts");
    const en = read("src/messages/languages/en.ts");
    for (const row of rows.slice(1)) {
        const [concept, german, english, status] = row;
        if (!concept || !german || !english || !status) {
            fail(`ARCHITECTURE.md: terminology row \`${row.join(" | ")}\` needs 4 filled cells`);
            continue;
        }
        if (status === "shipped") {
            assertTermsIn(de, german, "de.ts", concept);
            assertTermsIn(en, english, "en.ts", concept);
        } else if (!/^planned( #\d+)+$/.test(status)) {
            fail(
                `ARCHITECTURE.md: terminology row \`${concept}\` has invalid status \`${status}\``
            );
        }
    }
}

/** Terms are ` / `-separated; every one must appear in the locale file. */
function assertTermsIn(locale: string, cell: string, file: string, concept: string): void {
    const terms = cell
        .split(" / ")
        .map((term) => term.trim().replace(/^[„"']+|[„"']+$/g, ""))
        .filter((term) => term.length > 0);
    for (const term of terms) {
        if (!locale.includes(term)) {
            fail(`ARCHITECTURE.md: term \`${term}\` (${concept}) not found in ${file}`);
        }
    }
}

function checkRouteGroups(): void {
    const arch = read("ARCHITECTURE.md");
    const sectionStart = arch.indexOf("## Routing");
    const section = arch.slice(sectionStart, arch.indexOf("##", sectionStart + 4));
    for (const row of tableAfter(arch, "## Routing").slice(1)) {
        const group = (row[0] ?? "").replace(/`/g, "").replace(/\/$/, "");
        if (group === "/" || group === "top level" || group.length === 0) continue;
        if (!existsSync(path.join(ROUTES_DIR, group))) {
            fail(
                `ARCHITECTURE.md: routing table lists \`${group}\` but src/routes/${group} does not exist`
            );
        }
    }
    const dirs = readdirSync(ROUTES_DIR, { withFileTypes: true }).filter((e) => e.isDirectory());
    for (const dir of dirs) {
        if (!section.includes(dir.name)) {
            fail(`ARCHITECTURE.md: routing table does not mention src/routes/${dir.name}`);
        }
    }
}

function checkToolRules(docs: string[]): void {
    const pkg: PkgJson = JSON.parse(read("package.json"));
    const scripts = pkg.scripts ?? {};
    for (const [name, script] of Object.entries(scripts)) {
        if (/npm|npx/.test(script))
            fail(`package.json: script \`${name}\` uses a banned package manager`);
    }
    const defined = Object.keys(scripts);
    for (const file of docs) {
        const text = read(file);
        if (BANNED_INVOCATION.test(text)) fail(`${file}: invokes a banned package manager`);
        for (const match of text.matchAll(/bun run ([a-z][\w:-]*)/g)) {
            if (!defined.includes(match[1]!))
                fail(`${file}: \`bun run ${match[1]}\` is not a package.json script`);
        }
    }
}

function checkEnforcementTags(): void {
    const lines = read("AGENTS.md").split("\n");
    let section = "";
    let block: string[] | null = null;
    /** Ends the current rule block (bullet + indented continuation lines). */
    const flush = (): void => {
        if (block === null) return;
        if (!block.some((line) => ENFORCED_TAG.test(line))) {
            fail(
                `AGENTS.md: rule bullet in "${section}" carries no [enforced: …] tag: ${block[0]!.slice(0, 60)}…`
            );
        }
        block = null;
    };
    for (const line of lines) {
        const heading = /^## (.+)$/.exec(line);
        if (heading) {
            flush();
            section = heading[1]!.trim();
            continue;
        }
        if (/^- /.test(line)) {
            flush();
            if (RULE_SECTIONS.includes(section)) block = [line];
        } else if (block !== null && (/^\s+\S/.test(line) || line.trim().length === 0)) {
            block.push(line);
        } else {
            flush();
        }
    }
    flush();
}

function checkCommitSubjects(): void {
    try {
        execFileSync("git", ["rev-parse", "--verify", "main"], { cwd: ROOT, encoding: "utf8" });
    } catch {
        return;
    }
    let log: string;
    try {
        log = execFileSync("git", ["log", "--format=%H%x09%s%x09%P", "main..HEAD"], {
            cwd: ROOT,
            encoding: "utf8",
        });
    } catch (error) {
        fail(`check-docs: git log failed: ${String(error)}`);
        return;
    }
    for (const line of log.split("\n").filter((l) => l.length > 0)) {
        const [, subject, parents] = line.split("\t");
        const isMerge = (parents?.split(" ").filter(Boolean).length ?? 0) >= 2;
        if (isMerge) {
            if (subject && !MERGE_SUBJECT.test(subject))
                fail(`commit subject not a typed merge: ${subject}`);
        } else if (subject && (!CONVENTIONAL.test(subject) || subject.length > SUBJECT_MAX)) {
            fail(
                `commit subject is not a Conventional Commit (≤ ${SUBJECT_MAX} chars): ${subject}`
            );
        }
    }
}

function main(): void {
    const docs = docFiles();
    checkReferencedPaths(docs);
    checkTerminology();
    checkRouteGroups();
    checkToolRules(docs);
    checkEnforcementTags();
    checkCommitSubjects();
    if (failures.length > 0) {
        console.error(`docs: ${failures.length} drift failure(s)`);
        for (const failure of failures) console.error(`  - ${failure}`);
        process.exit(1);
    }
    console.log("docs: all drift checks green");
}

main();
