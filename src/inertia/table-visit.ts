/** `KoreDataTable` con el servidor: cada cambio es una visita de Inertia y queda en la dirección. */
import { router, usePage } from '@inertiajs/vue3';
import { reactive, shallowRef, watch } from 'vue';
import { useKoreConfig } from '../config';
import { readTableQuery, sameQuery, writeTableQuery, type TableUrlOptions } from '../utils/table-query';
import type { KoreTableFilter, KoreTableQuery } from '../utils/table-types';

export interface KoreTableVisitOptions extends TableUrlOptions {
    /** Las props que hay que volver a pedir: `['usuarios']`. Sin ellas, todas. */
    only?: string[];
    /** Lo demás que admite `router.get`. */
    visit?: Omit<NonNullable<Parameters<typeof router.get>[2]>, 'only' | 'onStart' | 'onFinish' | 'replace'>;
}

export interface KoreTableVisit {
    query: KoreTableQuery;
    loading: boolean;
    filters: readonly KoreTableFilter[];
    'onUpdate:query': (query: Partial<KoreTableQuery> | null | undefined) => void;
    /** Vuelve a pedir lo mismo. */
    reload: () => void;
}

/**
 *   const tabla = useTableVisit({ filters, only: ['usuarios'] });
 *   <KoreDataTable v-bind="tabla" :columns :rows="usuarios" />
 */
export function useTableVisit(options: KoreTableVisitOptions = {}): KoreTableVisit {
    const page = usePage();
    const { datatable } = useKoreConfig();
    const settings = { ...options, perPage: datatable.perPage };
    const pathOf = (url: string): string => url.split(/[?#]/)[0]!;
    const path = pathOf(page.url);

    const query = shallowRef(readTableQuery(page.url, settings));
    const loading = shallowRef(false);
    let last = 0;

    // Atrás y adelante, un enlace a la misma página, o lo que el servidor haya decidido.
    watch(() => page.url, (url) => {
        if (pathOf(url) !== path || loading.value) return;
        const next = readTableQuery(url, settings);
        if (!sameQuery(next, query.value)) query.value = next;
    });

    function go(next: KoreTableQuery, replace: boolean): void {
        const visit = ++last;
        query.value = next;
        router.get(writeTableQuery(page.url, next, settings), {}, {
            preserveState: true,
            preserveScroll: true,
            ...options.visit,
            ...(options.only ? { only: options.only } : {}),
            replace,
            onStart: () => void (visit === last && (loading.value = true)),
            onFinish: () => {
                if (visit !== last) return;
                loading.value = false;
                // Si ha fallado, la tabla enseña lo que hay y no lo que se pidió.
                if (pathOf(page.url) !== path) return;
                const now = readTableQuery(page.url, settings);
                if (!sameQuery(now, query.value)) query.value = now;
            },
        });
    }

    function update(patch: Partial<KoreTableQuery> | null | undefined): void {
        const before = query.value;
        const next = { ...before, ...patch };
        if (!next.sorts.length) next.sorts = [...(options.defaults?.sorts ?? [])];
        if (sameQuery(before, next)) return;
        // Cada letra que se busca no es un paso atrás en el historial.
        const isTyping = before.search !== '' && next.search !== before.search;
        go(next, isTyping);
    }

    return reactive({
        query,
        loading,
        filters: options.filters ?? [],
        'onUpdate:query': update,
        reload: () => go(query.value, true),
    }) as KoreTableVisit;
}
