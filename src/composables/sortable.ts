/**
 * Arrastrar elementos dentro de una lista y entre las listas del mismo grupo, con
 * ratón, dedo o teclado. Lo que sigue al puntero es una copia; en la lista queda un
 * hueco, y los datos cambian al soltar.
 */
import { nextTick, onBeforeUnmount, onDeactivated, onMounted, shallowRef, watch, type Ref } from 'vue';

/** A esta distancia del borde, arrastrar desplaza lo que haya que desplazar. */
const EDGE = 48;
/** En táctil sin asa hay que mantener pulsado: deslizar desplaza la página. */
const HOLD = 250;
const CONTROLS =
    'button, input, textarea, select, summary, [contenteditable], [role=button], [role=slider], [role=combobox], [role=menuitem]';

export type KoreListId = string | number | undefined;

interface Entry {
    item: unknown;
    index: number;
    list: KoreListId;
}

export interface SortSettings {
    list: Readonly<Ref<HTMLElement | null>>;
    items: () => readonly unknown[];
    keyOf: (item: unknown) => string;
    id: () => KoreListId;
    group: () => string | undefined;
    enabled: () => boolean;
    accepts: (item: unknown) => boolean;
    /** Se ha soltado aquí. `from.list` puede ser otra lista. */
    drop: (from: Entry, to: number, isOwn: boolean) => void;
    /** Uno de esta lista se ha soltado en otra. */
    remove: (item: unknown) => void;
}

interface Controller extends SortSettings {
    hole: Ref<{ index: number; height: number } | null>;
    dragged: Ref<string | null>;
}

/** De cada lista montada, por su elemento: así se encuentran las demás del grupo. */
const controllers = new WeakMap<Element, Controller>();

const rowsOf = (list: HTMLElement): HTMLElement[] => Array.from(list.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el.dataset.koreSortKey !== undefined);

function scrollParent(element: HTMLElement, axis: 'x' | 'y'): HTMLElement {
    for (let node: HTMLElement | null = element; node; node = node.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(node);
        const fits = axis === 'x' ? node.scrollWidth <= node.clientWidth : node.scrollHeight <= node.clientHeight;
        if (!fits && /auto|scroll/.test(axis === 'x' ? overflowX : overflowY)) return node;
    }
    return document.documentElement;
}

/** La copia que sigue al puntero. Sin nombres ni ids: un radio copiado desmarcaría al original. */
function createGhost(row: HTMLElement): HTMLElement {
    const box = row.getBoundingClientRect();
    const ghost = row.cloneNode(true) as HTMLElement;
    const from = row.querySelectorAll<HTMLInputElement>('input, textarea, select');
    ghost.querySelectorAll<HTMLInputElement>('input, textarea, select').forEach((el, i) => {
        el.removeAttribute('name');
        if (el.type !== 'file') el.value = from[i]!.value;
        el.checked = from[i]!.checked;
    });
    [ghost, ...ghost.querySelectorAll('[id]')].forEach((el) => el.removeAttribute('id'));
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.setAttribute('data-kore-ghost', '');
    ghost.dir = getComputedStyle(row).direction;
    Object.assign(ghost.style, {
        position: 'fixed', top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px`,
        margin: '0', zIndex: '9999', pointerEvents: 'none', boxShadow: 'var(--kore-shadow-lg)', rotate: '1deg',
    });
    document.body.append(ghost);
    return ghost;
}

export function useSortable(settings: SortSettings) {
    const hole = shallowRef<{ index: number; height: number } | null>(null);
    const dragged = shallowRef<string | null>(null);
    const self: Controller = { ...settings, hole, dragged };

    interface Session {
        pointer: number;
        from: Entry;
        row: HTMLElement;
        startX: number;
        startY: number;
        x: number;
        y: number;
        isTouch: boolean;
        hold: ReturnType<typeof setTimeout> | undefined;
        /** Solo cuando ya se está arrastrando. */
        ghost: HTMLElement | null;
        box: { left: number; top: number; height: number };
        target: Controller;
        frame: number;
    }
    let session: Session | null = null;
    let suppressClick = false;

    /** Las listas del grupo, en el orden de la página. */
    function siblings(): Controller[] {
        const group = settings.group();
        if (!group) return [self];
        return Array.from(document.querySelectorAll('[data-kore-sort-list]'), (el) => controllers.get(el))
            .filter((c): c is Controller => c !== undefined && (c === self || c.group() === group));
    }
    const admits = (c: Controller, item: unknown): boolean => c === self || (c.enabled() && c.accepts(item));

    const areaOf = (c: Controller): DOMRect => {
        const list = c.list.value!;
        return (list.closest('[data-kore-sort-zone]') ?? list).getBoundingClientRect();
    };

    /** La lista que está debajo; si se anidan, la de dentro. Fuera de todas, la última en la que estuvo. */
    function targetAt(current: Session): Controller {
        const under = siblings().filter((c) => {
            const box = areaOf(c);
            // Una lista que está dentro de lo que se arrastra no puede recibirlo.
            return !current.row.contains(c.list.value) && current.x >= box.left && current.x <= box.right && current.y >= box.top && current.y <= box.bottom;
        });
        return under.at(-1) ?? current.target;
    }

    /** Entre qué elementos cae. Con `offsetTop`, que no cuenta la animación en curso. */
    function indexAt(c: Controller, top: number): number {
        const list = c.list.value!;
        const start = list.getBoundingClientRect().top + list.clientTop - list.scrollTop;
        const placeholder = list.querySelector<HTMLElement>(':scope > [data-kore-hole]');
        const others = rowsOf(list).filter((row) => row.style.display !== 'none');
        const after = placeholder && others.find((row) => row.offsetTop > placeholder.offsetTop);
        const shift = after ? after.offsetTop - placeholder.offsetTop : 0;
        return others.filter((row) => {
            const own = placeholder && row.offsetTop > placeholder.offsetTop ? row.offsetTop - shift : row.offsetTop;
            return start + own + row.offsetHeight / 2 < top;
        }).length;
    }

    /** Cambia el hueco de sitio y desliza a los que se apartan. */
    function placeHole(target: Controller, index: number): void {
        if (!session || (target.hole.value?.index === index && session.target === target)) return;
        const lists = new Set([session.target, target].map((c) => c.list.value!));
        const before = new Map([...lists].flatMap(rowsOf).map((row) => [row, row.offsetTop]));
        if (session.target !== target) session.target.hole.value = null;
        session.target = target;
        target.hole.value = { index, height: session.box.height };
        void nextTick(() => {
            for (const [row, top] of before) {
                const moved = top - row.offsetTop;
                if (!moved || row.style.display === 'none') continue;
                const duration = parseFloat(getComputedStyle(row).getPropertyValue('--kore-duration-fast')) || 0;
                row.animate?.([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration, easing: 'ease-out' });
            }
        });
    }

    function update(): void {
        if (!session?.ghost) return;
        const { ghost, box, x, y, startX, startY } = session;
        ghost.style.translate = `${x - startX}px ${y - startY}px`;
        const target = targetAt(session);
        // Encima de una que no lo admite, el hueco vuelve a su sitio de partida.
        if (admits(target, session.from.item)) placeHole(target, indexAt(target, box.top + y - startY));
        else placeHole(self, session.from.index);
    }

    function scrollAtEdge(): void {
        if (!session) return;
        const list = session.target.list.value!;
        for (const axis of ['y', 'x'] as const) {
            const scroller = scrollParent(list, axis);
            const box = scroller === document.documentElement ? null : scroller.getBoundingClientRect();
            const [at, size] = axis === 'y' ? [session.y, window.innerHeight] : [session.x, window.innerWidth];
            // Lo que se ve de la caja: puede salirse de la ventana, y el puntero no.
            const end = Math.min((axis === 'y' ? box?.bottom : box?.right) ?? Infinity, size) - EDGE;
            const start = Math.max((axis === 'y' ? box?.top : box?.left) ?? 0, 0) + EDGE;
            const by = at > end ? at - end : at < start ? at - start : 0;
            if (by) scroller.scrollBy({ [axis === 'y' ? 'top' : 'left']: Math.max(-EDGE, Math.min(by, EDGE)) / 4, behavior: 'instant' });
        }
        update();
        session.frame = requestAnimationFrame(scrollAtEdge);
    }

    function lift(): void {
        if (!session) return;
        clearTimeout(session.hold);
        const { row } = session;
        const { left, top, height } = row.getBoundingClientRect();
        session.box = { left, top, height };
        session.ghost = createGhost(row);
        dragged.value = settings.keyOf(session.from.item);
        hole.value = { index: session.from.index, height };
        getSelection()?.removeAllRanges();
        document.body.style.userSelect = document.body.style.webkitUserSelect = 'none';
        document.documentElement.style.cursor = 'grabbing';
        if (session.isTouch) navigator.vibrate?.(10);
        session.frame = requestAnimationFrame(scrollAtEdge);
    }

    function onMove(event: PointerEvent): void {
        if (event.pointerId !== session?.pointer) return;
        session.x = event.clientX;
        session.y = event.clientY;
        if (session.ghost) return update();
        const moved = Math.hypot(session.x - session.startX, session.y - session.startY);
        if (session.hold !== undefined) return void (moved > 8 && stop(false));
        if (moved > 4) {
            lift();
            update();
        }
    }

    function onUp(event: PointerEvent): void {
        if (event.pointerId === session?.pointer) stop(event.type === 'pointerup');
    }

    /** Escape cancela el arrastre, no cierra el modal que lo contiene. */
    function onKey(event: KeyboardEvent): void {
        if (event.key !== 'Escape' || !session?.ghost) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        stop(false);
    }

    /** Con algo levantado, el dedo no desplaza la página ni abre el menú del enlace. */
    const block = (event: Event): void => {
        if (session?.ghost && event.cancelable) event.preventDefault();
    };
    const onNativeDrag = (event: Event): void => event.preventDefault();

    /** Soltar encima de un enlace no lo abre. */
    function onClick(event: MouseEvent): void {
        if (!suppressClick) return;
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
    }

    function stop(drop: boolean): void {
        if (!session) return;
        const { from, target, ghost, hold, frame } = session;
        const to = target.hole.value?.index;
        clearTimeout(hold);
        cancelAnimationFrame(frame);
        session = null;
        ghost?.remove();
        dragged.value = null;
        target.hole.value = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('scroll', update, true);
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('touchmove', block);
        window.removeEventListener('contextmenu', block, true);
        window.removeEventListener('dragstart', onNativeDrag, true);
        if (!ghost) return;
        document.body.style.userSelect = document.body.style.webkitUserSelect = '';
        document.documentElement.style.cursor = '';
        // El clic llega justo después de soltar, o no llega.
        suppressClick = true;
        window.addEventListener('click', onClick, { capture: true, once: true });
        setTimeout(() => {
            suppressClick = false;
            window.removeEventListener('click', onClick, true);
        });
        if (drop && to !== undefined) void commit(from, target, to);
    }

    async function commit(from: Entry, target: Controller, to: number): Promise<void> {
        if (target === self && to === from.index) return;
        const key = settings.keyOf(from.item);
        target.drop(from, to, target === self);
        if (target !== self) settings.remove(from.item);
        await nextTick();
        const row = target.list.value && rowsOf(target.list.value).find((el) => el.dataset.koreSortKey === key);
        row?.querySelector<HTMLElement>('[data-kore-grip]')?.focus({ preventScroll: true });
        row?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }

    function onPointerdown(event: PointerEvent): void {
        const list = settings.list.value;
        const origin = event.target as HTMLElement;
        if (!list || session || event.button !== 0 || event.ctrlKey || !settings.enabled()) return;
        // Dentro puede haber otra lista ordenable, con lo suyo.
        if (origin.closest('[data-kore-sort-list]') !== list) return;
        const row = rowsOf(list).find((el) => el.contains(origin));
        if (!row) return;
        const grip = origin.closest<HTMLElement>('[data-kore-grip]');
        const hasHandle = row.querySelector(':scope > [data-kore-grip=visible]') !== null;
        if (!grip && (hasHandle || (row.contains(origin.closest(CONTROLS)) && origin.closest(CONTROLS) !== row))) return;
        const index = settings.items().findIndex((item) => settings.keyOf(item) === row.dataset.koreSortKey);
        if (index === -1) return;

        if (grip) {
            event.preventDefault();
            grip.focus();
        }
        const isTouch = event.pointerType === 'touch';
        session = {
            row, isTouch,
            pointer: event.pointerId,
            from: { item: settings.items()[index], index, list: settings.id() },
            startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
            hold: isTouch && !grip ? setTimeout(lift, HOLD) : undefined,
            ghost: null, box: { left: 0, top: 0, height: 0 }, target: self, frame: 0,
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        window.addEventListener('scroll', update, true);
        window.addEventListener('keydown', onKey, true);
        window.addEventListener('touchmove', block, { passive: false });
        window.addEventListener('contextmenu', block, true);
        window.addEventListener('dragstart', onNativeDrag, true);
    }

    /** Desde el asa: arriba y abajo en la lista, a los lados entre listas. */
    function onKeydown(event: KeyboardEvent, index: number): void {
        const item = settings.items()[index];
        if (session || !settings.enabled() || event.ctrlKey || event.metaKey || event.altKey) return;
        const last = settings.items().length - 1;
        const from: Entry = { item, index, list: settings.id() };
        const to = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: last }[event.key];
        if (to !== undefined) {
            event.preventDefault();
            if (to >= 0 && to <= last) void commit(from, self, to);
            return;
        }
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        const lists = siblings().filter((c) => admits(c, item));
        if (lists.length < 2) return;
        event.preventDefault();
        const isForward = (event.key === 'ArrowRight') !== (getComputedStyle(settings.list.value!).direction === 'rtl');
        const target = lists[lists.indexOf(self) + (isForward ? 1 : -1)];
        if (target) void commit(from, target, Math.min(index, target.items().length));
    }

    onMounted(() => settings.list.value && controllers.set(settings.list.value, self));
    // Si llega otra lista a mitad, lo que se estaba moviendo puede no existir ya.
    watch([() => settings.items().map(settings.keyOf).join('\n'), settings.enabled], () => stop(false), { flush: 'sync' });
    onDeactivated(() => stop(false));
    onBeforeUnmount(() => stop(false));

    return { hole, dragged, onPointerdown, onKeydown };
}
