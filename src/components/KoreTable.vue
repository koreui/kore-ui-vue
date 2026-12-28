<script lang="ts">
export interface KoreTableHeader<K extends string = string> {
    /** La propiedad de la fila. Con puntos, una de dentro: `cliente.nombre`. */
    key: K;
    label?: string;
    align?: 'left' | 'center' | 'right';
    /** La cabecera ordena: usa `v-model:sort`. */
    sortable?: boolean;
    /** Cómo se escribe el valor. Para algo más que texto, el slot `cell-<key>`. */
    format?: (value: any, row: any) => string;
    /** Un ancho de CSS. */
    width?: string;
    /** `false` no parte el texto en varias líneas. */
    wrap?: boolean;
    class?: string;
}

export interface KoreTableSort {
    key: string;
    direction: 'asc' | 'desc';
}

/** Solo para que el editor sugiera las propiedades de la fila, sin prohibir las demás. */
export type KoreTableKey<T> = (keyof T & string) | (string & {});
</script>

<script setup lang="ts" generic="T">
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef } from 'vue';
import { useLook } from '../composables/look';
import { useKoreConfig, type KoreIconSource } from '../config';
import type { KorePaginator } from '../utils/paginator';
import { replaceText } from '../utils/text';
import KoreEmptyState from './KoreEmptyState.vue';
import KoreLoading from './KoreLoading.vue';
import KorePagination from './KorePagination.vue';
import KoreSkeletonTable from './KoreSkeletonTable.vue';

const props = withDefaults(
    defineProps<{
        /** Las columnas. Un texto a secas es una columna de filas que son listas: `['Ana', 32]`. */
        headers: readonly (string | KoreTableHeader<KoreTableKey<T>>)[];
        rows?: readonly T[];
        /** Un paginador de Laravel: da las filas y pinta su pie. */
        paginator?: KorePaginator<T>;
        /** Props para los enlaces del pie: `{ preserveScroll: true }`. */
        linkProps?: Record<string, unknown>;
        /** Qué identifica a cada fila. De fábrica, su `id`. */
        rowKey?: (keyof T & string) | ((row: T, index: number) => PropertyKey);
        rowClass?: (row: T, index: number) => unknown;
        /** El nombre de la tabla. Sin él, un lector solo dice cuántas filas tiene. */
        caption?: string;
        /** Solo para lectores de pantalla. */
        captionHidden?: boolean;
        striped?: boolean;
        hoverable?: boolean;
        /** Líneas entre columnas. */
        bordered?: boolean;
        shadow?: boolean;
        compact?: boolean;
        density?: 'compact' | 'normal' | 'relaxed';
        headerless?: boolean;
        /** La cabecera no se va al desplazarse. Necesita `maxHeight`. */
        stickyHeader?: boolean;
        maxHeight?: string;
        emptyText?: string;
        emptyIcon?: KoreIconSource;
        /** Un velo sobre las filas que ya están. */
        loading?: boolean;
        /** La silueta mientras no hay filas. Un número, cuántas. */
        skeleton?: boolean | number;
        animated?: boolean;
    }>(),
    { hoverable: true, bordered: undefined, shadow: undefined, compact: undefined, animated: true },
);

type Cell<V> = (props: { row: T; value: V; index: number }) => unknown;
defineSlots<
    { [K in keyof T & string as `cell-${K}`]?: Cell<T[K]> } & { [K in `cell-${string}.${string}`]?: Cell<any> } & {
        [K in `header-${string}`]?: (props: { header: KoreTableHeader }) => unknown;
    } & { empty?(): unknown; footer?(): unknown; pagination?(): unknown }
>();

const sort = defineModel<KoreTableSort | null>('sort');

const { ui, messages } = useKoreConfig();
const scroller = useTemplateRef<HTMLElement>('scroller');

const bordered = useLook('table', 'bordered', () => props.bordered, false);
const shadow = useLook('table', 'shadow', () => props.shadow, false);
const compact = useLook('table', 'compact', () => props.compact, false);
const density = computed(() => props.density ?? (compact.value ? 'compact' : ui.table.density));
const CELL = { compact: 'px-3 py-1 text-sm', normal: 'px-4 py-2.5 text-sm', relaxed: 'px-4 py-4 text-base' };
const HEAD = { compact: 'px-3 py-1.5 text-xs', normal: 'px-4 py-2 text-xs', relaxed: 'px-4 py-3 text-sm' };
const ALIGN = { left: 'text-start', center: 'text-center', right: 'text-end' };

type Header = KoreTableHeader<string> & { label: string };
const columns = computed<Header[]>(() =>
    props.headers.map((h, i) => (typeof h === 'string' ? { key: String(i), label: h } : { ...h, label: h.label ?? h.key })),
);
const list = computed<readonly T[]>(() => props.rows ?? props.paginator?.data ?? []);

const valueOf = (row: T, key: string): any => key.split('.').reduce<any>((at, k) => at?.[k], row);
const textOf = (row: T, header: Header): unknown => {
    const value = valueOf(row, header.key);
    return header.format ? header.format(value, row) : value;
};
function keyOf(row: T, index: number): PropertyKey {
    if (typeof props.rowKey === 'function') return props.rowKey(row, index);
    const key: unknown = (row as Record<string, unknown> | null)?.[props.rowKey ?? 'id'];
    return typeof key === 'string' || typeof key === 'number' ? key : index;
}

// ── Orden ───────────────────────────────────────────────────────────────────

const directionOf = (header: Header): 'asc' | 'desc' | undefined => (sort.value?.key === header.key ? sort.value.direction : undefined);
const ariaSort = (header: Header) => (header.sortable ? ({ asc: 'ascending', desc: 'descending', none: 'none' } as const)[directionOf(header) ?? 'none'] : undefined);

/** Ascendente, descendente y sin orden. */
function toggleSort(header: Header): void {
    const now = directionOf(header);
    sort.value = now === 'desc' ? null : { key: header.key, direction: now === 'asc' ? 'desc' : 'asc' };
}

// ── Desplazamiento ──────────────────────────────────────────────────────────

/** Una zona que se desplaza y no tiene nada que enfocar no se puede recorrer con el teclado. */
const overflows = shallowRef(false);
let observer: ResizeObserver | undefined;
onMounted(() => {
    if (typeof ResizeObserver === 'undefined' || !scroller.value) return;
    observer = new ResizeObserver(() => {
        const box = scroller.value;
        overflows.value = Boolean(box && (box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1));
    });
    observer.observe(scroller.value);
    observer.observe(scroller.value.firstElementChild!);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <KoreSkeletonTable v-if="skeleton !== false" :columns="columns.length || 4" :rows="typeof skeleton === 'number' ? skeleton : 5" :headerless :density :shadow />
    <div
        v-else
        class="relative overflow-hidden rounded-kore-lg border border-kore-border bg-kore-surface"
        :class="shadow && 'shadow-kore-sm'"
        :aria-busy="loading || undefined"
        :data-kore-motion="animated ? undefined : 'off'"
    >
        <!-- El marco recorta las esquinas y esta caja se desplaza. Con una sola, el pie se iría de lado con las columnas.
             En el móvil, sin `contain`, la tabla ensancharía la rejilla o el flex que la contiene. -->
        <div
            ref="scroller"
            class="overflow-x-auto max-sm:contain-inline-size kore-focus-inset"
            :class="maxHeight && 'overflow-y-auto'"
            :style="maxHeight ? { maxHeight } : undefined"
            :tabindex="overflows ? 0 : undefined"
            :role="overflows && caption ? 'region' : undefined"
            :aria-label="overflows && caption ? caption : undefined"
            :inert="loading || undefined"
        >
            <table
                class="min-w-full divide-y divide-kore-border"
                :class="bordered && '[&_td]:border-e [&_td]:border-kore-border [&_td:last-child]:border-e-0 [&_th]:border-e [&_th]:border-kore-border [&_th:last-child]:border-e-0'"
            >
                <caption v-if="caption" :class="captionHidden ? 'sr-only' : 'px-4 py-2 text-start text-sm text-kore-muted-fg'">{{ caption }}</caption>
                <thead v-if="!headerless" :class="stickyHeader ? 'sticky top-0 z-10 bg-kore-muted' : 'bg-kore-muted/60'">
                    <tr>
                        <th
                            v-for="header in columns"
                            :key="header.key"
                            scope="col"
                            :aria-sort="ariaSort(header)"
                            class="font-medium whitespace-nowrap text-kore-muted-fg"
                            :class="[HEAD[density], ALIGN[header.align ?? 'left'], header.class]"
                            :style="header.width ? { width: header.width } : undefined"
                        >
                            <slot :name="(`header-${header.key}` as 'header-')" :header>
                                <button
                                    v-if="header.sortable"
                                    type="button"
                                    :aria-label="replaceText(messages.datatable.sort_by, { columna: header.label })"
                                    class="group inline-flex items-center gap-1 rounded-kore-sm hover:text-kore-fg kore-transition kore-focus"
                                    @click="toggleSort(header)"
                                >
                                    {{ header.label }}
                                    <component
                                        :is="directionOf(header) === 'asc' ? ArrowUp : directionOf(header) === 'desc' ? ArrowDown : ArrowUpDown"
                                        class="size-3.5"
                                        :class="directionOf(header) ? 'text-kore-primary-text' : 'text-kore-muted-fg/50 group-hover:text-kore-muted-fg'"
                                        aria-hidden="true"
                                    />
                                </button>
                                <template v-else>{{ header.label }}</template>
                            </slot>
                        </th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-kore-border">
                    <tr
                        v-for="(row, index) in list"
                        :key="keyOf(row, index)"
                        :class="[striped && index % 2 === 1 && 'bg-kore-muted/30', hoverable && 'hover:bg-kore-muted/60 kore-transition', rowClass?.(row, index)]"
                    >
                        <td
                            v-for="header in columns"
                            :key="header.key"
                            class="text-kore-fg"
                            :class="[CELL[density], ALIGN[header.align ?? 'left'], header.wrap === false && 'whitespace-nowrap', header.class]"
                        >
                            <slot :name="(`cell-${header.key}` as 'cell-.')" :row :value="valueOf(row, header.key)" :index>{{ textOf(row, header) }}</slot>
                        </td>
                    </tr>
                    <tr v-if="!list.length">
                        <td :colspan="columns.length || 1"><slot name="empty"><KoreEmptyState :title="emptyText ?? messages.datatable.empty" :icon="emptyIcon ?? Inbox" title-as="p" /></slot></td>
                    </tr>
                </tbody>
                <tfoot v-if="$slots.footer" class="border-t border-kore-border bg-kore-muted/30"><slot name="footer" /></tfoot>
            </table>
        </div>
        <div v-if="$slots.pagination || (paginator && list.length)" class="border-t border-kore-border bg-kore-muted/40 px-4 py-2.5">
            <slot name="pagination"><KorePagination :paginator="paginator" :link-props="linkProps" info /></slot>
        </div>
        <KoreLoading v-if="loading" overlay />
    </div>
</template>
