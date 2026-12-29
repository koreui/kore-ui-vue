/** `KoreDataTable` con el servidor: cada cambio es una visita de Inertia y queda en la dirección. */
import { router, usePage } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted, reactive, shallowRef, watch } from 'vue';
import type { KoreTableSort } from '../components/KoreTable.vue';
import { useToast } from '../composables/toast';
import { useKoreConfig } from '../config';
import { clashingNames, readTableQuery, sameQuery, writeTableQuery, type TableUrlOptions } from '../utils/table-query';
import type { KoreTableFilter, KoreTableQuery } from '../utils/table-types';

type VisitOptions = NonNullable<Parameters<typeof router.get>[2]>;
type Visit = Parameters<NonNullable<VisitOptions['onFinish']>>[0];

export interface KoreTableVisitOptions extends TableUrlOptions {
    /** Las props que hay que volver a pedir: `['usuarios']`. Sin ellas, todas. */
    only?: string[];
    /** Lo demás que admite `router.get`. */
    visit?: Omit<VisitOptions, 'only' | 'onStart' | 'onFinish' | 'onCancelToken' | 'replace'>;
}

export interface KoreTableVisit {
    query: KoreTableQuery;
    loading: boolean;
    filters: readonly KoreTableFilter[];
    defaultSorts: readonly KoreTableSort[];
    'onUpdate:query': (query: Partial<KoreTableQuery> | null | undefined) => void;
    onCorrectPage: () => void;
    /** Vuelve a pedir lo mismo. */
    reload: () => void;
}

/** Una visita que un `before` impide no llama a nada, ni a `onFinish`. */
function wasVetoed(start: () => void): boolean {
    const before: Event[] = [];
    const onBefore = (event: Event): void => void before.push(event);
    document.addEventListener('inertia:before', onBefore);
    start();
    document.removeEventListener('inertia:before', onBefore);
    return !before.some((event) => !event.defaultPrevented);
}

/**
 *   const tabla = useTableVisit({ filters, only: ['usuarios'] });
 *   <KoreDataTable v-bind="tabla" :columns :rows="usuarios" />
 */
export function useTableVisit(options: KoreTableVisitOptions = {}): KoreTableVisit {
    const page = usePage();
    const { datatable, messages } = useKoreConfig();
    const toast = useToast();
    const settings = { ...options, perPage: datatable.perPage };
    if (process.env.NODE_ENV !== 'production') {
        const clashes = clashingNames(options.filters ?? []);
        if (clashes.length) console.warn(`[kore-ui] useTableVisit: estos parámetros de la dirección se pisan, cambia la clave del filtro: ${clashes.join(', ')}.`);
    }

    const query = shallowRef(readTableQuery(page.url, settings));
    const loading = shallowRef(false);
    let last = 0;
    let cancel: (() => void) | undefined;
    /** La página que se está pidiendo, sea de esta tabla, de otra o de un enlace. */
    let target: Visit | null = null;
    let isAlive = true;
    let isInterrupted = false;
    let isCorrecting = false;
    /** Lo último que se pidió, hasta que otra navegación mande. */
    let asked: KoreTableQuery | null = null;
    /** Las visitas de fondo —guardar una celda, un sondeo— y lo pedido hasta que salieron. */
    const behind = new Map<unknown, number>();

    /** La tabla enseña lo que hay, y no lo que se pidió. */
    function settle(): void {
        const now = readTableQuery(page.url, settings);
        if (!sameQuery(now, query.value)) query.value = now;
    }
    // Atrás y adelante, un enlace a la misma página, o lo que el servidor haya decidido.
    watch(() => page.url, () => loading.value || settle());

    const stops: (() => void)[] = [];
    const isMain = (visit: Visit): boolean => !visit.async && !visit.prefetch;
    onMounted(() => {
        stops.push(
            router.on('start', ({ detail: { visit } }) => {
                if (isMain(visit as Visit)) target = visit.method === 'get' ? (visit as Visit) : null;
                else if (visit.async && !visit.prefetch) behind.set((visit as Visit).id, last);
            }),
            router.on('finish', ({ detail: { visit } }) => {
                if (!isMain(visit as Visit)) return comeBack(visit as Visit);
                target = null;
                if ((visit as Visit).interrupted) return;
                if (isInterrupted) loading.value = isInterrupted = false;
                if (!loading.value) settle();
            }),
        );
    });
    onBeforeUnmount(() => {
        isAlive = false;
        stops.forEach((stop) => stop());
    });

    /** Guardar una celda responde con la página en la que se empezó: si ya se está en otra, se vuelve a ella. */
    function comeBack(visit: Visit): void {
        const since = behind.get(visit.id);
        behind.delete(visit.id);
        if (since === undefined || since === last || !asked || loading.value) return;
        if (!sameQuery(readTableQuery(page.url, settings), asked)) go(asked, true);
    }

    function go(next: KoreTableQuery, replace: boolean): void {
        // Lo que se estaba escribiendo no puede cancelar un enlace que se acaba de pulsar.
        if (!isAlive || (target && target.url.pathname !== page.url.split(/[?#]/)[0])) return;
        const before = query.value;
        const visit = ++last;
        // Otra tabla de la página puede estar a la espera: esta visita la cancela, así que pide lo de las dos.
        const from = target ? target.url.pathname + target.url.search + target.url.hash : page.url;
        const only = options.only && !(target && !target.only.length) ? [...new Set([...options.only, ...(target?.only ?? [])])] : undefined;
        if (options.visit?.async) cancel?.();
        query.value = asked = next;
        const isVetoed = wasVetoed(() =>
            router.get(writeTableQuery(from, next, settings), {}, {
                preserveState: true,
                preserveScroll: true,
                ...options.visit,
                ...(only ? { only } : {}),
                // Si se cancela una visita que iba a dejar su paso en el historial, lo deja esta.
                replace: replace && !(target && !target.replace),
                onCancelToken: (token) => (cancel = token.cancel),
                onStart: () => void (visit === last && (loading.value = true)),
                // Vuelve a lo que había: hay que decir por qué.
                onNetworkError: () => void toast.error(messages.vue.table_load_error, { key: 'kore-table-visit' }),
                onFinish: (done) => {
                    if (visit !== last) return;
                    cancel = undefined;
                    // Otra visita ocupa su sitio, y lo que traiga vale también para esta tabla.
                    if (done.interrupted) return void (isInterrupted = true);
                    loading.value = false;
                    settle();
                },
            }),
        );
        if (!isVetoed) return;
        if (visit === last) last--;
        query.value = before;
        asked = null;
    }

    function update(patch: Partial<KoreTableQuery> | null | undefined): void {
        const before = query.value;
        const next = { ...before, ...patch };
        const isFix = isCorrecting;
        isCorrecting = false;
        if (!next.sorts.length) next.sorts = [...(options.defaults?.sorts ?? [])];
        if (sameQuery(before, next)) return void (query.value = next);
        // Cada letra que se busca no es un paso atrás en el historial.
        const isTyping = before.search !== '' && next.search !== before.search;
        go(next, isTyping || isFix);
    }

    return reactive({
        query,
        loading,
        filters: options.filters ?? [],
        defaultSorts: options.defaults?.sorts ?? [],
        'onUpdate:query': update,
        // La página pedida ya no existe. Si quedara en el historial, Atrás volvería a ella y otra vez a la corregida.
        onCorrectPage: () => void (isCorrecting = true),
        reload: () => go(query.value, true),
    }) as KoreTableVisit;
}
