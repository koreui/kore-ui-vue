/**
 * Un paginador de Laravel tal como llega en JSON: `paginate`, `simple_paginate` o
 * `cursor_paginate`, de Rust o de PHP, y también dentro de un API Resource.
 */
interface Links {
    first?: string | null;
    last?: string | null;
    prev?: string | null;
    next?: string | null;
}

interface Meta {
    current_page?: number;
    last_page?: number;
    from?: number | null;
    to?: number | null;
    total?: number;
    per_page?: number;
    first_page_url?: string | null;
    last_page_url?: string | null;
    prev_page_url?: string | null;
    next_page_url?: string | null;
}

export interface KorePaginator<T = unknown> extends Meta {
    data: T[];
    /** En un paginador es una lista; en un API Resource, un objeto. */
    links?: Links | readonly unknown[];
    meta?: Meta;
}

export interface PageInfo {
    /** 0 si no se sabe: un paginador por cursor. */
    page: number;
    /** 0 si no se sabe. */
    pages: number;
    from: number | null;
    to: number | null;
    total: number | null;
    previous: string | null;
    next: string | null;
    url: (page: number) => string | null;
}

/**
 * Laravel solo manda las direcciones de algunas páginas. Las demás salen de comparar la
 * primera con la última: el parámetro que vale 1 en una y el total en la otra, se llame
 * como se llame.
 */
function urlBuilder(first: string | null | undefined, last: string | null | undefined, pages: number): (page: number) => string | null {
    // `->fragment('lista')` añade un ancla detrás.
    const [address, hash] = (last ?? '').split('#');
    const [path, query = ''] = address!.split('?');
    const base = new URLSearchParams((first ?? '').split('#')[0]!.split('?')[1]);
    const params = new URLSearchParams(query);
    const names = [...params.keys()].filter((k) => params.get(k) === String(pages) && base.get(k) === '1');
    const name = names.includes('page') ? 'page' : names[0];
    if (!path || !name) return (page) => (page === 1 ? (first ?? null) : page === pages ? (last ?? null) : null);
    return (page) => {
        const copy = new URLSearchParams(params);
        copy.set(name, String(page));
        return `${path}?${copy}${hash ? `#${hash}` : ''}`;
    };
}

export function readPaginator(paginator: KorePaginator): PageInfo {
    const meta = paginator.meta ?? paginator;
    const links: Links = Array.isArray(paginator.links) ? {} : ((paginator.links as Links | undefined) ?? {});
    const pages = meta.last_page ?? 0;
    const page = meta.current_page ?? 0;
    const url = urlBuilder(meta.first_page_url ?? links.first, meta.last_page_url ?? links.last, pages);
    return {
        page,
        pages,
        from: meta.from ?? null,
        to: meta.to ?? null,
        total: meta.total ?? null,
        // Pasada la última, como al borrar su única fila, la anterior que hay es la última.
        previous: (pages > 0 && page > pages ? url(pages) : null) ?? meta.prev_page_url ?? links.prev ?? null,
        next: meta.next_page_url ?? links.next ?? null,
        url,
    };
}

/** Si hay algo que enseñar en el pie: otra página, o un recuento de lo que se ve. */
export function hasPages(paginator: KorePaginator, rows: number): boolean {
    const { previous, next, pages, total } = readPaginator(paginator);
    return previous !== null || next !== null || pages > 1 || (rows > 0 && total !== null);
}

/** Tras un proxy, Laravel puede escribir otro protocolo o puerto, y para Inertia sería otra web. */
export const withoutOrigin = (url: string): string => url.replace(/^(?:https?:)?\/\/[^/?#]*/i, '') || '/';

/** La primera, unas cuantas a cada lado de la actual y la última. `null` es un salto. */
export function pageWindow(current: number, pages: number, siblings: number): (number | null)[] {
    if (pages < 1) return [];
    // Se han borrado filas y la página en la que se está ya no existe.
    const page = Math.min(current, pages);
    const from = Math.max(2, page - siblings);
    const to = Math.min(pages - 1, page + siblings);
    const list: (number | null)[] = [1];
    // Un salto que esconde una sola página ocupa lo mismo que ella.
    if (from === 3) list.push(2);
    else if (from > 3) list.push(null);
    for (let i = from; i <= to; i++) list.push(i);
    if (to === pages - 2) list.push(pages - 1);
    else if (to < pages - 2) list.push(null);
    if (pages > 1) list.push(pages);
    return list;
}

export interface PageSlot {
    /** `null` es un salto. */
    page: number | null;
    /** Solo sale en pantallas anchas, o solo en estrechas. */
    only?: 'wide' | 'narrow';
}

/** Lo de `pageWindow`, y para el móvil cinco huecos como mucho: caben con sus flechas en una fila. */
export function pageSlots(page: number, pages: number, siblings: number): PageSlot[] {
    const wide = pageWindow(page, pages, siblings);
    const narrow = wide.length <= 5 ? wide
        : page <= 3 ? [1, 2, 3, null, pages]
        : page >= pages - 2 ? [1, null, pages - 2, pages - 1, pages]
        : [1, null, page, null, pages];

    const only = (inWide: boolean, inNarrow: boolean): PageSlot['only'] => (inWide && inNarrow ? undefined : inWide ? 'wide' : 'narrow');
    const gapBefore = (list: (number | null)[], n: number): boolean => list.includes(n) && list[list.indexOf(n) - 1] === null;
    const numbers = [...new Set([...wide, ...narrow])].filter((n) => n !== null).sort((a, b) => a - b);

    return numbers.flatMap((n) => {
        const gap = [gapBefore(wide, n), gapBefore(narrow, n)] as const;
        const slot: PageSlot = { page: n, only: only(wide.includes(n), narrow.includes(n)) };
        return gap[0] || gap[1] ? [{ page: null, only: only(...gap) }, slot] : [slot];
    });
}
