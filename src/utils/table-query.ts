/**
 * El estado de una tabla y cómo se escribe en la dirección. Con nombres sencillos
 * (`q`, `sort`, `page`, `per_page` y uno por filtro) para que el servidor los lea con un
 * struct de Rust o con `$request->query()` sin nada de por medio.
 */
import type { KoreTableSort } from '../components/KoreTable.vue';
import type { KoreFilterValue, KoreNumberRange, KoreTableFilter, KoreTableQuery } from './table-types';

export interface TableUrlOptions {
    /** Delante de cada parámetro, para tener varias tablas en una página: `usuarios_page`. */
    name?: string;
    filters?: readonly KoreTableFilter[];
    /** Lo que hace el servidor sin parámetros. No se escribe en la dirección. */
    defaults?: { sorts?: readonly KoreTableSort[]; perPage?: number };
}

export function isEmptyFilter(value: KoreFilterValue): boolean {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (typeof value === 'number') return Number.isNaN(value);
    if (Array.isArray(value)) return value.every((v) => v === null || v === '');
    if (typeof value === 'object') return (value as KoreNumberRange).min == null && (value as KoreNumberRange).max == null;
    return false;
}

export function newQuery(partial: Partial<KoreTableQuery> | null | undefined, perPage: number): KoreTableQuery {
    return {
        search: partial?.search ?? '',
        sorts: [...(partial?.sorts ?? [])],
        filters: { ...partial?.filters },
        page: Math.max(1, partial?.page ?? 1),
        perPage: partial?.perPage ?? perPage,
        preset: partial?.preset ?? null,
        cursor: partial?.cursor ?? null,
    };
}

const writeSorts = (sorts: readonly KoreTableSort[]): string => sorts.map(({ key, direction }) => (direction === 'desc' ? `-${key}` : key)).join(',');

function readSorts(text: string): KoreTableSort[] {
    const seen = new Set<string>();
    return text.split(',').flatMap((part) => {
        const key = part.trim().replace(/^-/, '');
        if (!key || seen.has(key)) return [];
        seen.add(key);
        return [{ key, direction: part.trim().startsWith('-') ? ('desc' as const) : ('asc' as const) }];
    });
}

/** Los parámetros que ocupa un filtro. */
function namesOf(filter: KoreTableFilter, prefix: string): string[] {
    const name = prefix + filter.key;
    if (filter.type === 'number-range') return [`${name}_min`, `${name}_max`];
    if (filter.type === 'date-range') return [`${name}_from`, `${name}_to`];
    return filter.type === 'multiselect' ? [`${name}[]`] : [name];
}

const toNumber = (text: string | null): number | null => (text === null || text.trim() === '' || !Number.isFinite(Number(text)) ? null : Number(text));
const toDate = (text: string | null): string | null => (text && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null);
/** La opción con el tipo que tiene: en la dirección todo es texto. */
const toOption = (text: string, options: readonly { value: string | number }[]): string | number | undefined => options.find(({ value }) => String(value) === text)?.value;

function readFilter(filter: KoreTableFilter, params: URLSearchParams, prefix: string): KoreFilterValue {
    const [first, second] = namesOf(filter, prefix) as [string, string?];
    const text = params.get(first);
    switch (filter.type) {
        case 'multiselect': {
            // Inertia y PHP numeran la lista al reescribir la dirección: `pais[0]`.
            const base = first.slice(0, -2);
            const given = [...params].filter(([name]) => name === base || (name.startsWith(`${base}[`) && /^\[\d*\]$/.test(name.slice(base.length)))).map(([, value]) => value);
            const values = given.flatMap((v) => toOption(v, filter.options) ?? []);
            return [...new Set(values)].slice(0, filter.max);
        }
        case 'select':
            return text === null ? null : (toOption(text, filter.options) ?? null);
        case 'boolean':
            return text === '1' || text === 'true' ? true : text === '0' || text === 'false' ? false : null;
        case 'number':
            return toNumber(text);
        case 'number-range':
            return { min: toNumber(text), max: toNumber(params.get(second!)) };
        case 'date':
            return toDate(text);
        case 'date-range':
            return [toDate(text), toDate(params.get(second!))];
        default:
            return text;
    }
}

function filterEntries(filter: KoreTableFilter, value: KoreFilterValue, prefix: string): [string, string][] {
    if (isEmptyFilter(value)) return [];
    const names = namesOf(filter, prefix);
    const put = (name: string, v: unknown): [string, string][] => (v === null || v === undefined || v === '' ? [] : [[name, String(v)]]);
    if (filter.type === 'multiselect') return (value as readonly (string | number)[]).flatMap((v) => put(names[0]!, v));
    if (filter.type === 'number-range') return [...put(names[0]!, (value as KoreNumberRange).min), ...put(names[1]!, (value as KoreNumberRange).max)];
    if (filter.type === 'date-range') return (value as readonly (string | null)[]).slice(0, 2).flatMap((v, i) => put(names[i]!, v));
    if (typeof value === 'boolean') return [[names[0]!, value ? '1' : '0']];
    return put(names[0]!, typeof value === 'string' ? value.trim() : value);
}

const prefixOf = (name?: string): string => (name ? `${name}_` : '');
const splitUrl = (url: string): [string, URLSearchParams, string] => {
    const [rest = '', ...anchor] = url.split('#');
    const [path = '', query = ''] = rest.split('?');
    return [path, new URLSearchParams(query), anchor.length ? `#${anchor.join('#')}` : ''];
};
const OWN = ['q', 'sort', 'page', 'per_page', 'preset', 'cursor'];

/** Los nombres que se pisan en la dirección: con los de la propia tabla, o entre filtros. */
export function clashingNames(filters: readonly KoreTableFilter[]): string[] {
    const seen = new Set(OWN);
    return filters.flatMap((filter) => namesOf(filter, '').map((name) => name.replace(/\[\]$/, ''))).filter((name) => seen.has(name) || !seen.add(name));
}

/** El valor es de ese tipo de filtro. Una vista guardada puede ser de cuando era otro. */
export function fitsFilter(filter: KoreTableFilter, value: unknown): boolean {
    switch (filter.type) {
        case 'multiselect':
        case 'date-range':
            return Array.isArray(value);
        case 'number-range':
            return typeof value === 'object' && value !== null && !Array.isArray(value);
        case 'boolean':
        case 'number':
            return typeof value === filter.type;
        case 'select':
            return typeof value === 'string' || typeof value === 'number';
        default:
            return typeof value === 'string';
    }
}

export function readTableQuery(url: string, options: TableUrlOptions & { perPage: number }): KoreTableQuery {
    const [, params] = splitUrl(url);
    const prefix = prefixOf(options.name);
    const get = (name: string): string | null => params.get(prefix + name);
    const whole = (text: string | null, fallback: number): number => (/^[1-9]\d{0,8}$/.test(text ?? '') ? Number(text) : fallback);

    const filters: Record<string, KoreFilterValue> = {};
    for (const filter of options.filters ?? []) {
        const value = readFilter(filter, params, prefix);
        if (!isEmptyFilter(value)) filters[filter.key] = value;
    }
    const sorts = readSorts(get('sort') ?? '');
    return {
        search: get('q') ?? '',
        sorts: sorts.length ? sorts : [...(options.defaults?.sorts ?? [])],
        filters,
        page: whole(get('page'), 1),
        perPage: whole(get('per_page'), options.defaults?.perPage ?? options.perPage),
        preset: get('preset'),
        cursor: get('cursor'),
    };
}

/** La misma dirección con el estado de la tabla. Los parámetros que no son suyos se quedan. */
export function writeTableQuery(url: string, query: KoreTableQuery, options: TableUrlOptions & { perPage: number }): string {
    const [path, params, anchor] = splitUrl(url);
    const prefix = prefixOf(options.name);
    const names = new Set(OWN.map((name) => prefix + name));
    for (const filter of options.filters ?? []) for (const name of namesOf(filter, prefix)) names.add(name.replace(/\[\]$/, ''));
    for (const name of [...params.keys()]) if (names.has(name.replace(/\[\d*\]$/, ''))) params.delete(name);

    const put = (name: string, value: string): void => void (value && params.append(prefix + name, value));
    put('q', query.search.trim());
    for (const filter of options.filters ?? []) for (const [name, value] of filterEntries(filter, query.filters[filter.key], prefix)) params.append(name, value);
    const sorts = writeSorts(query.sorts);
    if (sorts !== writeSorts(options.defaults?.sorts ?? [])) put('sort', sorts);
    if (query.perPage !== (options.defaults?.perPage ?? options.perPage)) put('per_page', String(query.perPage));
    put('preset', query.preset ?? '');
    if (query.cursor) put('cursor', query.cursor);
    else if (query.page > 1) put('page', String(query.page));

    // `[]` y `,` son legales aquí y así la dirección se puede leer.
    const text = params.toString().replaceAll('%5B', '[').replaceAll('%5D', ']').replaceAll('%2C', ',');
    return `${path}${text && `?${text}`}${anchor}`;
}

/** Los dos parámetros iguales pintan la misma tabla. */
export const sameQuery = (a: KoreTableQuery, b: KoreTableQuery): boolean => JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));
const ordered = ({ filters, ...rest }: KoreTableQuery): unknown => [
    rest.search.trim(), rest.sorts.map(({ key, direction }) => [key, direction]), rest.page, rest.perPage, rest.preset, rest.cursor,
    Object.entries(filters).filter(([, v]) => !isEmptyFilter(v)).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v] as const).sort(([x], [y]) => (x < y ? -1 : 1)),
];
