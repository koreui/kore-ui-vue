/** Lo que se mueve en un gráfico: el tramo que se ve y los datos que llegan solos. */
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, shallowRef, watch, type Ref } from 'vue';
import type { KoreChartStreamProps } from '../charts/marks';
import { clampWindow, minWindow } from '../charts/plot';
import { FULL, type Window } from '../charts/scales';
import { duration } from '../charts/time';

/** El principio y el fin de lo que se ve, en % del total. */
export type KoreChartWindow = [from: number, to: number];

/** Refs y no valores: `KoreChart` se los pasa a sus piezas sin repintarse él, que volvería a leer su slot. */
export interface ChartState {
    /** El índice en `data` de la fila señalada. */
    active: Ref<number | null | undefined>;
    hidden: Ref<readonly string[] | undefined>;
    window: Ref<KoreChartWindow | null | undefined>;
}

/** Los datos de una fila, para el tooltip. */
export interface ChartTipContent {
    index: number;
    label: string;
    series: { key: string; name: string; color: string; value: number | null; label: string }[];
}

export type ChartZoom = ReturnType<typeof useChartZoom>;

export function useChartZoom(model: Ref<KoreChartWindow | null | undefined>, rows: () => number) {
    /** Mientras se arrastra: el `v-model` cambia al soltar. */
    const draft = shallowRef<Window | null>(null);
    const view = computed<Window>(() => draft.value ?? clampWindow(model.value, rows()) ?? FULL);
    const isZoomed = computed(() => view.value[0] > 0.01 || view.value[1] < 99.99);

    function commit(next: Window | null): void {
        draft.value = null;
        const wanted = clampWindow(next, rows());
        if (String(wanted) !== String(clampWindow(model.value, rows()))) model.value = wanted as KoreChartWindow | null;
    }
    return {
        draft,
        view,
        isZoomed,
        commit,
        reset: () => commit(null),
        /** Con menos de 1 amplía. `focus` es el punto que se queda quieto, en % de lo que se ve. */
        zoomBy(factor: number, focus = 50): void {
            const [from, to] = view.value;
            // En el límite, antes de colocarla: si no, seguiría girando la rueda y el tramo se iría de debajo del ratón.
            const size = Math.max(minWindow(rows()), (to - from) * factor);
            const start = from + ((to - from) * focus) / 100 - (size * focus) / 100;
            commit(size >= 100 ? null : [start, start + size]);
        },
        /** Desplaza lo que se ve, en % de su tamaño. */
        nudge(percent: number): void {
            const [from, to] = view.value;
            const step = Math.max(-from, Math.min(100 - to, ((to - from) * percent) / 100));
            commit([from + step, to + step]);
        },
    };
}

interface Streamer {
    load: () => unknown;
    every: () => number;
    isZoomed: () => boolean;
    isBusy: () => boolean;
}
/** Los que piden con la misma función: el de menor intervalo trae los datos de todos, y si alguien señala uno, se paran todos. */
const streamers = new Set<Streamer>();

/** Pide datos cada cierto tiempo, salvo mientras alguien los está mirando de cerca. */
export function useChartStream(stream: () => KoreChartStreamProps | null, isBusy: () => boolean, isZoomed: () => boolean): void {
    let timer: ReturnType<typeof setInterval> | undefined;
    let isLoading = false;
    const self: Streamer = { load: () => stream()?.load, every: () => every.value ?? Infinity, isBusy, isZoomed };

    async function tick(): Promise<void> {
        // Con la pestaña oculta serían peticiones para nadie.
        if (isLoading || document.hidden) return;
        const load = stream()?.load;
        const group = [...streamers].filter((other) => other === self || other.load() === load);
        const first = group.reduce((best, other) => (other.every() < best.every() ? other : best));
        if (first !== self || group.some((other) => other.isBusy()) || group.every((other) => other.isZoomed())) return;
        isLoading = true;
        try {
            await stream()?.load();
        } catch (error) {
            console.error('[kore-ui] KoreChartStream no pudo traer los datos:', error);
        } finally {
            isLoading = false;
        }
    }
    const every = computed(() => {
        const given = stream();
        if (!given) return null;
        const ms = duration(given.every ?? '5s');
        if (!ms && process.env.NODE_ENV !== 'production') console.warn(`[kore-ui] KoreChartStream: «${given.every}» no es un intervalo. Escribe «5s», «500ms» o milisegundos.`);
        return Math.max(100, ms || 5000);
    });
    const stop = (): void => {
        clearInterval(timer);
        streamers.delete(self);
    };
    const start = (): void => {
        clearInterval(timer);
        if (every.value === null) return stop();
        streamers.add(self);
        timer = setInterval(() => void tick(), every.value);
    };
    onMounted(() => {
        start();
        watch(every, start);
    });
    onActivated(start);
    onDeactivated(stop);
    onBeforeUnmount(stop);
}
