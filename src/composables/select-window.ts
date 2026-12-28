/**
 * Pinta solo el tramo visible de una lista larga.
 *
 * El original pinta todas las opciones: con 10.000 son 120.000 nodos y más de un
 * segundo para abrir. Aquí se pintan las que se ven y dos huecos que ocupan lo
 * que falta. Las filas pueden medir distinto (con descripción, encabezados de
 * grupo, un slot): el alto se estima por tipo y se corrige al pintarlas.
 */
import { computed, nextTick, ref, watch, type Ref } from 'vue';

export interface SelectWindowRow {
    id: string;
    /** Las filas del mismo tipo se suponen igual de altas hasta medirlas. */
    kind: 'group' | 'option' | 'described';
}

const THRESHOLD = 100;
/** Filas pintadas de más a cada lado, para desplazarse sin huecos. */
const OVERSCAN = 12;
/** Alto de `max-h-60`, para antes de poder medirlo. */
const VIEWPORT = 240;
/** El relleno (`p-1`) de la lista, arriba y abajo. */
const PADDING = 8;

export function useSelectWindow(settings: {
    rows: () => readonly SelectWindowRow[];
    mode: () => boolean | 'auto';
    scroller: Readonly<Ref<HTMLElement | null>>;
}) {
    const { rows, scroller } = settings;
    const estimates = { group: 28, option: 32, described: 48 };
    const known = new Set<SelectWindowRow['kind']>();
    const heights = new Map<string, number>();
    /** `heights` no es reactivo: con 10.000 filas saldría caro. */
    const revision = ref(0);
    const top = ref(0);

    const windowed = computed(() => {
        const mode = settings.mode();
        return mode === 'auto' ? rows().length > THRESHOLD : mode;
    });

    const heightOf = (row: SelectWindowRow): number => heights.get(row.id) ?? estimates[row.kind];

    /** Dónde empieza cada fila; el último es el alto total. */
    const offsets = computed(() => {
        void revision.value;
        const list = windowed.value ? rows() : [];
        const result = new Float64Array(list.length + 1);
        list.forEach((row, i) => (result[i + 1] = result[i]! + heightOf(row)));
        return result;
    });

    /** La fila que ocupa esa posición, por búsqueda binaria. */
    function rowAt(position: number): number {
        const list = offsets.value;
        let low = 0;
        let high = Math.max(0, list.length - 2);
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (list[middle]! <= position) low = middle;
            else high = middle - 1;
        }
        return low;
    }

    const viewport = (): number => scroller.value?.clientHeight || VIEWPORT;
    const start = computed(() => (windowed.value ? Math.max(0, rowAt(top.value) - OVERSCAN) : 0));
    const end = computed(() =>
        windowed.value ? Math.min(rows().length, rowAt(top.value + viewport()) + 1 + OVERSCAN) : rows().length,
    );

    function sync(): void {
        top.value = scroller.value?.scrollTop ?? 0;
    }

    /** Mide lo pintado. Si algo no medía lo previsto, lo que se está viendo no se mueve. */
    function measure(): void {
        const element = scroller.value;
        if (!element || !windowed.value) return;

        const anchor = rowAt(element.scrollTop);
        const within = element.scrollTop - offsets.value[anchor]!;
        let changed = false;

        for (const node of element.querySelectorAll<HTMLElement>('[data-row]')) {
            const row = rows()[Number(node.dataset.row)];
            const height = node.offsetHeight;
            if (!row || height === 0) continue;
            if (!known.has(row.kind)) {
                known.add(row.kind);
                changed ||= estimates[row.kind] !== height;
                estimates[row.kind] = height;
            }
            if (Math.abs(heightOf(row) - height) < 1) continue;
            heights.set(row.id, height);
            changed = true;
        }
        if (!changed) return;

        revision.value++;
        const target = offsets.value[anchor]! + within;
        if (anchor === 0 || Math.abs(target - element.scrollTop) < 1) return;
        void nextTick(() => {
            element.scrollTop = target;
            sync();
        });
    }

    watch([start, end, rows], measure, { flush: 'post' });

    const reveal = (index: number): void =>
        scroller.value?.querySelector<HTMLElement>(`[data-row="${index}"]`)?.scrollIntoView?.({ block: 'nearest' });

    return {
        windowed,
        start,
        end,
        before: computed(() => offsets.value[start.value] ?? 0),
        after: computed(() => (windowed.value ? offsets.value[rows().length]! - offsets.value[end.value]! : 0)),
        sync,
        /** Al principio de la lista. */
        reset(): void {
            if (scroller.value) scroller.value.scrollTop = 0;
            sync();
            measure();
        },
        /** Lleva a la vista una fila, aunque todavía no esté pintada. */
        async scrollTo(index: number): Promise<void> {
            const first = rows()[index - 1]?.kind === 'group' ? index - 1 : index;

            // Al pintarla se sabe lo que mide de verdad, y puede haber que afinar.
            for (let i = 0; windowed.value && scroller.value && i < 3; i++) {
                const element = scroller.value;
                const from = offsets.value[first]!;
                const to = offsets.value[index + 1]! + PADDING;
                const before = element.scrollTop;
                if (from < before) element.scrollTop = from;
                else if (to > before + viewport()) element.scrollTop = to - viewport();
                sync();
                await nextTick();
                await nextTick();
                if (i > 0 && Math.abs(element.scrollTop - before) < 1) break;
            }

            await nextTick();
            // El encabezado del grupo también, cuando es su primera opción.
            if (first !== index) reveal(first);
            reveal(index);
        },
    };
}
