/** Deslizar el bottom-sheet con el asa, con puntos de parada o sin ellos. */
import { computed, ref, type CSSProperties, type Ref } from 'vue';
import type { KoreModalProps } from './modal-layout';

/** Sin puntos de parada: cuánto hay que bajarlo para cerrarlo. */
const THRESHOLD = 80;
/** Menos que esto es un toque, no un arrastre. */
const TAP = 5;

const css = (punto: number): string => (punto <= 1 ? `${punto * 100}dvh` : `min(${punto}px, 100dvh)`);
const px = (punto: number): number => (punto <= 1 ? punto * window.innerHeight : Math.min(punto, window.innerHeight));

export function useSheet(props: KoreModalProps, snap: Ref<number>, onDismiss: () => void) {
    const points = computed(() => (props.type === 'bottom-sheet' ? [...(props.snapPoints ?? [])].sort((a, b) => a - b) : []));
    const index = computed(() => Math.min(Math.max(snap.value, 0), points.value.length - 1));
    const top = computed(() => points.value[points.value.length - 1] ?? 0);
    const current = computed(() => points.value[index.value] ?? 0);

    let startY: number | null = null;
    /** Lo que se ha movido el dedo, aunque el panel haya hecho tope. */
    let travel = 0;
    const dragging = ref(false);
    const offset = ref(0);

    /**
     * Con puntos de parada el panel mide siempre lo del más alto y se baja con
     * `transform`; la entrada y la salida usan `translate`, así que no se pisan.
     * El relleno de abajo es lo que queda fuera de la pantalla: sin él, el final
     * del contenido y el pie no se podrían alcanzar.
     *
     * Sin ellos basta `translate`, la propiedad que anima `kore-slide-down`: al
     * soltar vuelve, o sigue bajando, desde donde está el dedo.
     */
    const style = computed<CSSProperties | undefined>(() => {
        if (points.value.length === 0) {
            return offset.value ? { translate: `0 ${offset.value}px`, transition: 'none' } : undefined;
        }
        const oculto = `${css(top.value)} - ${css(current.value)}`;
        return {
            height: css(top.value),
            maxHeight: 'none',
            paddingBottom: `calc(${oculto})`,
            transform: `translateY(calc(${oculto} + ${offset.value}px))`,
            transitionProperty: dragging.value ? 'none' : 'opacity, translate, display, overlay, transform',
        };
    });

    function start(event: PointerEvent): void {
        startY = event.clientY;
        travel = 0;
        dragging.value = true;
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }

    function move(event: PointerEvent): void {
        if (startY === null) return;
        travel = Math.max(travel, Math.abs(event.clientY - startY));
        // Hacia arriba, hasta el punto más alto.
        const limite = points.value.length ? px(current.value) - px(top.value) : 0;
        offset.value = Math.max(limite, event.clientY - startY);
    }

    function end(event: PointerEvent): void {
        if (startY === null) return;
        const movido = offset.value;
        reset();
        if (event.type !== 'pointerup') return;

        if (points.value.length === 0) {
            if (movido > THRESHOLD) onDismiss();
            return;
        }
        // Tocar el asa sin arrastrar: quien no puede arrastrar también la usa.
        if (travel < TAP) {
            snap.value = (index.value + 1) % points.value.length;
            return;
        }
        const altura = px(current.value) - movido;
        const distancias = points.value.map((p) => Math.abs(px(p) - altura));
        const cerca = Math.min(...distancias);
        if (altura < cerca) onDismiss();
        else snap.value = distancias.indexOf(cerca);
    }

    /** Se ha cerrado, o abierto otra vez, con el dedo puesto. */
    function reset(): void {
        startY = null;
        offset.value = 0;
        dragging.value = false;
    }

    function onKeydown(event: KeyboardEvent): void {
        const ultimo = points.value.length - 1;
        const destino = { ArrowUp: index.value + 1, ArrowDown: index.value - 1, Home: 0, End: ultimo }[event.key];
        if (destino === undefined) return;
        event.preventDefault();
        snap.value = Math.min(Math.max(destino, 0), ultimo);
    }

    /** Con puntos de parada el asa es un control más, también para el teclado. */
    const handle = computed(() =>
        points.value.length > 1
            ? {
                  role: 'slider',
                  tabindex: 0,
                  'aria-orientation': 'vertical' as const,
                  'aria-valuemin': 1,
                  'aria-valuemax': points.value.length,
                  'aria-valuenow': index.value + 1,
                  onKeydown,
              }
            : {},
    );

    return { style, handle, start, move, end, reset };
}
