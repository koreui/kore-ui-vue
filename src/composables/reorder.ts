/**
 * Reordenar filas arrastrando por el asa, con ratón o dedo, o con las flechas.
 * Mientras se arrastra solo se mueven con `transform`; el orden cambia al soltar.
 */
import { nextTick, onBeforeUnmount, shallowRef, watch, type CSSProperties, type Ref } from 'vue';

/** A esta distancia del borde, arrastrar desplaza lo que haya que desplazar. */
const EDGE = 48;

function scrollParentOf(element: HTMLElement): HTMLElement {
    for (let node = element.parentElement; node; node = node.parentElement) {
        if (node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
    }
    return document.documentElement;
}

export function useReorder(settings: {
    list: Readonly<Ref<HTMLElement | null>>;
    count: () => number;
    /** Cambia si las filas ya no son las que se midieron al empezar. */
    version: () => string;
    enabled: () => boolean;
    move: (from: number, to: number) => Promise<void>;
}) {
    const drag = shallowRef<{ from: number; to: number; offset: number } | null>(null);

    interface Session {
        from: number;
        pointer: number;
        startY: number;
        y: number;
        /** Dónde estaba la lista al empezar: si la página se desplaza, el dedo no ha movido la fila. */
        top: number;
        rects: { top: number; height: number }[];
        scroller: HTMLElement;
        frame: number;
    }
    let session: Session | null = null;
    /** Lo que se aparta cada fila para dejar el hueco. */
    let gap = 0;

    const listTop = (): number => settings.list.value?.getBoundingClientRect().top ?? 0;

    function update(): void {
        if (!session) return;
        const { from, rects } = session;
        const moved = session.y - session.startY - (listTop() - session.top);
        if (!drag.value && Math.abs(moved) < 4) return;

        const own = rects[from]!;
        const end = rects.at(-1)!;
        // Sin salir de la lista: una fila por debajo de la última alarga lo que se puede desplazar, y no acabaría nunca.
        const offset = Math.min(Math.max(moved, rects[0]!.top - own.top), end.top + end.height - own.top - own.height);
        const top = own.top + offset;
        let to = from;
        rects.forEach((rect, i) => {
            const middle = rect.top + rect.height / 2;
            if (i > from && top + own.height > middle) to = i;
            if (i < from && top < middle && i < to) to = i;
        });
        drag.value = { from, to, offset };
    }

    function scrollAtEdge(): void {
        if (!session) return;
        const box = session.scroller === document.documentElement ? null : session.scroller.getBoundingClientRect();
        // Lo que se ve de la caja: puede salirse de la ventana, y el puntero no.
        const over = session.y - (Math.min(box?.bottom ?? Infinity, window.innerHeight) - EDGE);
        const under = Math.max(box?.top ?? 0, 0) + EDGE - session.y;
        if (drag.value && (over > 0 || under > 0)) {
            session.scroller.scrollBy({ top: (over > 0 ? over : -under) / 4, behavior: 'instant' });
            update();
        }
        session.frame = requestAnimationFrame(scrollAtEdge);
    }

    function onMove(event: PointerEvent): void {
        if (event.pointerId !== session?.pointer) return;
        session.y = event.clientY;
        update();
    }

    function onUp(event: PointerEvent): void {
        if (event.pointerId === session?.pointer) stop(event.type === 'pointerup');
    }

    /** Escape cancela el arrastre, no cierra el modal que lo contiene. */
    function onKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        stop(false);
    }

    function stop(drop: boolean): void {
        if (!session) return;
        cancelAnimationFrame(session.frame);
        session = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('scroll', update, true);
        window.removeEventListener('keydown', onKey, true);
        const last = drag.value;
        drag.value = null;
        if (drop && last) void moveAndFocus(last.from, last.to);
    }

    async function moveAndFocus(from: number, to: number): Promise<void> {
        await settings.move(from, to);
        await nextTick();
        settings.list.value?.children[to]?.querySelector<HTMLElement>('[data-kore-grip]')?.focus();
    }

    function onPointerdown(event: PointerEvent, from: number): void {
        const list = settings.list.value;
        if (!list || session || event.button !== 0 || event.ctrlKey || !settings.enabled()) return;
        const rects = Array.from(list.children, (row) => row.getBoundingClientRect()).map(({ top, height }) => ({ top, height }));
        if (!rects[from]) return;
        // Sin esto se seleccionaría el texto de las filas al pasar por encima.
        event.preventDefault();
        (event.currentTarget as HTMLElement).focus();
        gap = rects.length > 1 ? rects[from].height + (rects[1]!.top - rects[0]!.top - rects[0]!.height) : 0;
        session = {
            from, rects,
            pointer: event.pointerId,
            startY: event.clientY,
            y: event.clientY,
            top: listTop(),
            scroller: scrollParentOf(list),
            frame: requestAnimationFrame(scrollAtEdge),
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        window.addEventListener('scroll', update, true);
        window.addEventListener('keydown', onKey, true);
    }

    function onKeydown(event: KeyboardEvent, from: number): void {
        const last = settings.count() - 1;
        const to = { ArrowUp: from - 1, ArrowDown: from + 1, Home: 0, End: last }[event.key];
        if (to === undefined || session || !settings.enabled()) return;
        event.preventDefault();
        if (to >= 0 && to <= last) void moveAndFocus(from, to);
    }

    /** Estilo de una fila mientras se arrastra alguna. */
    function styleOf(index: number): CSSProperties | undefined {
        const state = drag.value;
        if (!state) return undefined;
        if (index === state.from) return { transform: `translateY(${state.offset}px)`, position: 'relative', zIndex: 1 };
        const down = index > state.from && index <= state.to;
        const up = index < state.from && index >= state.to;
        return { transform: down ? `translateY(${-gap}px)` : up ? `translateY(${gap}px)` : 'translateY(0)' };
    }

    // Si llega otra lista a mitad, las posiciones medidas ya no valen.
    watch([settings.version, settings.enabled], () => stop(false), { flush: 'sync' });
    onBeforeUnmount(() => stop(false));

    return { drag, styleOf, onPointerdown, onKeydown };
}
