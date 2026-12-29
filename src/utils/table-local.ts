/** Buscar, filtrar, ordenar y sumar cuando todas las filas están en el navegador. */
import type { KoreConfig } from '../config';
import { plainText } from './typeahead';
import { isEmptyFilter } from './table-query';
import { localeTag } from './text';
import type { KoreColumn, KoreFilterValue, KoreNumberRange, KoreTableFilter, KoreTableQuery } from './table-types';
import { cellText, dayIn, parseDate, valueAt } from './table-values';

const COMPARE = { '=': (a: number, b: number) => a === b, '>=': (a: number, b: number) => a >= b, '<=': (a: number, b: number) => a <= b, '>': (a: number, b: number) => a > b, '<': (a: number, b: number) => a < b };
/** Lo que se lee como texto. En las demás, «1» casaría con cualquier importe, fecha o color. */
const TEXT_TYPES = new Set<string | undefined>([undefined, 'text', 'badge', 'link']);
const isNothing = (value: unknown): boolean => value === null || value === undefined || value === '';

/** `timezone`: la de la columna. Se busca el día que se ve. */
function matches(filter: KoreTableFilter, wanted: KoreFilterValue, row: unknown, timezone: string): boolean {
    if (filter.match) return filter.match(row, wanted);
    const value = valueAt(row, filter.column ?? filter.key);
    switch (filter.type) {
        case 'select':
        case 'multiselect': {
            const list = (Array.isArray(wanted) ? wanted : [wanted]).map(String);
            return (Array.isArray(value) ? value : [value]).some((v) => list.includes(String(v)));
        }
        case 'boolean':
            return Boolean(value) === wanted;
        case 'number':
            return !isNothing(value) && COMPARE[filter.operator ?? '='](Number(value), wanted as number);
        case 'number-range': {
            const { min, max } = wanted as KoreNumberRange;
            return !isNothing(value) && (min == null || Number(value) >= min) && (max == null || Number(value) <= max);
        }
        case 'date':
            return dayIn(value, timezone) === wanted;
        case 'date-range': {
            const [from, to] = wanted as readonly (string | null)[];
            const day = dayIn(value, timezone);
            return day !== null && (!from || day >= from) && (!to || day <= to);
        }
        default:
            return !isNothing(value) && plainText(String(value)).includes(plainText(String(wanted)));
    }
}

export function filterRows<T>(rows: readonly T[], query: KoreTableQuery, columns: readonly KoreColumn[], filters: readonly KoreTableFilter[], config: KoreConfig): readonly T[] {
    const active = filters.filter((f) => !isEmptyFilter(query.filters[f.key])).map((filter) => {
        const column = columns.find((c) => c.key === (filter.column ?? filter.key));
        return { filter, timezone: (column?.type === 'date' && column.timezone) || config.chart.timezone };
    });
    const words = plainText(query.search).split(/\s+/).filter(Boolean);
    if (!active.length && !words.length) return rows;
    const marked = columns.filter((c) => c.searchable);
    const searched = marked.length ? marked : columns.filter((c) => c.searchable !== false && TEXT_TYPES.has(c.type) && !c.hidden);

    return rows.filter((row) => {
        if (!active.every(({ filter, timezone }) => matches(filter, query.filters[filter.key], row, timezone))) return false;
        if (!words.length) return true;
        const text = plainText(searched.map((c) => cellText(c, row, config)).join('\n'));
        return words.every((word) => text.includes(word));
    });
}

/** Un `decimal` de Laravel y una fecha llegan como texto: se ordenan por lo que valen. */
function sortable(value: unknown, type: KoreColumn['type']): string | number | null {
    if (isNothing(value)) return null;
    if (type === 'date') {
        const time = parseDate(value)?.date.getTime();
        if (time !== undefined) return time;
    }
    if (typeof value === 'string' && type !== 'number' && type !== 'progress') return value;
    const number = Number(value);
    if (!Number.isNaN(number)) return number;
    return typeof value === 'object' && !(value instanceof Date) ? String(value) : null;
}

export function sortRows<T>(rows: readonly T[], query: KoreTableQuery, columns: readonly KoreColumn[], config: KoreConfig): readonly T[] {
    if (!query.sorts.length) return rows;
    const collator = new Intl.Collator(localeTag(config.form.number.locale), { numeric: true, sensitivity: 'base' });
    const keys = query.sorts.map(({ key, direction }) => {
        const column = columns.find((c) => (c.sortKey ?? c.key) === key);
        return { at: column?.key ?? key, type: column?.type, sign: direction === 'desc' ? -1 : 1 };
    });
    const values = new Map(rows.map((row) => [row, keys.map(({ at, type }) => sortable(valueAt(row, at), type))]));

    return [...rows].sort((a, b) => {
        const [left, right] = [values.get(a)!, values.get(b)!];
        for (const [i, { sign }] of keys.entries()) {
            const [x, y] = [left[i]!, right[i]!];
            // Lo que no tiene valor va al final en los dos sentidos.
            if (x === null || y === null) {
                if (x === y) continue;
                return x === null ? 1 : -1;
            }
            const order = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
            if (order) return order * sign;
        }
        return 0;
    });
}

export function aggregateRows(column: KoreColumn, rows: readonly unknown[]): unknown {
    if (typeof column.aggregate === 'function') return column.aggregate(rows as any[]);
    if (column.aggregate === 'count') return rows.length;
    if (column.type === 'date') {
        if (column.aggregate === 'sum' || column.aggregate === 'avg') return null;
        const sign = column.aggregate === 'max' ? 1 : -1;
        let best: { time: number; value: unknown } | null = null;
        for (const row of rows) {
            const value = valueAt(row, column.key);
            const time = parseDate(value)?.date.getTime();
            if (time !== undefined && (!best || (time - best.time) * sign > 0)) best = { time, value };
        }
        return best?.value ?? null;
    }
    const numbers = rows.map((row) => valueAt(row, column.key)).filter((v) => !isNothing(v)).map(Number).filter(Number.isFinite);
    if (!numbers.length) return column.aggregate === 'sum' ? 0 : null;
    if (column.aggregate === 'min') return numbers.reduce((a, b) => Math.min(a, b));
    if (column.aggregate === 'max') return numbers.reduce((a, b) => Math.max(a, b));
    const sum = numbers.reduce((a, b) => a + b, 0);
    // 0,1 + 0,2: el ruido de la coma flotante no se enseña.
    return Number((column.aggregate === 'avg' ? sum / numbers.length : sum).toPrecision(15));
}
