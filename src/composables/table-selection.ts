/** Qué filas están elegidas, también las de otras páginas. */
import { computed, shallowRef, type Ref } from 'vue';
import type { KoreRowId, KoreTableQuery, KoreTableSelection } from '../utils/table-types';

export interface SelectableRow {
    id: KoreRowId;
    row: any;
    canSelect: boolean;
}

export function useTableSelection(options: {
    ids: Ref<KoreRowId[]>;
    all: Ref<boolean>;
    /** Las filas de esta página. */
    page: () => readonly SelectableRow[];
    total: () => number | null;
    /** Cuántas se pueden elegir de todas las que coinciden, si se sabe. */
    eligible: () => number | null;
    query: () => KoreTableQuery;
    /** Las filas que se conocen de otras páginas: todas, si están en el navegador. */
    known: () => readonly SelectableRow[];
}) {
    const { ids, all } = options;
    /** El servidor manda `7` y otra pantalla `'7'`: es la misma fila. */
    const chosen = computed(() => new Set(ids.value.map(String)));
    const selectable = computed(() => options.page().filter(({ canSelect }) => canSelect));
    const last = shallowRef<string | null>(null);

    const isSelected = (id: KoreRowId): boolean => all.value || chosen.value.has(String(id));
    const isPageSelected = computed(() => selectable.value.length > 0 && selectable.value.every(({ id }) => isSelected(id)));
    const isPagePartial = computed(() => !isPageSelected.value && selectable.value.some(({ id }) => isSelected(id)));
    const available = computed(() => options.eligible() ?? options.total());
    const count = computed(() => (all.value ? (available.value ?? ids.value.length) : ids.value.length));
    const hasOthers = computed(() => {
        if (all.value) return false;
        const here = new Set(options.page().map(({ id }) => String(id)));
        return ids.value.some((id) => !here.has(String(id)));
    });
    const canSelectAll = computed(() => !all.value && isPageSelected.value && (available.value ?? 0) > ids.value.length);

    const add = (list: readonly SelectableRow[]): void => {
        const extra = list.filter(({ id }) => !chosen.value.has(String(id))).map(({ id }) => id);
        if (extra.length) ids.value = [...ids.value, ...extra];
    };
    const remove = (list: readonly SelectableRow[]): void => {
        const gone = new Set(list.map(({ id }) => String(id)));
        ids.value = ids.value.filter((id) => !gone.has(String(id)));
    };
    /** Suelta filas que ya no existen. */
    const drop = (gone: readonly KoreRowId[]): void => {
        const names = new Set(gone.map(String));
        if (ids.value.some((id) => names.has(String(id)))) ids.value = ids.value.filter((id) => !names.has(String(id)));
    };

    function toggle(id: KoreRowId, isRange = false): void {
        const list = selectable.value;
        const at = list.findIndex((item) => String(item.id) === String(id));
        if (at === -1) return;
        const wasSelected = isSelected(id);
        const from = isRange && last.value !== null ? list.findIndex((item) => String(item.id) === last.value) : -1;
        last.value = String(id);
        const range = from === -1 ? [list[at]!] : list.slice(Math.min(from, at), Math.max(from, at) + 1);
        if (!all.value) return wasSelected ? remove(range) : add(range);
        // Salir de «todas» deja elegidas las que se ven, menos estas. De una vez: el `v-model` tarda en volver.
        const gone = new Set(range.map((item) => String(item.id)));
        all.value = false;
        ids.value = list.filter((item) => !gone.has(String(item.id))).map((item) => item.id);
    }

    function togglePage(): void {
        if (all.value) return clear();
        if (isPageSelected.value) remove(selectable.value);
        else add(selectable.value);
    }

    function clear(): void {
        if (ids.value.length) ids.value = [];
        if (all.value) all.value = false;
        last.value = null;
    }

    const selection = (): KoreTableSelection => ({
        ids: all.value ? [] : [...ids.value],
        all: all.value,
        count: count.value,
        rows: options.known().filter(({ id, canSelect }) => canSelect && isSelected(id)).map(({ row }) => row),
        query: options.query(),
    });

    return { isSelected, isPageSelected, isPagePartial, available, count, hasOthers, canSelectAll, toggle, togglePage, clear, drop, selection, selectAll: () => void (all.value = true) };
}
