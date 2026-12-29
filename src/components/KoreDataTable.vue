<!--
  Una tabla con búsqueda, filtros, orden, páginas, selección y edición. Con una lista, lo
  hace todo en el navegador; con un paginador de Laravel, pide cada cambio al servidor.
-->
<script setup lang="ts" generic="T">
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight, X } from '@lucide/vue';
import { computed, onBeforeUnmount, onMounted, provide, shallowRef, toRef, useTemplateRef, watch, watchEffect } from 'vue';
import { createDataTable, KORE_DATA_TABLE, type DataRow, type DataTableProps, type KoreTableExport } from '../composables/data-table';
import { useKeptFocus } from '../composables/kept-focus';
import { useLook } from '../composables/look';
import { EXPAND, SELECT, type TableColumn } from '../composables/table-columns';
import { useSteadyFocus } from '../composables/steady-focus';
import { useTableKeyboard } from '../composables/table-keyboard';
import type { KoreIconSource } from '../config';
import { quietFocus } from '../utils/quiet-focus';
import type { KorePaginator } from '../utils/paginator';
import type { KoreBulkAction, KoreColumn, KorePinSide, KoreRowId, KoreTableFilter, KoreTablePreset, KoreTableQuery, KoreTableSelection, KoreTableView } from '../utils/table-types';
import { formatDate, formatNumber, SHORT_DATE, valueAt } from '../utils/table-values';
import { replaceText } from '../utils/text';
import DataCards from './data-table/DataCards.vue';
import DataCell from './data-table/DataCell.vue';
import DataDescribed from './data-table/DataDescribed.vue';
import DataHeaderMenu from './data-table/DataHeaderMenu.vue';
import DataPills from './data-table/DataPills.vue';
import DataToolbar from './data-table/DataToolbar.vue';
import KoreEmptyState from './KoreEmptyState.vue';
import KoreLoading from './KoreLoading.vue';
import KorePagination, { type KorePaginationVariant } from './KorePagination.vue';
import KoreSkeletonTable from './KoreSkeletonTable.vue';
import type { KoreTableSort } from './KoreTable.vue';

const props = withDefaults(
    defineProps<{
        columns: readonly KoreColumn<T>[];
        /** Una lista, o un paginador de Laravel. Sin nada todavía, la silueta. */
        rows?: readonly T[] | KorePaginator<T> | null;
        /** Qué identifica a cada fila. De fábrica, su `id`. */
        rowKey?: (keyof T & string) | ((row: T, index: number) => KoreRowId);
        rowClass?: (row: T, index: number) => unknown;
        /** El nombre de la tabla para un lector de pantalla. */
        caption?: string;
        filters?: readonly KoreTableFilter[];
        /** Filtros ya preparados, en pestañas. */
        presets?: readonly KoreTablePreset[];
        /** Lo que se puede hacer con varias filas a la vez. */
        bulkActions?: readonly KoreBulkAction<T>[];
        /** De fábrica, si hay `bulkActions`. Una función dice qué filas se pueden elegir. */
        selectable?: boolean | ((row: T) => boolean);
        searchable?: boolean;
        searchPlaceholder?: string;
        /** `false`: ordenar por una columna quita las demás. */
        multiSort?: boolean;
        /** El orden con el que empieza el servidor. Lo pone `useTableVisit`. */
        defaultSorts?: readonly KoreTableSort[];
        /** `false`: con las filas en el navegador, todas seguidas. */
        paginated?: boolean;
        perPageOptions?: readonly number[];
        paginatorVariant?: KorePaginationVariant;
        filterLayout?: 'popover' | 'slide-down' | 'inline' | 'drawer';
        /** Con `slide-down`, empieza desplegado. */
        filtersOpen?: boolean;
        columnSelect?: boolean;
        columnMenu?: boolean;
        savedViews?: boolean;
        /** Recuerda las columnas y las vistas en este navegador. Un nombre por tabla. */
        stateKey?: string;
        /** `true`, un CSV de lo filtrado, si las filas están aquí. Con el servidor, una función. */
        exporter?: boolean | ((format: string, context: KoreTableExport) => unknown);
        exportFormats?: readonly string[];
        /** Exportar también las columnas que el usuario ha ocultado. */
        exportHidden?: boolean;
        fileName?: string;
        /** Guarda una celda `editable`. Si falla, la celda se abre otra vez con el error. */
        saveCell?: (row: T, key: string, value: any) => unknown;
        /** Los totales que ha calculado el servidor, por columna. */
        aggregates?: Record<string, unknown>;
        density?: 'compact' | 'normal' | 'relaxed';
        layout?: 'auto' | 'fixed';
        /** Con ella, la cabecera no se va al desplazarse. */
        maxHeight?: string;
        striped?: boolean;
        hoverable?: boolean;
        bordered?: boolean;
        shadow?: boolean;
        responsive?: 'scroll' | 'collapse' | 'card';
        /** El ancho de la tabla, en píxeles, por debajo del que cambia. */
        breakpoint?: number;
        loading?: boolean;
        emptyText?: string;
        emptyIcon?: KoreIconSource;
        animated?: boolean;
    }>(),
    {
        searchable: true, multiSort: true, paginated: true, hoverable: true, animated: true,
        selectable: undefined, columnSelect: undefined, columnMenu: undefined, savedViews: undefined, exporter: undefined,
        bordered: undefined, shadow: undefined, exportFormats: () => ['csv'],
    },
);

type Cell<V> = (props: { row: T; value: V; index: number }) => unknown;
const slots = defineSlots<
    { [K in keyof T & string as `cell-${K}`]?: Cell<T[K]> } & { [K in `cell-${string}`]?: Cell<any> } & {
        [K in `header-${string}`]?: (props: { column: KoreColumn<T>; direction?: 'asc' | 'desc' }) => unknown;
    } & {
        /** El campo de un filtro, a mano. */
        [K in `filter-${string}`]?: (props: { filter: KoreTableFilter; value: any; set: (value: any) => void }) => unknown;
    } & {
        /** Lo que se despliega debajo de la fila. */
        detail?(props: { row: T; index: number }): unknown;
        empty?(): unknown;
        'before-toolbar'?(): unknown;
        'after-toolbar'?(): unknown;
        'toolbar-end'?(): unknown;
        bulk?(props: { selection: KoreTableSelection<T>; clear: () => void }): unknown;
        'after-table'?(): unknown;
    }
>();

const emit = defineEmits<{
    /** La página pedida ya no existe. Justo después llega `update:query` con la última que hay. */
    correctPage: [page: number];
}>();

const query = defineModel<Partial<KoreTableQuery> | null>('query');
/** Los `id` elegidos, también los de otras páginas. */
const selected = defineModel<KoreRowId[]>('selected', { default: () => [] });
/** Todas las que coinciden. Entonces `selected` no cuenta. */
const allSelected = defineModel<boolean>('allSelected', { default: false });
const hidden = defineModel<string[]>('hidden');
const pins = defineModel<Record<string, KorePinSide | null>>('pins', { default: () => ({}) });
const views = defineModel<KoreTableView[]>('views', { default: () => [] });

const root = useTemplateRef<HTMLElement>('root');
const scroller = useTemplateRef<HTMLElement>('scroller');
const toolbar = useTemplateRef<{ focusSearch: () => boolean }>('toolbar');

const table = createDataTable(props as unknown as DataTableProps, { query, selected, all: allSelected, hidden, pins, views }, root);
provide(KORE_DATA_TABLE, table);
const { config, columns, selection } = table;
const { messages, datatable: defaults } = config;
const { datatable: texts } = messages;

const bordered = useLook('table', 'bordered', () => props.bordered, false);
const shadow = useLook('table', 'shadow', () => props.shadow, true);
const density = computed(() => props.density ?? defaults.density);
const layout = computed(() => props.layout ?? defaults.layout);
const CELL = { compact: 'px-3 py-1 text-sm', normal: 'px-4 py-2.5 text-sm', relaxed: 'px-4 py-4 text-base' };
const HEAD = { compact: 'px-3 py-1.5 text-xs', normal: 'px-4 py-2 text-xs', relaxed: 'px-4 py-3 text-sm' };
const ALIGN = { left: 'text-start', center: 'text-center', right: 'text-end' };
const TYPE_ALIGN: Partial<Record<string, keyof typeof ALIGN>> = { number: 'right', boolean: 'center', image: 'center', actions: 'center' };
const alignOf = (column: TableColumn): string => ALIGN[column.align ?? TYPE_ALIGN[column.type ?? 'text'] ?? 'left'];

// ── En estrecho ─────────────────────────────────────────────────────────────

const isNarrow = shallowRef(false);
const responsive = computed(() => props.responsive ?? defaults.responsive);
let observer: ResizeObserver | undefined;
function checkWidth(): void {
    const width = root.value?.clientWidth ?? 0;
    // Dentro de una pestaña cerrada mide cero: no quiere decir que sea estrecha.
    if (width) isNarrow.value = width < (props.breakpoint ?? defaults.breakpoint);
    checkOverflow();
}
const isCards = computed(() => responsive.value === 'card' && isNarrow.value);
const isCollapsed = computed(() => responsive.value === 'collapse' && isNarrow.value);
/** Si ninguna columna dice que se pliega, se quedan las dos primeras y las acciones. */
const collapsed = computed<TableColumn[]>(() => {
    if (!isCollapsed.value) return [];
    const list: TableColumn[] = columns.visible.value.filter((c) => c.type !== 'actions');
    return list.some((c) => c.collapse) ? (list.filter((c) => c.collapse) as TableColumn[]) : list.slice(2);
});
const shown = computed(() => columns.visible.value.filter((c) => !collapsed.value.includes(c)));
const canExpand = computed(() => Boolean(slots.detail) || collapsed.value.length > 0);
watchEffect(() => {
    table.hasDetail.value = canExpand.value && !isCards.value;
    table.folded.value = collapsed.value;
});
const utilities = computed(() => (canExpand.value ? 1 : 0) + (table.canSelect.value ? 1 : 0));

/** Una zona que se desplaza y no tiene nada que enfocar no se puede recorrer con el teclado. */
const overflows = shallowRef(false);
function checkOverflow(): void {
    const box = scroller.value;
    overflows.value = Boolean(box && (box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1));
}
onMounted(() => {
    checkWidth();
    if (typeof ResizeObserver === 'undefined' || !root.value) return;
    observer = new ResizeObserver(checkWidth);
    observer.observe(root.value);
});
watch([table.rows, shown], checkOverflow, { flush: 'post' });
watch([responsive, () => props.breakpoint], checkWidth);
onBeforeUnmount(() => observer?.disconnect());

// ── Esperas ─────────────────────────────────────────────────────────────────

/** Una respuesta rápida no llega a tapar la tabla: sería un parpadeo. */
const isCovered = shallowRef(false);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(() => props.loading, (now) => {
    clearTimeout(timer);
    if (!now) isCovered.value = false;
    else timer = setTimeout(() => (isCovered.value = true), 200);
});
onMounted(() => props.loading && (isCovered.value = true));
onBeforeUnmount(() => clearTimeout(timer));
/** Con una celda abierta no se bloquea: perdería el foco, y con él lo que se está escribiendo. */
const isInert = computed(() => isCovered.value && !table.editing.value);
useKeptFocus(root, () => isInert.value);
useSteadyFocus(root, table.patch);
const isWaiting = computed(() => props.rows === null || props.rows === undefined);

// ── Teclado y selección ─────────────────────────────────────────────────────

const keyboard = useTableKeyboard({
    root,
    ids: () => table.rows.value.map(({ id }) => id),
    columns: () => shown.value.length,
    focusSearch: () => toolbar.value?.focusSearch() ?? false,
    toggleRow: (id, isRange) => table.canSelect.value && selection.toggle(id, isRange),
    togglePage: () => table.canSelect.value && selection.togglePage(),
});

function onSelect(item: DataRow, event: MouseEvent): void {
    selection.toggle(item.id, event.shiftKey);
    // El navegador ya la ha marcado; manda el `v-model`, que puede no aceptarlo.
    const box = event.target as HTMLInputElement;
    requestAnimationFrame(() => (box.checked = item.canSelect && selection.isSelected(item.id)));
}
function onSelectPage(event: MouseEvent): void {
    selection.togglePage();
    const box = event.target as HTMLInputElement;
    requestAnimationFrame(() => {
        box.checked = selection.isPageSelected.value;
        box.indeterminate = selection.isPagePartial.value;
    });
}

// ── Pintar ──────────────────────────────────────────────────────────────────

function pinStyle(key: string): Record<string, string> | undefined {
    const pin = columns.offsets.value[key];
    return pin && { [pin.side === 'left' ? 'insetInlineStart' : 'insetInlineEnd']: `${pin.offset}px` };
}
function pinClass(key: string): string {
    const pin = columns.offsets.value[key];
    if (!pin) return 'relative';
    const line = 'after:pointer-events-none after:absolute after:inset-y-0 after:w-px after:bg-kore-border';
    return `sticky z-1 bg-(--kore-row) ${pin.isEdge ? `${line} ${pin.side === 'left' ? 'after:end-0 after:shadow-[2px_0_4px_var(--kore-pin-shadow)]' : 'after:start-0 after:shadow-[-2px_0_4px_var(--kore-pin-shadow)]'}` : ''}`;
}
const px = (n?: number): string | undefined => (n === undefined ? undefined : `${n}px`);
const headStyle = (column: TableColumn): Record<string, string | undefined> => ({ ...pinStyle(column.key), width: px(column.width), minWidth: px(column.minWidth), maxWidth: px(column.maxWidth) });
const tableStyle = computed(() => {
    if (layout.value !== 'fixed' || isCollapsed.value) return undefined;
    const width = shown.value.reduce((sum, c) => sum + (c.width ?? c.minWidth ?? 150), utilities.value * 48);
    return { tableLayout: 'fixed' as const, minWidth: `${width}px` };
});

const isSelected = (item: DataRow): boolean => table.canSelect.value && item.canSelect && selection.isSelected(item.id);
/** El fondo va en una variable: una celda fija tiene que ser opaca y del mismo color que su fila. */
const rowTone = (item: DataRow, index: number): string => {
    if (keyboard.row.value === index) return '[--kore-row:color-mix(in_oklab,var(--kore-primary)_6%,var(--kore-surface))] ring-2 ring-kore-primary/50 ring-inset';
    // Cada clase, entera y suelta: pegada a un `${`, Tailwind no la ve y la fila se queda sin fondo.
    if (isSelected(item)) return ['[--kore-row:color-mix(in_oklab,var(--kore-primary)_8%,var(--kore-surface))]', props.hoverable && 'hover:[--kore-row:color-mix(in_oklab,var(--kore-primary)_12%,var(--kore-surface))]'].filter(Boolean).join(' ');
    const base = props.striped && index % 2 === 1 ? '[--kore-row:color-mix(in_oklab,var(--kore-muted)_40%,var(--kore-surface))]' : '[--kore-row:var(--kore-surface)]';
    return `${base}${props.hoverable ? ' hover:[--kore-row:color-mix(in_oklab,var(--kore-muted)_70%,var(--kore-surface))]' : ''}`;
};
const isExpanded = (item: DataRow): boolean => canExpand.value && table.expanded.has(String(item.id));
const ariaSort = (column: TableColumn) => (column.sortable ? ({ asc: 'ascending', desc: 'descending', none: 'none' } as const)[table.directionOf(column) ?? 'none'] : undefined);
const titleOf = (item: DataRow, column: TableColumn): string | undefined => {
    const value: unknown = column.maxWidth ? valueAt(item.row, column.key) : undefined;
    return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
};

function aggregateText(column: TableColumn): string {
    const value = table.aggregates.value?.[column.key];
    if (value === null || value === undefined) return '';
    const { locale } = config.form.number;
    if (column.type === 'date' && column.aggregate !== 'count') return formatDate(value, column.dateFormat ?? SHORT_DATE, column.locale ?? locale, column.timezone ?? config.chart.timezone) ?? String(value);
    return formatNumber(value, column.type === 'number' && column.aggregate !== 'count' ? column : {}, locale);
}

// ── Páginas ─────────────────────────────────────────────────────────────────

/** Sin total no hay números: solo si se puede ir atrás o adelante. */
const pager = computed(() => {
    const { server } = table;
    const variant = props.paginatorVariant ?? defaults.paginator;
    if (table.total.value !== null || !server.value) return { variant, total: table.total.value ?? 0, page: table.page.value, more: undefined };
    const { previous, next, page } = server.value;
    if (page) return { variant, page, more: next !== null, total: undefined };
    // Con cursor no hay ni página: se hace como si se estuviera en la segunda, o en la primera si no hay anterior.
    return { variant: variant === 'compact' ? 'default' as const : variant, page: previous === null ? 1 : 2, more: next !== null, total: undefined };
});
function goTo(page: number): void {
    const { server } = table;
    const info = server.value;
    if (info && info.page === 0) {
        const url = page > pager.value.page ? info.next : info.previous;
        const cursor = url && [...new URLSearchParams(url.split('#')[0]!.split('?')[1])].find(([name]) => /(?:^|_)cursor$/.test(name))?.[1];
        if (cursor) table.update({ cursor });
        return;
    }
    if (info?.pages && table.page.value > info.pages) emit('correctPage', page);
    table.update({ page, cursor: null });
}
const hasFooter = computed(() => props.paginated !== false && !isWaiting.value);

const search = toRef(() => table.query.value);
defineExpose({
    /** Lo que está pedido ahora: búsqueda, orden, filtros y página. */
    query: search,
    update: table.update,
    selection: () => selection.selection() as KoreTableSelection<T>,
    clearSelection: selection.clear,
    exportAs: table.exportAs,
});
</script>

<template>
    <div
        ref="root"
        data-kore-datatable
        class="overflow-hidden rounded-kore-lg border border-kore-border bg-kore-surface max-sm:w-full"
        :class="[shadow && 'shadow-kore-sm', keyboard.isRoving.value && '[&_:focus-visible]:outline-none!']"
        :aria-busy="loading || isWaiting || undefined"
        :data-kore-motion="animated ? undefined : 'off'"
    >
        <slot name="before-toolbar" />
        <DataToolbar
            ref="toolbar"
            :searchable
            :search-placeholder="searchPlaceholder"
            :filter-layout="filterLayout ?? defaults.filterLayout"
            :filters-open="filtersOpen"
            :per-page-options="perPageOptions ?? defaults.perPageOptions"
            :column-select="columnSelect ?? defaults.columnSelect"
            :saved-views="savedViews ?? defaults.savedViews"
            :export-formats="exportFormats"
            :show-sort="isCards"
        >
            <template v-for="(_, name) in $slots" #[name]="data"><slot :name="(name as 'bulk')" v-bind="(data as any)" /></template>
        </DataToolbar>
        <slot name="after-toolbar" />
        <DataPills />

        <div v-if="table.actionError.value" role="alert" class="flex items-center justify-between gap-3 border-b border-kore-border bg-kore-destructive/10 px-4 py-2 text-sm text-kore-destructive-text">
            {{ table.actionError.value }}
            <button type="button" :aria-label="texts.close" class="rounded-kore-sm p-1 kore-focus" @click="table.actionError.value = null"><X class="size-4" aria-hidden="true" /></button>
        </div>

        <KoreSkeletonTable v-if="isWaiting" :columns="shown.length || 4" :rows="Math.min(table.perPage.value, 10)" :density class="rounded-none border-0" />
        <div v-else class="relative" :inert="isInert || undefined">
            <div
                ref="scroller"
                class="max-sm:contain-inline-size kore-focus-inset data-kore-pointer:outline-none"
                :class="[maxHeight ? 'overflow-auto' : 'overflow-x-auto', 'max-sm:w-full']"
                :style="maxHeight ? { maxHeight } : undefined"
                v-bind="quietFocus"
                :tabindex="overflows ? 0 : undefined"
                :role="overflows ? 'region' : undefined"
                :aria-label="overflows ? (caption ?? messages.vue.table_rows) : undefined"
            >
                <DataCards v-if="isCards && table.rows.value.length" :row="keyboard.row.value" :cell="keyboard.cell.value" @select="onSelect">
                    <template #default="{ item, column }">
                        <DataDescribed :column :row="item.row"><slot :name="(`cell-${column.key}` as 'cell-.')" :row="item.row" :value="valueAt(item.row, column.key)" :index="item.index"><DataCell :item :column /></slot></DataDescribed>
                    </template>
                    <template v-if="$slots.detail" #detail="{ item }"><slot name="detail" :row="item.row" :index="item.index" /></template>
                </DataCards>
                <table
                    v-else-if="!isCards"
                    class="min-w-full"
                    :class="bordered && '[&_td]:border-e [&_td]:border-kore-border [&_td:last-child]:border-e-0 [&_th]:border-e [&_th]:border-kore-border [&_th:last-child]:border-e-0'"
                    :style="tableStyle"
                >
                    <caption v-if="caption" class="sr-only">{{ caption }}</caption>
                    <thead class="[--kore-row:var(--kore-muted)]" :class="maxHeight ? 'sticky top-0 z-2 shadow-[inset_0_-1px_0_var(--kore-border)]' : 'border-b border-kore-border'">
                        <tr class="bg-(--kore-row)">
                            <th v-if="canExpand" :data-pinned="columns.offsets.value[EXPAND]?.side" :data-column="EXPAND" class="w-10" :class="[HEAD[density], pinClass(EXPAND)]" :style="pinStyle(EXPAND)" />
                            <th v-if="table.canSelect.value" scope="col" :data-pinned="columns.offsets.value[SELECT]?.side" :data-column="SELECT" class="w-10 text-center" :class="[HEAD[density], pinClass(SELECT)]" :style="pinStyle(SELECT)">
                                <input type="checkbox" class="size-4 align-middle kore-checkmark pointer-coarse:size-5" :aria-label="texts.select_all" :checked="selection.isPageSelected.value" :indeterminate="selection.isPagePartial.value" @click="onSelectPage" />
                            </th>
                            <th
                                v-for="column in shown"
                                :key="column.key"
                                scope="col"
                                :data-pinned="columns.offsets.value[column.key]?.side"
                                :data-column="column.key"
                                :aria-sort="ariaSort(column)"
                                class="group/th font-medium whitespace-nowrap text-kore-muted-fg"
                                :class="[HEAD[density], alignOf(column), pinClass(column.key), column.class]"
                                :style="headStyle(column)"
                            >
                                <span class="inline-flex max-w-full items-center gap-0.5">
                                    <button
                                        v-if="column.sortable"
                                        type="button"
                                        :aria-label="replaceText(texts.sort_by, { columna: column.label })"
                                        class="group -my-1 inline-flex min-h-6 min-w-0 items-center gap-1 rounded-kore-sm hover:text-kore-fg kore-transition kore-focus pointer-coarse:min-h-9"
                                        :class="table.directionOf(column) && 'text-kore-fg'"
                                        @click="table.toggleSort(column)"
                                    >
                                        <span class="truncate"><slot :name="(`header-${column.key}` as 'header-')" :column="(column as unknown as KoreColumn<T>)" :direction="table.directionOf(column)">{{ column.label }}</slot></span>
                                        <component
                                            :is="table.directionOf(column) === 'asc' ? ArrowUp : table.directionOf(column) === 'desc' ? ArrowDown : ArrowUpDown"
                                            class="size-3.5 shrink-0"
                                            :class="table.directionOf(column) ? 'text-kore-primary-text' : 'text-kore-muted-fg/50 group-hover:text-kore-muted-fg'"
                                            aria-hidden="true"
                                        />
                                    </button>
                                    <span v-else class="truncate" :class="column.type === 'actions' && 'sr-only'"><slot :name="(`header-${column.key}` as 'header-')" :column="(column as unknown as KoreColumn<T>)">{{ column.label }}</slot></span>
                                    <DataHeaderMenu v-if="(columnMenu ?? defaults.columnMenu) && !isCollapsed && column.type !== 'actions'" :column :can-hide="columnSelect ?? defaults.columnSelect" />
                                </span>
                            </th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-kore-border">
                        <template v-for="(item, index) in table.rows.value" :key="item.key">
                            <tr data-row class="bg-(--kore-row)" :class="[rowTone(item, index), rowClass?.(item.row, index)]" :aria-selected="table.canSelect.value ? isSelected(item) : undefined">
                                <td v-if="canExpand" class="w-10 text-center" :class="[CELL[density], pinClass(EXPAND)]" :style="pinStyle(EXPAND)">
                                    <button type="button" :aria-expanded="isExpanded(item)" :aria-label="texts.expand_row" class="inline-flex rounded-kore-sm p-0.5 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus pointer-coarse:p-2" @click="table.toggleExpanded(item.id)">
                                        <component :is="isExpanded(item) ? ChevronDown : ChevronRight" class="size-4 rtl:-scale-x-100" aria-hidden="true" />
                                    </button>
                                </td>
                                <td v-if="table.canSelect.value" class="w-10 text-center" :class="[CELL[density], pinClass(SELECT)]" :style="pinStyle(SELECT)">
                                    <input type="checkbox" class="size-4 align-middle kore-checkmark pointer-coarse:size-5" :aria-label="table.selectName(item)" :checked="isSelected(item)" :disabled="!item.canSelect" @click="onSelect(item, $event)" />
                                </td>
                                <td
                                    v-for="(column, at) in shown"
                                    :key="column.key"
                                    data-cell
                                    class="text-kore-fg"
                                    :class="[
                                        CELL[density], alignOf(column), pinClass(column.key), column.class,
                                        column.maxWidth ? 'truncate' : column.wrap === false && 'whitespace-nowrap',
                                        column.type === 'number' && 'tabular-nums',
                                        keyboard.row.value === index && keyboard.cell.value === at && 'ring-2 ring-kore-primary ring-inset',
                                    ]"
                                    :style="{ ...pinStyle(column.key), maxWidth: px(column.maxWidth) }"
                                    :title="titleOf(item, column)"
                                >
                                    <DataDescribed :column :row="item.row"><slot :name="(`cell-${column.key}` as 'cell-.')" :row="item.row" :value="valueAt(item.row, column.key)" :index><DataCell :item :column /></slot></DataDescribed>
                                </td>
                            </tr>
                            <tr v-if="isExpanded(item)" class="bg-kore-muted/20">
                                <td :colspan="shown.length + utilities" :class="CELL[density]">
                                    <dl v-if="collapsed.length" class="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                                        <div v-for="column in collapsed" :key="column.key" class="max-w-full basis-[calc(50%-0.5rem)]">
                                            <dt class="text-xs text-kore-muted-fg">{{ column.label }}</dt>
                                            <dd data-cell class="mt-0.5 break-words text-kore-fg"><DataDescribed :column :row="item.row"><slot :name="(`cell-${column.key}` as 'cell-.')" :row="item.row" :value="valueAt(item.row, column.key)" :index><DataCell :item :column /></slot></DataDescribed></dd>
                                        </div>
                                    </dl>
                                    <slot name="detail" :row="item.row" :index />
                                </td>
                            </tr>
                        </template>
                    </tbody>
                    <tfoot v-if="table.aggregates.value && table.rows.value.length" class="border-t border-kore-border [--kore-row:color-mix(in_oklab,var(--kore-muted)_50%,var(--kore-surface))]">
                        <tr class="bg-(--kore-row)">
                            <td v-if="canExpand" :class="[CELL[density], pinClass(EXPAND)]" :style="pinStyle(EXPAND)" />
                            <td v-if="table.canSelect.value" :class="[CELL[density], pinClass(SELECT)]" :style="pinStyle(SELECT)" />
                            <td v-for="column in shown" :key="column.key" class="font-semibold text-kore-fg tabular-nums" :class="[CELL[density], alignOf(column), pinClass(column.key)]" :style="pinStyle(column.key)">
                                <template v-if="aggregateText(column)"><span v-if="column.aggregateLabel" class="text-xs font-normal text-kore-muted-fg">{{ column.aggregateLabel }}: </span>{{ aggregateText(column) }}</template>
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>
            <!-- Fuera de la tabla: dentro, el mensaje se iría de lado con las columnas. -->
            <div v-if="!table.rows.value.length" role="status"><slot name="empty"><KoreEmptyState :title="emptyText ?? texts.empty" :icon="emptyIcon ?? defaults.emptyIcon" title-as="p" /></slot></div>
            <KoreLoading v-if="isCovered" overlay />
        </div>

        <div v-if="hasFooter" class="border-t border-kore-border bg-kore-muted/40 px-4 py-2.5 empty:hidden">
            <KorePagination :info="table.total.value !== null" :total="pager.total" :more="pager.more" :per-page="table.perPage.value" :page="pager.page" :variant="pager.variant" @update:page="goTo" />
        </div>
        <slot name="after-table" />
    </div>
</template>
