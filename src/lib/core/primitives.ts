import { ErrorCode, NscError } from "#lib/core/errors";

/**
 * Branded value primitives. Plain `number`/`string` live only at the
 * edges (user input, wire, storage); inside the domain every invariant-
 * carrying value goes through the one checked constructor, which throws
 * `NscError` on violation.
 */

/** Non-negative integer timestamp in milliseconds since the Unix epoch. */
export type EpochMs = number & { readonly __brand: "EpochMs" };

export function makeEpochMs(value: number): EpochMs {
    if (!Number.isInteger(value) || value < 0) {
        throw new NscError(ErrorCode.EPOCH_INVALID, { value });
    }
    return value as EpochMs;
}

export function nowEpochMs(): EpochMs {
    return makeEpochMs(Date.now());
}

/**
 * Local calendar date `YYYY-MM-DD` (zero-padded). A learner's "today"
 * is their local evening, so the day never splits at UTC midnight —
 * the daily aggregates key on this, not on UTC days.
 */
export type DayKey = string & { readonly __brand: "DayKey" };

const DAY_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Formats local date components into the canonical `YYYY-MM-DD` form. */
function formatDayKey(year: number, month: number, day: number): string {
    return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * True when a string is a real calendar date in `YYYY-MM-DD` form
 * (overflow like `2023-02-30` is rejected). The storage edge guard —
 * persisted day keys go through this before they count as valid.
 */
export function isDayKey(value: string): boolean {
    const match = DAY_KEY_PATTERN.exec(value);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    // The local Date constructor normalizes overflow (Feb 30 → Mar 2),
    // so comparing the components back is a full calendar check.
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

/** The one checked constructor of DayKey: the local calendar date of a timestamp. */
export function makeDayKey(ms: EpochMs): DayKey {
    const date = new Date(ms);
    return formatDayKey(date.getFullYear(), date.getMonth() + 1, date.getDate()) as DayKey;
}

/** Parses a branded (hence valid) day key into its local date components. */
function dayKeyParts(day: DayKey): [number, number, number] {
    const match = DAY_KEY_PATTERN.exec(day);
    if (!match) throw new NscError(ErrorCode.DAY_KEY_INVALID, { day });
    return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/**
 * Shifts a day key by whole calendar days. The math runs on local date
 * components, so no UTC-midnight or DST shift can change the result.
 */
export function dayKeyAdd(day: DayKey, offsetDays: number): DayKey {
    const [year, month, dom] = dayKeyParts(day);
    const date = new Date(year, month - 1, dom + offsetDays);
    return formatDayKey(date.getFullYear(), date.getMonth() + 1, date.getDate()) as DayKey;
}

/** Monday-based weekday of a day key: 0 = Monday … 6 = Sunday. */
export function dayKeyWeekday(day: DayKey): number {
    const [year, month, dom] = dayKeyParts(day);
    return (new Date(year, month - 1, dom).getDay() + 6) % 7;
}

/** Non-empty array brand. */
export type NonEmptyArray<T> = readonly [T, ...T[]] & { readonly __brand: "NonEmptyArray" };

/** The one checked constructor of NonEmptyArray. */
export function makeNonEmptyArray<T>(items: readonly T[]): NonEmptyArray<T> {
    if (items.length === 0) {
        throw new NscError(ErrorCode.EMPTY_ARRAY);
    }
    return items as NonEmptyArray<T>;
}
