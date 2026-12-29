/** Buscar, filtrar, ordenar y sumar cuando todas las filas están en el navegador. */
import type { KoreConfig } from '../config';
import { plainText } from './typeahead';
import { isEmptyFilter } from './table-query';
import { localeTag } from './text';
import type { KoreColumn, KoreFilterValue, KoreNumberRange, KoreTableFilter, KoreTableQuery } from './table-types';
import { cellText, valueAt } from './table-values';

const COMPARE = { '=': (a: number, b: number) => a === b, '>=': (a: number, b: number) => a >= b, '<=': (a: number, b: number) => a <= b, '>': (a: number, b: number) => a > b, '<': (a: number, b: number) => a < b };
/** Lo que se lee como texto. En las demás, «1» casaría con cualquier importe, fecha o color. */
const TEXT_TYPES = new Set<string | undefined>([undefined, 'text', 'badge', 'link']);
const isNothing = (value: unknown): boolean => value === null || value === undefined || value === '';

/** El día, para compararlo con el de un calendario. */
function dayOf(value: unknown): string {
    if (!(value instanceof Date)) return String(value).slice(0, 10);
    return `${String(value.getFullYear()).padStart(4, '0')}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

function matches(filter: KoreTableFilter, wanted: KoreFilterValue, row: unknown): boolean {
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
            return !isNothing(value) && dayOf(value) === wanted;
        case 'date-range': {
            const [from, to] = wanted as readonly (string | null)[];
            return !isNothing(value) && (!from || dayOf(value) >= from) && (!to || dayOf(value) <= to);
        }
        default:
            return !isNothing(value) && plainText(String(value)).includes(plainText(String(wanted)));
    }
}

export function filterRows<T>(rows: readonly T[], query: KoreTableQuery, columns: readonly KoreColumn[], filters: readonly KoreTableFilter[], config: KoreConfig): readonly T[] {
    const active = filters.filter((f) => !isEmptyFilter(query.filters[f.key]));
    const words = plainText(query.search).split(/\s+/).filter(Boolean);
    if (!active.length && !words.length) return rows;
    const marked = columns.filter((c) => c.searchable);
    const searched = marked.length ? marked : columns.filter((c) => c.searchable !== false && TEXT_TYPES.has(c.type) && !c.hidden);

    return rows.filter((row) => {
        if (!active.every((f) => matches(f, query.filters[f.key], row))) return false;
        if (!words.length) return true;
        const text = plainText(searched.map((c) => cellText(c, row, config)).join('\n'));
        return words.every((word) => text.includes(word));
    });
}

export function sortRows<T>(rows: readonly T[], query: KoreTableQuery, columns: readonly KoreColumn[], config: KoreConfig): readonly T[] {
    if (!query.sorts.length) return rows;
    const collator = new Intl.Collator(localeTag(config.form.number.locale), { numeric: true, sensitivity: 'base' });
    const keys = query.sorts.map(({ key, direction }) => ({ at: columns.find((c) => (c.sortKey ?? c.key) === key)?.key ?? key, sign: direction === 'desc' ? -1 : 1 }));
    const values = new Map(rows.map((row) => [row, keys.map(({ at }) => valueAt(row, at))]));

    return [...rows].sort((a, b) => {
        const [left, right] = [values.get(a)!, values.get(b)!];
        for (const [i, { sign }] of keys.entries()) {
            const [x, y] = [left[i], right[i]];
            // Lo que no tiene valor va al final en los dos sentidos.
            if (isNothing(x) || isNothing(y)) {
                if (isNothing(x) && isNothing(y)) continue;
                return isNothing(x) ? 1 : -1;
            }
            const isText = typeof x === 'string' && typeof y === 'string';
            const order = isText ? collator.compare(x, y) : Number(x) - Number(y);
            if (order) return order * sign;
        }
        return 0;
    });
}

export function aggregateRows(column: KoreColumn, rows: readonly unknown[]): unknown {
    if (typeof column.aggregate === 'function') return column.aggregate(rows as any[]);
    if (column.aggregate === 'count') return rows.length;
    const numbers = rows.map((row) => valueAt(row, column.key)).filter((v) => !isNothing(v)).map(Number).filter(Number.isFinite);
    if (!numbers.length) return column.aggregate === 'sum' ? 0 : null;
    if (column.aggregate === 'min') return numbers.reduce((a, b) => Math.min(a, b));
    if (column.aggregate === 'max') return numbers.reduce((a, b) => Math.max(a, b));
    const sum = numbers.reduce((a, b) => a + b, 0);
    // 0,1 + 0,2: el ruido de la coma flotante no se enseña.
    return Number((column.aggregate === 'avg' ? sum / numbers.length : sum).toPrecision(15));
}
