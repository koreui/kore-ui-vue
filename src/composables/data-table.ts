/** El estado de `KoreDataTable` y todo lo que se puede hacer con él. Sus piezas lo reciben con `inject`. */
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, shallowReactive, shallowRef, watch, type InjectionKey, type Ref } from 'vue';
import type { KoreTableSort } from '../components/KoreTable.vue';
import { useKoreConfig } from '../config';
import { announce } from '../utils/announce';
import { errorText, isAbort } from '../utils/error-text';
import { readPaginator, type KorePaginator } from '../utils/paginator';
import { equalPlain } from '../utils/plain';
import { aggregateRows, filterRows, sortRows } from '../utils/table-local';
import { fitsFilter, isEmptyFilter, newQuery, sameQuery } from '../utils/table-query';
import type { KoreBulkAction, KoreColumn, KoreEditable, KoreFilterValue, KorePinSide, KoreRowAction, KoreRowId, KoreTableFilter, KoreTablePreset, KoreTableQuery, KoreTableSelection, KoreTableView } from '../utils/table-types';
import { cellText, dayIn, toCsv, valueAt } from '../utils/table-values';
import { createNumberFormat, type NumberFormat } from '../utils/number';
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
    defaultSorts?: readonly KoreTableSort[];
    perPageOptions?: readonly number[];
    exporter?: boolean | ((format: string, context: KoreTableExport) => unknown);
    fileName?: string;
    exportHidden?: boolean;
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

type EditorKind = NonNullable<KoreEditable<any>['input']>;
interface Editing {
    cell: string;
    id: KoreRowId;
    kind: EditorKind;
    draft: string;
    /** El texto con el que se abrió. Si sigue igual, no hay nada que guardar. */
    original: string;
    /** La ha vuelto a abrir un rechazo, y puede que ya se esté escribiendo en otro sitio. */
    isRetry: boolean;
}
const sameSorts = (a: readonly KoreTableSort[], b: readonly KoreTableSort[]): boolean =>
    a.length === b.length && a.every(({ key, direction }, i) => key === b[i]!.key && direction === b[i]!.direction);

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

    /** Lo pedido en esta misma tarea: el `v-model` del padre todavía no ha vuelto. */
    let ahead: KoreTableQuery | null = null;
    /** Sube cuando se quitan o se cambian los filtros de golpe: gana a lo que se esté escribiendo. */
    const filterResets = shallowRef(0);

    function update(patch: Partial<KoreTableQuery>): void {
        if ('filters' in patch) filterResets.value++;
        apply(patch);
    }
    function apply(patch: Partial<KoreTableQuery>): void {
        const base = ahead ?? query.value;
        const next = { ...base, ...patch };
        const isSame = sameQuery(next, base);
        if (!isSame && !('page' in patch) && !('cursor' in patch)) Object.assign(next, { page: 1, cursor: null });
        const changesRows = !isSame && ('search' in patch || 'filters' in patch);
        // Tocar un filtro a mano ya no es el filtro guardado, ni la vista.
        if (changesRows && !('preset' in patch)) next.preset = null;
        if (!('page' in patch) && !('cursor' in patch)) activeView.value = null;
        // Lo elegido puede haber quedado fuera, y una acción sobre algo que no se ve es un susto.
        if (changesRows) selection.clear();
        ahead = next;
        void nextTick(() => (ahead = null));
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
        eligible: () => (isLocal.value ? eligible.value : null),
        query: () => query.value,
        known: () => (isLocal.value ? seenIds(matching.value) : rows.value),
    });

    const eligible = computed(() => {
        const can = props.selectable;
        return typeof can === 'function' ? matching.value.filter((row) => can(row)).length : matching.value.length;
    });
    // Una fila que ya no está no puede seguir contando, ni ir en la próxima acción.
    const localIds = computed(() => new Set(seenIds(props.rows as readonly any[]).map(({ id }) => String(id))));
    watch(() => (isLocal.value && models.selected.value.length ? localIds.value : null), (now, before) => {
        if (now && before) selection.drop([...before].filter((id) => !now.has(id)));
    });

    // ── Columnas ────────────────────────────────────────────────────────────

    const hidden = computed<string[]>({
        get: () => models.hidden.value ?? props.columns.filter((c) => c.deselected).map((c) => c.key),
        set: (value) => (models.hidden.value = value),
    });
    const hasDetail = shallowRef(false);
    /** Las que están plegadas porque no caben. */
    const folded = shallowRef<readonly TableColumn[]>([]);
    const columns = useTableColumns({
        columns: () => props.columns, hidden, pins: models.pins, root, folded: () => folded.value,
        utilities: () => [...(hasDetail.value ? [EXPAND] : []), ...(canSelect.value ? [SELECT] : [])],
    });

    // ── Orden ───────────────────────────────────────────────────────────────

    const sortKeyOf = (column: KoreColumn): string => column.sortKey ?? column.key;
    const directionOf = (column: KoreColumn): 'asc' | 'desc' | undefined => query.value.sorts.find((s) => s.key === sortKeyOf(column))?.direction;

    /** El orden con el que empieza el servidor. No es de nadie: no lleva pastilla, y no se suma al que se elija. */
    const isDefaultSort = computed(() => sameSorts(query.value.sorts, props.defaultSorts ?? []));

    function setSort(column: KoreColumn, direction: 'asc' | 'desc' | null): void {
        const key = sortKeyOf(column);
        const { sorts } = query.value;
        const others = props.multiSort === false || (isDefaultSort.value && !directionOf(column)) ? [] : sorts.filter((s) => s.key !== key);
        if (direction === null) return update({ sorts: sorts.filter((s) => s.key !== key) });
        const isKnown = sorts.some((s) => s.key === key);
        // Al cambiar de sentido conserva su puesto: el que manda sigue mandando.
        const next: KoreTableSort[] = isKnown && props.multiSort !== false ? sorts.map((s) => (s.key === key ? { key, direction } : s)) : [...others, { key, direction }];
        update({ sorts: next });
    }
    /** Ascendente, descendente y sin orden. */
    function toggleSort(column: KoreColumn): void {
        const now = directionOf(column);
        // Quitar el de fábrica lo volvería a poner: se pasa al otro sentido.
        const next = now === undefined ? 'asc' : now === 'asc' ? 'desc' : null;
        setSort(column, isDefaultSort.value && now ? (now === 'asc' ? 'desc' : 'asc') : next);
    }
    const sortPills = computed(() =>
        isDefaultSort.value ? [] : query.value.sorts.map((sort) => ({ ...sort, label: columns.all.value.find((c) => sortKeyOf(c) === sort.key)?.label ?? sort.key })),
    );

    // ── Filtros ─────────────────────────────────────────────────────────────

    const setFilter = (key: string, value: KoreFilterValue): void => {
        const before = (ahead ?? query.value).filters;
        const filters = { ...before };
        if (isEmptyFilter(value)) delete filters[key];
        else filters[key] = value;
        if (!equalPlain(filters, before)) apply({ filters });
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
        const label = name.trim().slice(0, 60);
        // Con el nombre de otra, la sustituye: dos iguales no se distinguirían.
        models.views.value = [...models.views.value.filter((view) => view.name !== label), {
            id, name: label, hidden: [...hidden.value], pins: { ...models.pins.value },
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
        // Desde que se guardó, un filtro puede haber cambiado de tipo o ya no existir.
        const filters = Object.fromEntries(Object.entries(view.query.filters ?? {}).filter(([key, value]) => filterDefs.value.some((f) => f.key === key && fitsFilter(f, value))));
        update({ ...view.query, filters, preset: null });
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
            if (isAlive && !isAbort(error)) actionError.value = errorText(error, messages.vue.action_error);
            return false;
        } finally {
            running.delete(name);
        }
    }

    async function runRowAction(action: KoreRowAction, { row, id, index }: DataRow): Promise<void> {
        const asked = query.value;
        const isDone = await run(`${String(id)}:${action.label}`, typeof action.confirm === 'function' ? action.confirm(row) : action.confirm, () => action.run?.(row));
        await nextTick();
        if (!isDone || !isAlive || !sameQuery(asked, query.value) || rows.value.some((item) => item.id === id)) return;
        if (!isLocal.value) selection.drop([id]);
        // El botón se ha ido con su fila: el foco pasa a la que ocupa su sitio.
        rescueFocus((el) => {
            const nodes = el.querySelectorAll('[data-row]');
            const buttons = nodes[Math.min(index, nodes.length - 1)]?.querySelectorAll<HTMLElement>('button');
            return buttons?.[buttons.length - 1];
        });
    }

    /** Si el foco se ha quedado en ninguna parte, lo lleva a otro sitio de la tabla. Un diálogo tarda en devolverlo. */
    function rescueFocus(find: (root: HTMLElement) => HTMLElement | null | undefined): void {
        for (const delay of [0, 150, 400]) {
            setTimeout(() => {
                if (!isAlive || !root.value || document.activeElement !== document.body) return;
                (find(root.value) ?? root.value.querySelector<HTMLElement>('button, input'))?.focus({ preventScroll: true });
            }, delay);
        }
    }

    async function runBulk(action: KoreBulkAction): Promise<void> {
        const chosen = selection.selection();
        const fill = (text: string): string => replaceText(text, { count: chosen.count });
        const { confirm } = action;
        const question = typeof confirm === 'object'
            ? { ...confirm, title: fill(confirm.title), description: confirm.description === undefined ? undefined : fill(confirm.description) }
            : confirm === undefined ? undefined : fill(confirm);
        const isDone = await run(`bulk:${action.label}`, question, () => action.run(chosen));
        // La barra de la selección se va, y con ella el botón pulsado.
        rescueFocus((el) => el.querySelector<HTMLElement>('thead input[type="checkbox"]:not(:disabled), [data-row] input[type="checkbox"]:not(:disabled)'));
        if (!isDone || action.keepSelection || !isAlive) return;
        // Lo que se haya elegido mientras tanto se queda.
        if (!chosen.all) selection.drop(chosen.ids);
        else if (models.all.value) selection.clear();
    }

    // ── Exportar ────────────────────────────────────────────────────────────

    const canExport = computed(() => typeof props.exporter === 'function' || (Boolean(props.exporter) && isLocal.value));

    async function exportAs(format: string): Promise<void> {
        const shown = (props.exportHidden ? columns.all : columns.visible).value.filter((c) => c.type !== 'actions');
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

    const editing = ref<Editing | null>(null);
    /** Vue está moviendo nodos: lo que pierda el foco no lo ha dejado nadie. */
    const patch = { isOn: false };
    const cellErrors = shallowReactive(new Map<string, string>());
    /** Lo que se acaba de escribir, mientras el servidor contesta. */
    const pending = shallowReactive(new Map<string, unknown>());

    const editorOf = (column: KoreColumn): KoreEditable<any> | null => (column.editable ? (column.editable === true ? {} : column.editable) : null);
    /** Por celda: si cada una mirara `editing`, abrir una pondría a la cola todas las de la tabla. */
    const openCells = shallowReactive(new Set<string>());
    watch(
        () => editing.value?.cell,
        (now, before) => {
            if (before !== undefined) openCells.delete(before);
            if (now !== undefined) openCells.add(now);
        },
        { flush: 'sync' },
    );
    const isEditing = (item: DataRow, column: KoreColumn): boolean => openCells.has(cellKey(item.id, column.key));
    const isSaving = (item: DataRow, column: KoreColumn): boolean => pending.has(cellKey(item.id, column.key));
    const cellErrorOf = (item: DataRow, column: KoreColumn): string | undefined => cellErrors.get(cellKey(item.id, column.key));
    /** La fila tal como se ve: con lo que se está guardando. */
    const shownRow = (item: DataRow, column: KoreColumn): any => {
        const cell = cellKey(item.id, column.key);
        return pending.has(cell) ? withValue(item.row, column.key, pending.get(cell)) : item.row;
    };

    /** Se escribe y se lee como se ve: con la coma en español. */
    const numberFormat = (column: KoreColumn): NumberFormat =>
        createNumberFormat({ locale: (column.type === 'number' && column.locale) || config.form.number.locale, precision: 20, grouping: false });

    function editorText(column: KoreColumn, value: unknown, kind: EditorKind): string {
        if (kind === 'number' && value !== null && value !== '' && Number.isFinite(Number(value))) return numberFormat(column).edit(Number(value));
        if (kind !== 'date') return String(value ?? '').replace(/\r\n?/g, '\n');
        return dayIn(value, (column.type === 'date' && column.timezone) || config.chart.timezone) ?? '';
    }
    function openEditor(item: DataRow, column: KoreColumn, draft: unknown, isRetry: boolean): void {
        const value: unknown = valueAt(item.row, column.key);
        const editor = editorOf(column);
        const guess = editor?.options ? 'select' : column.type === 'number' || column.type === 'date' ? column.type : 'text';
        const given = editor?.input ?? guess;
        // Un `<input>` se comería los saltos de línea.
        const kind = given === 'text' && typeof value === 'string' && /[\r\n]/.test(value) ? 'textarea' : given;
        editing.value = { cell: cellKey(item.id, column.key), id: item.id, kind, isRetry, draft: editorText(column, draft, kind), original: editorText(column, value, kind) };
    }
    function startEdit(item: DataRow, column: KoreColumn): void {
        if (isSaving(item, column)) return;
        if (editing.value) cellErrors.delete(editing.value.cell);
        cellErrors.delete(cellKey(item.id, column.key));
        openEditor(item, column, valueAt(item.row, column.key), false);
    }
    const failCell = (item: DataRow, column: KoreColumn, text: string): void => void cellErrors.set(cellKey(item.id, column.key), text);
    // La fila que se editaba ya no está, y no puede reaparecer abierta en otra página.
    watch(rows, (list) => {
        if (!editing.value && !cellErrors.size) return;
        const here = new Set(list.map(({ id }) => String(id)));
        if (editing.value && !here.has(String(editing.value.id))) cancelEdit();
        for (const cell of cellErrors.keys()) if (!here.has(cell.split('\u0000')[0]!)) cellErrors.delete(cell);
    });
    function cancelEdit(): void {
        if (editing.value) cellErrors.delete(editing.value.cell);
        editing.value = null;
    }

    let saveQueue: Promise<void> | null = null;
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
        // De una en una, como KoreKanban: dos respuestas al revés dejarían a la vista la más vieja.
        const previous = saveQueue;
        let finish = (): void => {};
        saveQueue = new Promise((resolve) => (finish = resolve));
        if (previous) await previous;
        try {
            await props.saveCell(item.row, column.key, value);
        } catch (error) {
            if (!isAlive) return;
            const text = errorText(error, messages.vue.action_error);
            if (!rows.value.some(({ id }) => id === item.id)) return void (actionError.value = text);
            cellErrors.set(cell, text);
            if (column.type === 'boolean') {
                if (root.value) announce(text, root.value);
            }
            // Vuelve con lo que se escribió, para corregirlo; si se está editando otra, no se la quita.
            else if (!editing.value) openEditor(item, column, value, true);
        } finally {
            finish();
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

    /** «Seleccionar fila: Ana». La primera columna es la que dice de quién es. */
    function selectName(item: DataRow): string {
        const column = columns.visible.value.find(({ type }) => type !== 'actions');
        return [config.messages.datatable.select_row, column && cellText(column, item.row, config)].filter(Boolean).join(': ');
    }

    return {
        selectName, props, config, isLocal, query, update, filterResets, isAlive: () => isAlive, rows, total, page, perPage, server, canSelect, selection, columns, hasDetail, folded, isDefaultSort,
        directionOf, setSort, toggleSort, sortPills, filterDefs, activeFilters, setFilter,
        applyPreset, clearPreset, views: models.views, activeView, saveView, applyView, clearView, deleteView,
        actionError, running, runRowAction, rescueFocus, runBulk, canExport, exportAs,
        editing, editorOf, numberFormat, isEditing, isSaving, cellErrorOf, shownRow, startEdit, cancelEdit, saveCell, failCell, patch,
        aggregates, expanded, toggleExpanded,
    };
}
export type { TableColumn };
