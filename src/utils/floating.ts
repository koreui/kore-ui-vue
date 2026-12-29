/**
 * Colocación de paneles flotantes. Portado de kore-ui/resources/js/utils/floating.js.
 */
import { autoUpdate, computePosition, flip, limitShift, offset, shift, size, type Placement } from '@floating-ui/dom';

/** Dónde sale un panel respecto a su disparador. Si no cabe, pasa al lado contrario. */
export type KorePlacement = Placement;

export interface FloatingOptions {
    placement?: Placement;
    offset?: number;
    /** El panel mide lo mismo que su disparador. */
    sameWidth?: boolean;
    fixedWidth?: number;
    /** El panel mide como poco lo que su disparador. */
    minWidth?: boolean;
    /** Si no cabe ni debajo ni encima, tapa el disparador antes que salirse de la pantalla. */
    overlap?: boolean;
    /** Se encoge hasta el hueco que haya y se desplaza por dentro, sin bajar de estos píxeles. */
    fitHeight?: number;
    /** El ancla ha dejado de pintarse (una pestaña que cambia, un acordeón que se cierra). */
    onClose?: () => void;
}

/** Baja el panel hasta lo enfocado, si le falta sitio. Solo él: la página no se mueve. */
function revealFocus(panel: HTMLElement): void {
    const active = document.activeElement;
    if (!active || active === panel || !panel.contains(active)) return;
    const over = active.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom + 8;
    if (over > 0) panel.scrollTop += over;
}

export interface FloatingHandle {
    update(): void;
    stop(): void;
}

export function startFloating(reference: HTMLElement, floating: HTMLElement, opts: FloatingOptions = {}): FloatingHandle {
    // El panel vive teleportado a <body>, fuera de cualquier contenedor con
    // `data-kore-motion`: hereda aquí si se mueve o no de donde está su disparador.
    const contexto = reference.closest<HTMLElement>('[data-kore-motion]');
    if (contexto) floating.dataset.koreMotion = contexto.dataset.koreMotion;
    else delete floating.dataset.koreMotion;

    // La primera vez, la entrada ya ha empezado con la duración de siempre.
    if (floating.dataset.koreMotion === 'off') {
        floating.getAnimations?.().forEach((animacion) => animacion.finish());
    }

    floating.style.position = 'fixed';
    // Invisible hasta tener coordenadas, para que no parpadee en la esquina.
    floating.style.visibility = 'hidden';
    if (opts.fixedWidth) floating.style.width = `${opts.fixedWidth}px`;

    let positioned = false;
    let closed = false;

    const update = (): void => {
        const anclaPerdida = !reference.isConnected || reference.getClientRects().length === 0;

        // Solo tras haberse colocado una vez: antes no hay nada que cerrar.
        if (positioned && !closed && anclaPerdida) {
            closed = true;
            floating.style.visibility = 'hidden';
            opts.onClose?.();
            return;
        }

        if (opts.minWidth) floating.style.minWidth = `${reference.getBoundingClientRect().width}px`;
        if (opts.sameWidth) floating.style.width = `${reference.getBoundingClientRect().width}px`;

        void computePosition(reference, floating, {
            placement: opts.placement ?? 'bottom-start',
            middleware: [offset(opts.offset ?? 4), flip(), ...(opts.fitHeight ? [size({ padding: 8, apply: ({ availableHeight }) => void (floating.style.maxHeight = `${Math.max(opts.fitHeight!, Math.floor(availableHeight))}px`) })] : []), shift({ padding: 8, crossAxis: opts.overlap ?? false, limiter: opts.overlap ? limitShift() : undefined })],
            strategy: 'fixed',
        }).then(({ x, y }) => {
            if (closed) return;
            Object.assign(floating.style, { left: `${x}px`, top: `${y}px`, bottom: 'auto', right: 'auto' });
            if (!positioned) {
                floating.style.visibility = '';
                positioned = true;
                revealFocus(floating);
            }
        });
    };

    const cleanup = autoUpdate(reference, floating, update);

    return {
        update,
        stop() {
            closed = true;
            cleanup();
        },
    };
}
