/** Qué columnas se ven, en qué orden y cuáles están fijas a un lado. */
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue';
import type { KoreColumn, KorePinSide } from '../utils/table-types';

export type TableColumn = KoreColumn & { label: string };
/** Las que no son datos: la casilla y la flecha de cada fila. */
export const SELECT = '__select';
export const EXPAND = '__expand';

/** Lo que tiene que quedar para las columnas que sí se desplazan. */
const ROOM = { px: 240, share: 0.4 };

export function useTableColumns(options: {
    columns: () => readonly KoreColumn[];
    hidden: Ref<string[]>;
    pins: Ref<Record<string, KorePinSide | null>>;
    utilities: () => string[];
    /** Las que no se pintan en su sitio porque no caben. */
    folded: () => readonly TableColumn[];
    root: Readonly<Ref<HTMLElement | null>>;
}) {
    const { hidden, pins, root } = options;
    /** `false` si el usuario no puede ocultarla; las que ni existen para él no salen. */
    const all = computed<TableColumn[]>(() => options.columns().filter((c) => !c.hidden).map((c) => ({ ...c, label: c.label ?? c.key })));
    const pinOf = (column: KoreColumn): KorePinSide | null => (column.key in pins.value ? pins.value[column.key]! : (column.pinned ?? null));
    const isHidden = (column: KoreColumn): boolean => column.hideable !== false && hidden.value.includes(column.key);

    /** Las fijas van a su lado: si se quedaran donde estaban, fijar la última no se notaría. */
    const visible = computed<TableColumn[]>(() => {
        const shown = all.value.filter((c) => !isHidden(c));
        const at = (side: KorePinSide | null): TableColumn[] => shown.filter((c) => pinOf(c) === side);
        return [...at('left'), ...at(null), ...at('right')];
    });
    const hideable = computed(() => all.value.filter((c) => c.hideable !== false && c.type !== 'actions'));

    function toggleHidden(key: string): void {
        if (hidden.value.includes(key)) hidden.value = hidden.value.filter((k) => k !== key);
        // Sin ninguna columna no quedaría dónde pulsar para recuperarlas.
        else if (visible.value.filter((c) => c.type !== 'actions').length > 1) hidden.value = [...hidden.value, key];
    }
    function togglePin(key: string, side: KorePinSide): void {
        const column = all.value.find((c) => c.key === key);
        if (column) pins.value = { ...pins.value, [key]: pinOf(column) === side ? null : side };
    }
    const defaultHidden = (): string[] => options.columns().filter((c) => c.deselected).map((c) => c.key);
    const isDefault = computed(() => {
        const base = defaultHidden();
        return !Object.keys(pins.value).length && base.length === hidden.value.length && base.every((key) => hidden.value.includes(key));
    });
    function reset(): void {
        hidden.value = defaultHidden();
        pins.value = {};
    }

    // ── Dónde se queda cada columna fija ────────────────────────────────────

    /** Lo medido. El servidor usa los anchos declarados. */
    const measured = shallowRef<Record<string, number>>({});
    const box = shallowRef(0);
    const widthOf = (key: string): number => measured.value[key] ?? (key === SELECT || key === EXPAND ? 48 : (all.value.find((c) => c.key === key)?.width ?? 150));

    const offsets = computed(() => {
        const folded = new Set(options.folded().map((c) => c.key));
        const shown = visible.value.filter((c) => !folded.has(c.key));
        const result: Record<string, { side: KorePinSide; offset: number; isEdge: boolean }> = {};
        const left = shown.filter((c) => pinOf(c) === 'left').map((c) => c.key);
        // La casilla va por delante de las fijas: si no se fijara, pasarían por encima de ella.
        const start = left.length ? [...options.utilities(), ...left] : [];
        const end = shown.filter((c) => pinOf(c) === 'right').map((c) => c.key).reverse();
        // En estrecho, las fijas taparían a las demás para siempre: se sueltan las que hagan falta.
        if (box.value) {
            const limit = box.value - Math.min(ROOM.px, box.value * ROOM.share);
            let total = [...start, ...end].reduce((sum, key) => sum + widthOf(key), 0);
            // Primero la casilla y la flecha; luego las de la derecha, y las de la izquierda, de dentro afuera.
            for (const key of [...start.slice(0, start.length - left.length), ...end.toReversed(), ...left.toReversed()]) {
                if (total <= limit) break;
                const list = end.includes(key) ? end : start;
                list.splice(list.indexOf(key), 1);
                total -= widthOf(key);
            }
        }
        let at = 0;
        for (const key of start) {
            result[key] = { side: 'left', offset: at, isEdge: key === start.at(-1) };
            at += widthOf(key);
        }
        at = 0;
        for (const key of end) {
            result[key] = { side: 'right', offset: at, isEdge: key === end.at(-1) };
            at += widthOf(key);
        }
        return result;
    });

    function measure(): void {
        if (!visible.value.some((c) => pinOf(c))) return;
        box.value = root.value?.clientWidth ?? 0;
        // También las que no están fijas: si se olvidara lo que mide una soltada, volvería a fijarse.
        const next: Record<string, number> = {};
        for (const th of root.value?.querySelectorAll<HTMLElement>('th[data-column]') ?? []) {
            // Puede haber otra tabla en el detalle de una fila.
            if (th.closest('[data-kore-datatable]') !== root.value) continue;
            const { width } = th.getBoundingClientRect();
            if (!width) return;
            next[th.dataset.column!] = width;
        }
        const before = measured.value;
        if (Object.keys(next).some((key) => Math.abs((before[key] ?? 0) - next[key]!) > 0.5)) measured.value = next;
    }
    let observer: ResizeObserver | undefined;
    onMounted(() => {
        measure();
        if (typeof ResizeObserver === 'undefined' || !root.value) return;
        observer = new ResizeObserver(() => measure());
        observer.observe(root.value);
    });
    // Otros datos cambian los anchos sin que cambie el de la tabla.
    watch([visible, offsets], () => measure(), { flush: 'post' });
    onBeforeUnmount(() => observer?.disconnect());

    return { all, visible, hideable, isHidden, pinOf, toggleHidden, togglePin, reset, isDefault, offsets, measure };
}
