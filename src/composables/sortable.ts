/**
 * Arrastrar elementos dentro de una lista y entre las listas del mismo grupo, con
 * ratón, dedo o teclado. Lo que sigue al puntero es una copia; en la lista queda un
 * hueco, y los datos cambian al soltar.
 *
 * El hueco se pone a mano en la página y no en la plantilla: así moverlo no vuelve a
 * pintar todos los elementos.
 */
import { nextTick, onBeforeUnmount, onDeactivated, onMounted, shallowRef, watch, type Ref } from 'vue';
import { controlInside } from '../utils/controls';

/** A esta distancia del borde, arrastrar desplaza lo que haya que desplazar. */
const EDGE = 48;
/** En táctil sin asa hay que mantener pulsado: deslizar desplaza la página. */
const HOLD = 250;

export type KoreListId = string | number | undefined;

export interface SortSettings {
    list: Readonly<Ref<HTMLElement | null>>;
    items: () => readonly unknown[];
    keyOf: (item: unknown) => string;
    id: () => KoreListId;
    group: () => string | undefined;
    enabled: () => boolean;
    accepts: (item: unknown) => boolean;
    /** Lo pone en la posición `to`. `own`: la que tenía, si ya era de esta lista. */
    insert: (item: unknown, to: number, own?: number) => void;
    remove: (item: unknown) => void;
    /** Ya está en su sitio, y fuera de la lista de la que venía. */
    moved: (move: { item: unknown; from: number; to: number; fromList: KoreListId; toList: KoreListId }) => void;
}

interface Controller extends SortSettings {
    /** Tiene encima lo que se arrastra. */
    isReceiving: Ref<boolean>;
}

/** De cada lista montada, por su elemento: así se encuentran las demás del grupo. */
const controllers = new WeakMap<Element, Controller>();

const rowsOf = (list: HTMLElement): HTMLElement[] => Array.from(list.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el.dataset.koreSortKey !== undefined);
const isAlive = (c: Controller): boolean => c.list.value?.isConnected === true;

/** Cuánto se ve respecto a lo que mide: distinto de uno dentro de un `transform: scale()`. */
function scaleOf(element: HTMLElement): number {
    const scale = element.offsetWidth ? element.getBoundingClientRect().width / element.offsetWidth : 1;
    // `offsetWidth` no lleva decimales.
    return Math.abs(scale - 1) < 0.02 ? 1 : scale;
}

/** Las variables de tiempo llegan como `120ms`, o como `.12s` si se ha comprimido el CSS. */
function durationOf(element: Element, name: string): number {
    const value = getComputedStyle(element).getPropertyValue(name).trim();
    return (parseFloat(value) || 0) * (/\ds$/.test(value) ? 1000 : 1);
}

/** Lo que un elemento hereda, y la copia pierde al colgar de `body`. */
const INHERITED = [
    'direction', 'color', 'fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'fontVariantNumeric', 'letterSpacing', 'lineHeight',
    'listStylePosition', 'listStyleType', 'textAlign', 'textTransform', 'whiteSpace', 'wordSpacing',
] as const;

/** La copia que sigue al puntero. Sin nombres ni ids: un radio copiado desmarcaría al original. */
function createGhost(row: HTMLElement): HTMLElement {
    const box = row.getBoundingClientRect();
    const scale = scaleOf(row);
    const ghost = row.cloneNode(true) as HTMLElement;
    const from = row.querySelectorAll<HTMLInputElement>('input, textarea, select');
    ghost.querySelectorAll<HTMLInputElement>('input, textarea, select').forEach((el, i) => {
        el.removeAttribute('name');
        if (el.type !== 'file') el.value = from[i]!.value;
        el.checked = from[i]!.checked;
    });
    // Lo pintado en un canvas no se copia, y un vídeo sonaría dos veces.
    const canvases = row.querySelectorAll('canvas');
    ghost.querySelectorAll('canvas').forEach((el, i) => {
        if (el.width && el.height) el.getContext('2d')?.drawImage(canvases[i]!, 0, 0);
    });
    ghost.querySelectorAll<HTMLMediaElement>('video, audio').forEach((el) => {
        el.removeAttribute('autoplay');
        el.muted = true;
    });
    [ghost, ...ghost.querySelectorAll('[id]')].forEach((el) => el.removeAttribute('id'));
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.setAttribute('data-kore-ghost', '');
    const own = getComputedStyle(row);
    for (const name of INHERITED) ghost.style[name] = own[name];
    // En píxeles lo heredarían los textos más pequeños de dentro, y la fila crecería al levantarla.
    if (own.lineHeight !== 'normal') ghost.style.lineHeight = String(parseFloat(own.lineHeight) / parseFloat(own.fontSize));
    Object.assign(ghost.style, {
        position: 'fixed', top: `${box.top}px`, left: `${box.left}px`, width: `${box.width / scale}px`, height: `${box.height / scale}px`,
        margin: '0', zIndex: '9999', pointerEvents: 'none', boxShadow: 'var(--kore-shadow-lg)', rotate: '1deg',
        ...(scale !== 1 && { scale: String(scale), transformOrigin: '0 0' }),
    });
    document.body.append(ghost);
    return ghost;
}

function createHole(row: HTMLElement): HTMLElement {
    const hole = document.createElement(row.tagName);
    hole.className = 'box-border shrink-0 rounded-kore-md border border-dashed border-kore-primary/50 bg-kore-primary/5';
    hole.setAttribute('data-kore-hole', '');
    hole.setAttribute('aria-hidden', 'true');
    hole.style.height = `${row.offsetHeight}px`;
    return hole;
}

/** Si los elementos van uno al lado de otro: en fila, o en una rejilla de varias columnas. */
function isInline(list: HTMLElement, boxes: readonly HTMLElement[]): boolean {
    const { display, flexDirection } = getComputedStyle(list);
    if (display.endsWith('flex')) return flexDirection.startsWith('row');
    return boxes.some((box, i) => i > 0 && box.offsetTop < boxes[i - 1]!.offsetTop + boxes[i - 1]!.offsetHeight - 1);
}

const isRtl = (element: Element): boolean => getComputedStyle(element).direction === 'rtl';

export function useSortable(settings: SortSettings) {
    const isReceiving = shallowRef(false);
    const self: Controller = { ...settings, isReceiving };

    interface Session {
        pointer: number;
        item: unknown;
        /** De dónde sale. */
        from: number;
        row: HTMLElement;
        startX: number;
        startY: number;
        x: number;
        y: number;
        isTouch: boolean;
        hold: ReturnType<typeof setTimeout> | undefined;
        /** Solo cuando ya se está arrastrando. */
        ghost: HTMLElement | null;
        hole: HTMLElement | null;
        box: { left: number; top: number; width: number; height: number };
        /** Lo que mide sin contar un `scale()`. */
        width: number;
        target: Controller;
        /** Dónde está el hueco, sin contar al que se arrastra. */
        index: number;
        /** El último al que se le quitó el sitio en una rejilla. */
        over: HTMLElement | null;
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
        return under.at(-1) ?? (isAlive(current.target) ? current.target : self);
    }

    /** Entre qué elementos cae la copia. Con `offsetTop`, que no cuenta la animación en curso. */
    function indexAt(c: Controller, current: Session): number {
        const list = c.list.value!;
        const hole = current.hole?.parentElement === list ? current.hole : null;
        const others = rowsOf(list).filter((row) => row !== current.row);
        const box = list.getBoundingClientRect();
        const scale = scaleOf(list);
        const top = (current.box.top + current.y - current.startY - box.top) / scale - list.clientTop + list.scrollTop;

        const boxes = hole ? [...others.slice(0, current.index), hole, ...others.slice(current.index)] : others;
        if (isInline(list, boxes)) {
            const left = (current.box.left + current.x - current.startX - box.left) / scale - list.clientLeft + list.scrollLeft;
            return inlineIndexAt(others, hole, left + current.box.width / scale / 2, top + current.box.height / scale / 2, isRtl(list));
        }
        const after = hole && others.find((row) => row.offsetTop > hole.offsetTop);
        const shift = after ? after.offsetTop - hole.offsetTop : 0;
        return others.filter((row) => (hole && row.offsetTop > hole.offsetTop ? row.offsetTop - shift : row.offsetTop) + row.offsetHeight / 2 < top).length;
    }

    function inlineIndexAt(others: readonly HTMLElement[], hole: HTMLElement | null, x: number, y: number, rtl: boolean): number {
        const isOver = (el: HTMLElement): boolean => x >= el.offsetLeft && x <= el.offsetLeft + el.offsetWidth && y >= el.offsetTop && y <= el.offsetTop + el.offsetHeight;
        const isPast = (el: HTMLElement): boolean => (x > el.offsetLeft + el.offsetWidth / 2) !== rtl;
        const { index, over } = session!;
        const at = others.findIndex(isOver);
        const row = others[at] ?? null;
        session!.over = row && row === over ? over : null;
        if (hole) {
            if (isOver(hole)) return index;
            if (row) {
                const next = at >= index ? at + 1 : at;
                if (Math.abs(row.offsetTop - hole.offsetTop) < Math.min(row.offsetHeight, hole.offsetHeight) / 2) return isPast(row) === at >= index ? next : index;
                // En otra línea se queda con el sitio del que tiene debajo, una vez: si miden distinto, no paran de cambiarse.
                if (session!.over) return index;
                session!.over = row;
                return next;
            }
        }
        return others.filter((el) => el.offsetTop + el.offsetHeight <= y || (el.offsetTop <= y && isPast(el))).length;
    }

    /** En una fila el ancho lo da el contenido, y el hueco no tiene. */
    function fitHole(list: HTMLElement): void {
        if (session?.hole) session.hole.style.width = isInline(list, []) ? `${session.width}px` : '';
    }

    /** Cambia el hueco de sitio y desliza a los que se apartan. */
    function placeHole(target: Controller, index: number): void {
        if (!session?.hole || (session.index === index && session.target === target)) return;
        const { hole, row: dragged } = session;
        const list = target.list.value!;
        const rows = [...new Set([session.target.list.value, list])].flatMap((el) => (el ? rowsOf(el) : [])).filter((row) => row !== dragged);
        const before = rows.map((row) => [row.offsetLeft, row.offsetTop] as const);

        session.target.isReceiving.value = false;
        target.isReceiving.value = true;
        session.target = target;
        session.index = index;
        const others = rowsOf(list).filter((row) => row !== dragged);
        const next = others[index];
        if (next) next.before(hole);
        else if (others.length > 0) others.at(-1)!.after(hole);
        else list.prepend(hole);
        fitHole(list);

        const duration = durationOf(list, '--kore-duration-fast');
        if (!duration) return;
        rows.forEach((row, i) => {
            const [x, y] = [before[i]![0] - row.offsetLeft, before[i]![1] - row.offsetTop];
            if (x || y) row.animate?.([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration, easing: 'ease-out' });
        });
    }

    function update(): void {
        if (!session?.ghost) return;
        const { ghost, x, y, startX, startY } = session;
        ghost.style.translate = `${x - startX}px ${y - startY}px`;
        const target = targetAt(session);
        // Encima de una que no lo admite, el hueco vuelve a su sitio de partida.
        if (admits(target, session.item)) placeHole(target, indexAt(target, session));
        else placeHole(self, session.from);
    }

    /** Desplaza lo más cercano que aún pueda avanzar: la lista y, al llegar a su tope, lo que la contiene. */
    function scrollAtEdge(): void {
        if (!session) return;
        for (const axis of ['y', 'x'] as const) {
            const [at, size, name] = axis === 'y' ? [session.y, window.innerHeight, 'scrollTop' as const] : [session.x, window.innerWidth, 'scrollLeft' as const];
            for (let node = (isAlive(session.target) ? session.target : self).list.value; node; node = node.parentElement) {
                const isPage = node === document.documentElement;
                const style = getComputedStyle(node);
                if (isPage || /auto|scroll/.test(axis === 'y' ? style.overflowY : style.overflowX)) {
                    const box = isPage ? null : node.getBoundingClientRect();
                    // Lo que se ve de la caja: puede salirse de la ventana, y el puntero no.
                    const end = Math.min((axis === 'y' ? box?.bottom : box?.right) ?? Infinity, size) - EDGE;
                    const start = Math.max((axis === 'y' ? box?.top : box?.left) ?? 0, 0) + EDGE;
                    const by = at > end ? at - end : at < start ? at - start : 0;
                    const was = node[name];
                    if (by) node.scrollBy({ [axis === 'y' ? 'top' : 'left']: Math.sign(by) * Math.max(1, Math.min(Math.abs(by), EDGE) / 4), behavior: 'instant' });
                    if (node[name] !== was) break;
                }
                // Lo de detrás de un modal no se mueve.
                if (style.position === 'fixed') break;
            }
        }
        session.frame = requestAnimationFrame(scrollAtEdge);
    }

    function lift(): void {
        if (!session) return;
        clearTimeout(session.hold);
        const { row } = session;
        session.box = row.getBoundingClientRect();
        session.ghost = createGhost(row);
        session.hole = createHole(row);
        session.width = row.offsetWidth;
        isReceiving.value = true;
        fitHole(settings.list.value!);
        row.before(session.hole);
        // Sigue en la página: es quien recibe los eventos del dedo.
        row.style.display = 'none';
        // Con la captura, un iframe que haya en medio no se queda los movimientos.
        settings.list.value?.setPointerCapture?.(session.pointer);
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
        const { item, from, target, index, ghost, hole, row, hold, frame } = session;
        clearTimeout(hold);
        cancelAnimationFrame(frame);
        session = null;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('scroll', update, true);
        window.removeEventListener('keydown', onKey, true);
        window.removeEventListener('touchmove', block);
        window.removeEventListener('contextmenu', block, true);
        window.removeEventListener('dragstart', onNativeDrag, true);
        if (!ghost) return;
        ghost.remove();
        hole?.remove();
        target.isReceiving.value = false;
        row.style.display = '';
        document.body.style.userSelect = document.body.style.webkitUserSelect = '';
        document.documentElement.style.cursor = '';
        // El clic llega justo después de soltar, o no llega.
        suppressClick = true;
        window.addEventListener('click', onClick, { capture: true, once: true });
        setTimeout(() => {
            suppressClick = false;
            window.removeEventListener('click', onClick, true);
        });
        if (drop) void commit(settings.keyOf(item), from, target, index);
    }

    async function commit(key: string, from: number, target: Controller, to: number): Promise<void> {
        // El de ahora: los datos pueden haber llegado nuevos mientras se arrastraba.
        const item = settings.items()[from];
        if (item === undefined || settings.keyOf(item) !== key || !isAlive(target) || (target === self && to === from)) return;
        const move = { item, from, to, fromList: settings.id(), toList: target.id() };
        if (target === self) {
            target.insert(item, to, from);
            target.moved(move);
        } else {
            target.insert(item, to);
            await nextTick();
            // Quien recibe puede no quererlo: entonces no se quita de aquí.
            if (!target.items().some((other) => target.keyOf(other) === key)) return;
            settings.remove(item);
            target.moved(move);
        }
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
        if (!grip && (hasHandle || controlInside(origin, row))) return;
        const index = settings.items().findIndex((item) => settings.keyOf(item) === row.dataset.koreSortKey);
        if (index === -1) return;

        if (grip) {
            event.preventDefault();
            grip.focus();
        }
        const isTouch = event.pointerType === 'touch';
        session = {
            row, isTouch, index,
            pointer: event.pointerId,
            item: settings.items()[index], from: index,
            startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
            hold: isTouch && !grip ? setTimeout(lift, HOLD) : undefined,
            ghost: null, hole: null, box: { left: 0, top: 0, width: 0, height: 0 }, width: 0, target: self, over: null, frame: 0,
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

    /**
     * Desde el asa. En una columna, arriba y abajo mueven y a los lados se cambia de lista.
     * En fila, al revés; y en una rejilla, arriba y abajo saltan una línea.
     */
    function onKeydown(event: KeyboardEvent, index: number): void {
        const list = settings.list.value;
        const { key } = event;
        if (!list || session || !settings.enabled() || event.ctrlKey || event.metaKey || event.altKey) return;
        if (!/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(key)) return;
        const last = settings.items().length - 1;
        // La fila puede haberse ido y seguir pintada hasta el siguiente cuadro.
        if (index > last) return;
        const rows = rowsOf(list);
        const inline = isInline(list, rows);
        const isSide = key === 'ArrowLeft' || key === 'ArrowRight';
        const way = key === 'ArrowDown' || (key === 'ArrowRight') !== (isSide && isRtl(list)) ? 1 : -1;
        const perLine = inline ? rows.filter((row) => row.offsetTop < rows[0]!.offsetTop + rows[0]!.offsetHeight).length : 1;

        let to: number | null;
        if (key === 'Home') to = 0;
        else if (key === 'End') to = last;
        else if (isSide === inline) to = index + way;
        else if (inline && perLine <= last) to = index + way * perLine;
        else to = null;
        // Más allá del extremo de la fila está la lista de al lado.
        if (to !== null && inline && isSide && (to < 0 || to > last)) to = null;

        if (to !== null) {
            event.preventDefault();
            if (to >= 0 && to <= last) void commit(settings.keyOf(settings.items()[index]), index, self, to);
            return;
        }
        const lists = siblings().filter((c) => admits(c, settings.items()[index]));
        if (lists.length < 2) return;
        event.preventDefault();
        const target = lists[lists.indexOf(self) + way];
        if (target) void commit(settings.keyOf(settings.items()[index]), index, target, Math.min(index, target.items().length));
    }

    onMounted(() => settings.list.value && controllers.set(settings.list.value, self));
    // Si llega otra lista a mitad, lo que se estaba moviendo puede no existir ya.
    watch([() => settings.items().map(settings.keyOf).join('\n'), settings.enabled], () => stop(false), { flush: 'sync' });
    onDeactivated(() => stop(false));
    onBeforeUnmount(() => stop(false));

    return { isReceiving, onPointerdown, onKeydown };
}
