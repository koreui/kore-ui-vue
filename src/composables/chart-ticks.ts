/**
 * Cuántas etiquetas caben bajo un gráfico. El servidor no puede medir texto y recorta con «…»
 * la que no cabe; el navegador sí puede, y un número recortado no es un número: pone menos.
 */
import { computed, onBeforeUnmount, onMounted, shallowRef, type Ref } from 'vue';
import { textWidth } from '../charts/format';
import type { Plot } from '../charts/plot';
import type { XTick } from '../charts/scales';

/** Lo que se deja entre dos etiquetas, en píxeles. */
const GAP = 6;

interface Label {
    pos: number;
    /** En `ch`: una cota por arriba, que es lo que sabe el servidor. */
    width: number;
    label: string;
    context?: string | null;
}

/** Lo que mide de verdad un texto. Sin `canvas`, `null`. */
function createRuler(el: Element): ((text: string) => number) | null {
    const context = document.createElement('canvas').getContext?.('2d');
    if (!context) return null;
    context.font = getComputedStyle(el).font;
    // Las cifras del eje son todas igual de anchas; las del `canvas`, no.
    return (text) => context.measureText(text.replace(/\d/g, '0')).width + 1;
}

/** Mide la franja de las etiquetas. Dentro lleva un elemento `data-ch` de diez cifras de ancho. */
function useLane(lane: Readonly<Ref<HTMLElement | null>>) {
    const size = shallowRef<{ width: number; ch: number; ruler: ReturnType<typeof createRuler> } | null>(null);
    let observer: ResizeObserver | undefined;

    onMounted(() => {
        if (typeof ResizeObserver === 'undefined' || !lane.value) return;
        observer = new ResizeObserver(() => {
            const width = lane.value?.clientWidth ?? 0;
            const sample = lane.value?.querySelector('[data-ch]');
            const ch = sample?.getBoundingClientRect().width ?? 0;
            size.value = width > 0 && ch > 0 ? { width, ch: ch / 10, ruler: createRuler(sample!) } : null;
        });
        observer.observe(lane.value);
    });
    onBeforeUnmount(() => observer?.disconnect());

    return {
        size,
        /** `isInside`: las de los bordes se corren hacia dentro. */
        fits(labels: readonly Label[], isInside: boolean): boolean {
            const { width, ch, ruler } = size.value!;
            let end = -Infinity;
            return labels.every((label) => {
                const own = ruler ? Math.max(ruler(label.label), ruler(label.context ?? '')) : label.width * ch;
                const center = (label.pos / 100) * width - own / 2;
                const start = isInside ? Math.max(0, Math.min(width - own, center)) : center;
                const isFree = start >= end + GAP;
                end = start + own;
                return isFree;
            });
        },
    };
}

/** Las del eje de abajo de un gráfico con ejes. */
export function usePlotTicks(lane: Readonly<Ref<HTMLElement | null>>, plot: () => Plot, wanted: () => number) {
    const { size, fits } = useLane(lane);
    return computed<readonly XTick[]>(() => {
        const { isHorizontal, valueTicks, xTicks, x } = plot();
        const given = isHorizontal ? valueTicks : xTicks;
        // Un nombre recortado sí se entiende.
        if (!size.value || (!isHorizontal && x.kind === 'band')) return given;

        let chosen: readonly XTick[] = given;
        if (isHorizontal) for (let step = 2; !fits(chosen, true) && step <= given.length; step++) chosen = given.filter((_, i) => i % step === 0);
        // Pedir menos y no saltarse: así siguen cayendo en principios de mes o de día.
        else if (!fits(given, true)) {
            for (let count = wanted() - 1; !fits(chosen, true) && count > 0; count--) chosen = x.ticks(count);
            // De trimestres se pasa a años: si quitar una de cada dos deja más, mejor eso.
            for (let step = 2; step < given.length; step++) {
                const thin = given.filter((_, i) => i % step === 0);
                if (!fits(thin, true)) continue;
                if (thin.length > chosen.length || !fits(chosen, true)) chosen = thin;
                break;
            }
        }
        return fits(chosen, true) ? chosen.map((tick) => ({ ...tick, room: 100 })) : chosen;
    });
}

/** Las de las columnas de un mapa de calor. */
export function useColumnTicks(lane: Readonly<Ref<HTMLElement | null>>, ticks: () => readonly { label: string; pos: number; room: number }[]) {
    const { size, fits } = useLane(lane);
    return computed(() => {
        const given = ticks().map((tick) => ({ ...tick, width: textWidth(tick.label) }));
        if (!size.value) return given;
        for (let step = 1; step < given.length; step++) {
            const chosen = given.filter((_, i) => i % step === 0);
            if (fits(chosen, false)) return chosen.map((tick) => ({ ...tick, room: 100 }));
        }
        return given.slice(0, 1);
    });
}
