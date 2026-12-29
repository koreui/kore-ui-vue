/** El estado de `KoreDataTable` y todo lo que se puede hacer con él. Sus piezas lo reciben con `inject`. */
import { computed, inject, onBeforeUnmount, onMounted, ref, shallowReactive, shallowRef, watch, type InjectionKey, type Ref } from 'vue';
import type { KoreTableSort } from '../components/KoreTable.vue';
import { useKoreConfig } from '../config';
import { announce } from '../utils/announce';
import { readPaginator, type KorePaginator } from '../utils/paginator';
import { equalPlain } from '../utils/plain';
import { aggregateRows, filterRows, sortRows } from '../utils/table-local';
import { isEmptyFilter, newQuery } from '../utils/table-query';
import type { KoreBulkAction, KoreColumn, KoreEditable, KoreFilterValue, KorePinSide, KoreRowAction, KoreRowId, KoreTableFilter, KoreTablePreset, KoreTableQuery, KoreTableSelection, KoreTableView } from '../utils/table-types';
import { toCsv, valueAt } from '../utils/table-values';
import { replaceText } from '../utils/text';
import { useConfirm, type KoreConfirmOptions } from './confirm';
import { EXPAND, SELECT, useTableColumns, type TableColumn } from './table-columns';
import { useTableSelection } from './table-selection';

export interface DataTableProps {
    columns: readonly KoreColumn[];
    rows?: readonly any[] | KorePaginator<any> | null;
    rowKey?: string | ((row: any, index: number) => KoreRowId);
    paginated?: boolean;
    filters?: readonly KoreTableFilter[];
    presets?: readonly KoreTablePreset[];
    bulkActions?: readonly KoreBulkAction[];
    selectable?: boolean | ((row: any) => boolean);
    multiSort?: boolean;
    perPageOptions?: readonly number[];
    exporter?: boolean | ((format: string, context: KoreTableExport) => unknown);
    fileName?: string;
    saveCell?: (row: any, key: string, value: any) => unknown;
    aggregates?: Record<string, unknown>;
    stateKey?: string;
}

export interface KoreTableExport {
    query: KoreTableQuery;
    /** Las que se ven, en su orden. */
    columns: string[];
    selection: KoreTableSelection;
}

export interface DataRow {
    row: any;
    id: KoreRowId;
    /** Para Vue: única aunque se repita el `id`. */
    key: PropertyKey;
    canSelect: boolean;
    index: number;
}

interface Models {
    query: Ref<Partial<KoreTableQuery> | null | undefined>;
    selected: Ref<KoreRowId[]>;
    all: Ref<boolean>;
    hidden: Ref<string[] | undefined>;
    pins: Ref<Record<string, KorePinSide | null>>;
    views: Ref<KoreTableView[]>;
}

export type DataTable = ReturnType<typeof createDataTable>;
export const KORE_DATA_TABLE: InjectionKey<DataTable> = Symbol('kore-data-table');
export const useDataTable = (): DataTable => inject(KORE_DATA_TABLE)!;

const cellKey = (id: KoreRowId, key: string): string => `${String(id)}\u0000${key}`;

/** Una copia de la fila con otro valor en esa celda. */
function withValue(row: any, key: string, value: unknown): any {
    const [first, ...rest] = key.split('.') as [string, ...string[]];
    return { ...row, [first]: rest.length ? withValue(row?.[first], rest.join('.'), value) : value };
}

export function createDataTable(props: Readonly<DataTableProps>, models: Models, root: Readonly<Ref<HTMLElement | null>>) {
    const config = useKoreConfig();
    const { messages } = config;
    const ask = useConfirm();

    // ── Estado ──────────────────────────────────────────────────────────────

    const isLocal = computed(() => Array.isArray(props.rows));
    const starting = props.presets?.find((p) => p.default && !p.hidden);
    /** Sin `v-model:query`, se empieza por el filtro guardado de fábrica. */
    const initial = starting && Array.isArray(props.rows) ? fromPreset(starting) : {};
    const query = computed(() => newQuery(models.query.value ?? initial, config.datatable.perPage));
    const filterDefs = computed(() => (props.filters ?? []).filter((f) => !f.hidden));

    function fromPreset(preset: KoreTablePreset): Partial<KoreTableQuery> {
        return {
            preset: preset.key, filters: { ...preset.filters }, sorts: [...(preset.sorts ?? [])], search: preset.search ?? '',
            ...(preset.perPage ? { perPage: preset.perPage } : {}),
        };
    }

    const activeView = shallowRef<string | null>(null);

    function update(patch: Partial<KoreTableQuery>): void {
        const next = { ...query.value, ...patch };
        if (!('page' in patch) && !('cursor' in patch)) Object.assign(next, { page: 1, cursor: null });
        const changesRows = 'search' in patch || 'filters' in patch;
        // Tocar un filtro a mano ya no es el filtro guardado, ni la vista.
        if (changesRows && !('preset' in patch)) next.preset = null;
        if (!('page' in patch) && !('cursor' in patch)) activeView.value = null;
        // Lo elegido puede haber quedado fuera, y una acción sobre algo que no se ve es un susto.
        if (changesRows) selection.clear();
        models.query.value = next;
    }

    // ── Filas ───────────────────────────────────────────────────────────────

    const columnsList = computed<readonly KoreColumn[]>(() => props.columns.filter((c) => !c.hidden));
    const matching = computed<readonly any[]>(() => {
        if (!isLocal.value) return [];
        const found = filterRows(props.rows as readonly any[], query.value, columnsList.value, props.filters ?? [], config);
        return sortRows(found, query.value, columnsList.value, config);
    });
    const server = computed(() => (props.rows && !isLocal.value ? readPaginator(props.rows as KorePaginator) : null));
    const total = computed<number | null>(() => (isLocal.value ? matching.value.length : (server.value?.total ?? null)));
    const page = computed(() => {
        if (!isLocal.value) return server.value?.page || query.value.page;
        return Math.min(query.value.page, Math.max(1, Math.ceil(matching.value.length / query.value.perPage)));
    });

    /** El servidor puede usar otro tamaño del que se pide, y las páginas son las suyas. */
    const perPage = computed(() => {
        const paginator = isLocal.value ? null : (props.rows as KorePaginator | null | undefined);
        return (paginator?.meta ?? paginator)?.per_page || query.value.perPage;
    });

    const seenIds = (rows: readonly any[], from = 0): DataRow[] => {
        const seen = new Map<string, number>();
        return rows.map((row, i) => {
            const index = i + from;
            const given: unknown = typeof props.rowKey === 'function' ? props.rowKey(row, index) : valueAt(row, props.rowKey ?? 'id');
            const id = typeof given === 'string' || typeof given === 'number' ? given : `fila-${index}`;
            const times = seen.get(String(id)) ?? 0;
            seen.set(String(id), times + 1);
            const canSelect = typeof props.selectable === 'function' ? props.selectable(row) : true;
            return { row, id, key: times ? `${String(id)}-repetida-${times}` : id, canSelect, index: i };
        });
    };
    const rows = computed<DataRow[]>(() => {
        if (!isLocal.value) return seenIds((props.rows as KorePaginator | null | undefined)?.data ?? []);
        if (props.paginated === false) return seenIds(matching.value);
        const from = (page.value - 1) * query.value.perPage;
        return seenIds(matching.value.slice(from, from + query.value.perPage), from);
    });

    // ── Selección ───────────────────────────────────────────────────────────

    const canSelect = computed(() => props.selectable !== false && (Boolean(props.selectable) || (props.bulkActions?.length ?? 0) > 0));
    const selection = useTableSelection({
        ids: models.selected,
        all: models.all,
        page: () => rows.value,
        total: () => total.value,
        query: () => query.value,
        known: () => (isLocal.value ? seenIds(matching.value) : rows.value),
    });

    // ── Columnas ────────────────────────────────────────────────────────────

    const hidden = computed<string[]>({
        get: () => models.hidden.value ?? props.columns.filter((c) => c.deselected).map((c) => c.key),
        set: (value) => (models.hidden.value = value),
    });
    const hasDetail = shallowRef(false);
    const columns = useTableColumns({
        columns: () => props.columns, hidden, pins: models.pins, root,
        utilities: () => [...(hasDetail.value ? [EXPAND] : []), ...(canSelect.value ? [SELECT] : [])],
    });

    // ── Orden ───────────────────────────────────────────────────────────────

    const sortKeyOf = (column: KoreColumn): string => column.sortKey ?? column.key;
    const directionOf = (column: KoreColumn): 'asc' | 'desc' | undefined => query.value.sorts.find((s) => s.key === sortKeyOf(column))?.direction;

    function setSort(column: KoreColumn, direction: 'asc' | 'desc' | null): void {
        const key = sortKeyOf(column);
        const { sorts } = query.value;
        const others = props.multiSort === false ? [] : sorts.filter((s) => s.key !== key);
        if (direction === null) return update({ sorts: sorts.filter((s) => s.key !== key) });
        const isKnown = sorts.some((s) => s.key === key);
        // Al cambiar de sentido conserva su puesto: el que manda sigue mandando.
        const next: KoreTableSort[] = isKnown && props.multiSort !== false ? sorts.map((s) => (s.key === key ? { key, direction } : s)) : [...others, { key, direction }];
        update({ sorts: next });
    }
    /** Ascendente, descendente y sin orden. */
    function toggleSort(column: KoreColumn): void {
        const now = directionOf(column);
        setSort(column, now === undefined ? 'asc' : now === 'asc' ? 'desc' : null);
    }
    const sortPills = computed(() =>
        query.value.sorts.map((sort) => ({ ...sort, label: columns.all.value.find((c) => sortKeyOf(c) === sort.key)?.label ?? sort.key })),
    );

    // ── Filtros ─────────────────────────────────────────────────────────────

    const setFilter = (key: string, value: KoreFilterValue): void => {
        const filters = { ...query.value.filters };
        if (isEmptyFilter(value)) delete filters[key];
        else filters[key] = value;
        if (!equalPlain(filters, query.value.filters)) update({ filters });
    };
    const activeFilters = computed(() => filterDefs.value.filter((f) => !isEmptyFilter(query.value.filters[f.key])));

    function applyPreset(preset: KoreTablePreset): void {
        if (query.value.preset === preset.key) return clearPreset();
        update({ perPage: query.value.perPage, ...fromPreset(preset) });
    }
    const clearPreset = (): void => update({ preset: null, filters: {}, sorts: [], search: '' });

    // ── Vistas guardadas ────────────────────────────────────────────────────

    function saveView(name: string): void {
        const { search, sorts, filters, perPage } = query.value;
        const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        models.views.value = [...models.views.value, {
            id, name: name.trim().slice(0, 60), hidden: [...hidden.value], pins: { ...models.pins.value },
            query: { search, sorts: [...sorts], filters: { ...filters }, perPage },
        }];
        activeView.value = id;
    }
    function clearView(): void {
        columns.reset();
        update({ search: '', sorts: [], filters: {}, preset: null });
    }
    function applyView(view: KoreTableView): void {
        if (activeView.value === view.id) return clearView();
        models.hidden.value = [...view.hidden];
        models.pins.value = { ...view.pins };
        update({ ...view.query, preset: null });
        activeView.value = view.id;
    }
    function deleteView(id: string): void {
        models.views.value = models.views.value.filter((v) => v.id !== id);
        if (activeView.value === id) activeView.value = null;
    }

    // ── Recordar en este navegador ──────────────────────────────────────────

    onMounted(() => {
        if (!props.stateKey) return;
        const name = `kore-datatable:${props.stateKey}`;
        try {
            const saved: unknown = JSON.parse(localStorage.getItem(name) ?? 'null');
            if (saved && typeof saved === 'object') restore(saved as Record<string, unknown>);
        } catch {
            // Sin almacenamiento, o con algo que no es suyo, se empieza de cero.
        }
        watch([models.hidden, models.pins, models.views], () => {
            try {
                localStorage.setItem(name, JSON.stringify({ hidden: models.hidden.value, pins: models.pins.value, views: models.views.value }));
            } catch {
                // No se recuerda, y lo demás funciona.
            }
        }, { deep: true });
    });
    function restore({ hidden: h, pins, views }: Record<string, unknown>): void {
        if (Array.isArray(h)) models.hidden.value = h.filter((k) => typeof k === 'string');
        if (pins && typeof pins === 'object') models.pins.value = Object.fromEntries(Object.entries(pins).filter(([, side]) => side === null || side === 'left' || side === 'right'));
        if (Array.isArray(views)) models.views.value = (views as KoreTableView[]).filter((v) => v && typeof v.id === 'string' && typeof v.name === 'string' && v.query && Array.isArray(v.hidden) && v.pins);
    }

    // ── Acciones ────────────────────────────────────────────────────────────

    /** Lo que ha ido mal, a la vista: una acción que falla callada parece que funcionó. */
    const actionError = shallowRef<string | null>(null);
    const running = shallowReactive(new Set<string>());
    let isAlive = true;
    onBeforeUnmount(() => (isAlive = false));
    const errorText = (error: unknown): string => (error instanceof Error && error.message) || messages.vue.action_error;

    async function run(name: string, confirm: string | KoreConfirmOptions | undefined, action: () => unknown): Promise<boolean> {
        if (running.has(name)) return false;
        actionError.value = null;
        running.add(name);
        try {
            if (confirm === undefined) await action();
            // Con el diálogo delante, el error y la espera se ven en él.
            else return await ask({ ...(typeof confirm === 'string' ? { title: confirm } : confirm), onConfirm: action });
            return true;
        } catch (error) {
            if (isAlive) actionError.value = errorText(error);
            return false;
        } finally {
            running.delete(name);
        }
    }

    const runRowAction = (action: KoreRowAction, { row, id }: DataRow): Promise<boolean> =>
        run(`${String(id)}:${action.label}`, typeof action.confirm === 'function' ? action.confirm(row) : action.confirm, () => action.run?.(row));

    async function runBulk(action: KoreBulkAction): Promise<void> {
        const chosen = selection.selection();
        const fill = (text: string): string => replaceText(text, { count: chosen.count });
        const { confirm } = action;
        const question = typeof confirm === 'object'
            ? { ...confirm, title: fill(confirm.title), description: confirm.description === undefined ? undefined : fill(confirm.description) }
            : confirm === undefined ? undefined : fill(confirm);
        const isDone = await run(`bulk:${action.label}`, question, () => action.run(chosen));
        if (isDone && !action.keepSelection) selection.clear();
    }

    // ── Exportar ────────────────────────────────────────────────────────────

    const canExport = computed(() => typeof props.exporter === 'function' || (Boolean(props.exporter) && isLocal.value));

    async function exportAs(format: string): Promise<void> {
        const shown = columns.visible.value.filter((c) => c.type !== 'actions');
        if (typeof props.exporter === 'function') {
            const exporter = props.exporter;
            await run('export', undefined, () => exporter(format, { query: query.value, columns: shown.map((c) => c.key), selection: selection.selection() }));
            return;
        }
        const max = config.datatable.exportMaxRows;
        const blob = new Blob([toCsv(shown, matching.value.slice(0, max), config)], { type: 'text/csv;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${props.fileName ?? 'export'}.csv`;
        link.click();
        // Safari todavía lo está leyendo.
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
        actionError.value = matching.value.length > max ? replaceText(messages.datatable.export_truncated, { max }) : null;
    }

    // ── Editar en su sitio ──────────────────────────────────────────────────

    const editing = ref<{ cell: string; draft: unknown } | null>(null);
    const cellErrors = shallowReactive(new Map<string, string>());
    /** Lo que se acaba de escribir, mientras el servidor contesta. */
    const pending = shallowReactive(new Map<string, unknown>());

    const editorOf = (column: KoreColumn): KoreEditable<any> | null => (column.editable ? (column.editable === true ? {} : column.editable) : null);
    const isEditing = (item: DataRow, column: KoreColumn): boolean => editing.value?.cell === cellKey(item.id, column.key);
    const isSaving = (item: DataRow, column: KoreColumn): boolean => pending.has(cellKey(item.id, column.key));
    const cellErrorOf = (item: DataRow, column: KoreColumn): string | undefined => cellErrors.get(cellKey(item.id, column.key));
    /** La fila tal como se ve: con lo que se está guardando. */
    const shownRow = (item: DataRow, column: KoreColumn): any => {
        const cell = cellKey(item.id, column.key);
        return pending.has(cell) ? withValue(item.row, column.key, pending.get(cell)) : item.row;
    };

    function startEdit(item: DataRow, column: KoreColumn): void {
        if (isSaving(item, column)) return;
        editing.value = { cell: cellKey(item.id, column.key), draft: valueAt(item.row, column.key) ?? '' };
    }
    function cancelEdit(): void {
        if (editing.value) cellErrors.delete(editing.value.cell);
        editing.value = null;
    }

    /** `true` si la celda se cierra. */
    async function saveCell(item: DataRow, column: KoreColumn, value: unknown): Promise<void> {
        const cell = cellKey(item.id, column.key);
        const problem = editorOf(column)?.validate?.(value, item.row);
        if (problem) return void cellErrors.set(cell, problem);
        cellErrors.delete(cell);
        if (editing.value?.cell === cell) editing.value = null;
        const before = valueAt(item.row, column.key);
        if (Object.is(before, value) || String(before ?? '') === String(value ?? '')) return;
        if (!props.saveCell) {
            if (process.env.NODE_ENV !== 'production') console.warn('[kore-ui] KoreDataTable: una columna es `editable` y falta la prop `save-cell`.');
            return;
        }
        pending.set(cell, value);
        try {
            await props.saveCell(item.row, column.key, value);
        } catch (error) {
            if (!isAlive) return;
            const text = errorText(error);
            cellErrors.set(cell, text);
            if (column.type === 'boolean') {
                if (root.value) announce(text, root.value);
            }
            // Vuelve con lo que se escribió, para corregirlo; si se está editando otra, no se la quita.
            else editing.value ??= { cell, draft: value };
        } finally {
            pending.delete(cell);
        }
    }

    // ── Al pie ──────────────────────────────────────────────────────────────

    const aggregates = computed<Record<string, unknown> | null>(() => {
        const summed = columns.visible.value.filter((c) => c.aggregate);
        if (isLocal.value) return summed.length ? Object.fromEntries(summed.map((c) => [c.key, aggregateRows(c, matching.value)])) : null;
        // Con el servidor solo hay una página: sumarla y ponerlo de total sería mentir.
        return props.aggregates ?? null;
    });

    const expanded = shallowReactive(new Set<string>());
    const toggleExpanded = (id: KoreRowId): void => void (expanded.delete(String(id)) || expanded.add(String(id)));

    return {
        props, config, isLocal, query, update, rows, total, page, perPage, server, canSelect, selection, columns, hasDetail,
        directionOf, setSort, toggleSort, sortPills, filterDefs, activeFilters, setFilter,
        applyPreset, clearPreset, views: models.views, activeView, saveView, applyView, clearView, deleteView,
        actionError, running, runRowAction, runBulk, canExport, exportAs,
        editing, editorOf, isEditing, isSaving, cellErrorOf, shownRow, startEdit, cancelEdit, saveCell,
        aggregates, expanded, toggleExpanded,
    };
}
export type { TableColumn };
