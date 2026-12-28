/** Búsqueda remota de `KoreSelect`: espera, páginas, reintento, y descarta lo que llegue tarde. */
import { onScopeDispose, ref, shallowRef } from 'vue';
import type { KoreSelectGroups, KoreSelectMap, KoreSelectOptions } from './select-options';

/** Lo que puede devolver una búsqueda. Los grupos, solo con `grouped`. */
type Result<T> = readonly T[] | KoreSelectMap | KoreSelectGroups;

export interface KoreSelectPage<T> {
    options: Result<T>;
    /** `true` si hay otra página: se pide al llegar al final de la lista. */
    hasMore?: boolean;
}

/**
 * Una URL, que recibe `?search=` (y `&page=` desde la segunda página), o una
 * función. Las dos devuelven las opciones, o `{ options, hasMore }`.
 */
export type KoreSelectAsync<T> =
    | string
    | ((search: string, signal: AbortSignal, page: number) => Promise<Result<T> | KoreSelectPage<T>>);

export function useSelectSearch(settings: {
    source: () => KoreSelectAsync<any> | undefined;
    debounce: () => number;
    minSearch: () => number;
}) {
    /** Una entrada por página. `null` mientras no haya una búsqueda que mostrar. */
    const pages = shallowRef<KoreSelectOptions[] | null>(null);
    const loading = ref(false);
    const loadingMore = ref(false);
    const hasMore = ref(false);
    const failed = ref(false);
    let last = { text: '', page: 1 };
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: AbortController | null = null;

    function cancel(): void {
        clearTimeout(timer);
        current?.abort();
        current = null;
        loading.value = false;
        loadingMore.value = false;
        failed.value = false;
    }

    function request(text: string, page: number, delay: number): void {
        cancel();
        const source = settings.source();
        if (!source) return;

        const mine = (current = new AbortController());
        last = { text, page };
        loading.value = page === 1;
        loadingMore.value = page > 1;

        timer = setTimeout(async () => {
            try {
                const result = await load(source, text, mine.signal, page);
                // La señal no basta: una función del consumidor puede ignorarla.
                if (current !== mine) return;
                pages.value = page === 1 ? [result.options] : [...(pages.value ?? []), result.options];
                hasMore.value = result.hasMore;
            } catch (error) {
                if (current !== mine) return;
                if (page === 1) {
                    pages.value = [];
                    hasMore.value = false;
                }
                failed.value = true;
                console.error('[kore-ui] KoreSelect no pudo cargar las opciones:', error);
            } finally {
                if (current === mine) {
                    current = null;
                    loading.value = false;
                    loadingMore.value = false;
                }
            }
        }, delay);
    }

    function reset(): void {
        cancel();
        pages.value = null;
        hasMore.value = false;
    }

    onScopeDispose(cancel);

    return {
        pages,
        loading,
        loadingMore,
        hasMore,
        failed,
        reset,
        search(text: string, delay = settings.debounce()): void {
            if (text.length < settings.minSearch()) reset();
            else request(text, 1, delay);
        },
        /** La página siguiente. Tras un fallo no insiste sola: hay que reintentar. */
        more(): void {
            if (hasMore.value && !current && !failed.value) request(last.text, last.page + 1, 0);
        },
        retry(): void {
            if (failed.value) request(last.text, last.page, 0);
        },
    };
}

async function load(source: KoreSelectAsync<unknown>, text: string, signal: AbortSignal, page: number) {
    const result = typeof source === 'function' ? await source(text, signal, page) : await fetchPage(source, text, signal, page);
    const { options, hasMore } = isPage(result) ? result : { options: result, hasMore: false };

    return { options: (options ?? []) as KoreSelectOptions, hasMore: Boolean(hasMore) };
}

/** `{ options: 'Opciones' }` también es un objeto valor → etiqueta. */
function isPage(result: Result<unknown> | KoreSelectPage<unknown>): result is KoreSelectPage<unknown> {
    const page = result as Partial<KoreSelectPage<unknown>> | null;
    if (Array.isArray(page?.options)) return true;
    if (typeof page?.options !== 'object' || page.options === null) return false;
    // Podría ser un grupo llamado «options» entre otros.
    return typeof page.hasMore === 'boolean' || Object.keys(page).length === 1;
}

async function fetchPage(source: string, text: string, signal: AbortSignal, page: number) {
    const url = new URL(source, window.location.origin);
    url.searchParams.set('search', text);
    if (page > 1) url.searchParams.set('page', String(page));
    const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Result<unknown> | KoreSelectPage<unknown>;
}
