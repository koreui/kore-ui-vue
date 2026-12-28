/** Lo que entra y sale por el v-model de `KoreDatepicker`. */
import { parseDate, type DateUnit } from '../utils/date';

export type KoreDateMode = 'single' | 'range' | 'multiple';

/**
 * `YYYY-MM-DD`, o `YYYY-MM-DD HH:mm` con `with-time`. Un rango es `[inicio, fin]`.
 * Sin nada elegido se devuelve el mismo vacío que se recibió: `null`, `''` o `[]`.
 */
export type KoreDateModel<M extends KoreDateMode> = (M extends 'single' ? string : readonly (string | null)[]) | null | undefined;

export interface KoreDatePreset {
    label: string;
    start: string;
    end: string;
}

export interface KoreDateHelper {
    label: string;
    date: string;
}

export interface KoreDaySlot {
    /** `YYYY-MM-DD`. */
    date: string;
    /** El número del día. */
    day: string;
    selected: boolean;
    disabled: boolean;
    today: boolean;
    /** Es de otro mes. */
    outside: boolean;
    inRange: boolean;
}

export interface DateEntry {
    unit: string;
    time: string | null;
}

export function readEntries(value: unknown, mode: KoreDateMode, unit: DateUnit): DateEntry[] {
    const list = mode === 'single' ? [value] : Array.isArray(value) ? value : [];
    const entries = list.map((item) => parseDate(item, unit)).filter((entry) => entry !== null);
    return mode === 'range' ? entries.slice(0, 2) : entries;
}

export const writeEntry = (entry: DateEntry): string => (entry.time ? `${entry.unit} ${entry.time}` : entry.unit);

/** `null`, `''`, `[]` y `[null, null]` son «nada», y `isDirty` los distingue. */
export function isEmptyValue(value: unknown): boolean {
    return Array.isArray(value) ? value.every((item) => !item) : value === null || value === undefined || value === '';
}
