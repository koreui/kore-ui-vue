/**
 * Mantiene el tabulador dentro de un panel, lleva el foco al abrir y lo devuelve
 * al cerrar. Portado de kore-ui/resources/js/utils/focus-trap.js.
 *
 * El foco es del documento, no de la aplicación Vue, y por eso la pila de
 * paneles vive en el módulo: con SSR no se toca. Solo manda el de arriba.
 */
import { focusedOrPressed } from './pointer-mode';

const FOCUSABLE = [
    'a[href]',
    'button',
    'input:not([type="hidden"])',
    'select',
    'textarea',
    'summary',
    '[contenteditable]:not([contenteditable="false"])',
    '[tabindex]',
].join(',');

export interface FocusTrap {
    /**
     * `initial`: qué enfocar al abrir; sin él, lo primero enfocable. Como función
     * se consulta al enfocar, cuando el panel ya se ve.
     */
    activate(initial?: HTMLElement | null | (() => HTMLElement | null | undefined)): void;
    /** `returnTo`: a quién dárselo en vez de a quien lo tenía; `false`, a nadie. */
    deactivate(returnTo?: HTMLElement | null | false): void;
}

interface Activa {
    root: HTMLElement;
    previous: Element | null;
}

const activas: Activa[] = [];

export function focusableWithin(root: HTMLElement): HTMLElement[] {
    const found = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
        // `:disabled` cubre también lo que está dentro de un <fieldset disabled>, y
        // `tabIndex` las pestañas o celdas que se recorren con flechas.
        if (el.tabIndex < 0 || el.matches(':disabled') || el.closest('[inert]')) return false;
        const { position, visibility } = getComputedStyle(el);
        // offsetParent descarta lo oculto; los `fixed` no lo tienen aunque se vean.
        return visibility !== 'hidden' && (el.offsetParent !== null || position === 'fixed');
    });
    return found.filter((el) => !isRadio(el) || el === stopOf(found.filter((other) => isRadio(other) && other.name === el.name && other.form === el.form) as HTMLInputElement[]));
}

const isRadio = (el: HTMLElement): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === 'radio' && el.name !== '';

/** Para el tabulador, los radios de un mismo nombre son una sola parada: el marcado o, sin ninguno, por el que se haya entrado. */
const stopOf = (group: HTMLInputElement[]): HTMLInputElement | undefined =>
    group.find((radio) => radio === document.activeElement) ?? group.find((radio) => radio.checked) ?? group[0];

/**
 * Safari se salta con el tabulador los botones y los enlaces, y desde el último campo de un panel el
 * foco sale a la página. Ahí el paso se da a mano; en los demás navegadores ya lo da el suyo.
 */
export function stepTab(event: KeyboardEvent, next: HTMLElement | undefined): void {
    if (!next || event.defaultPrevented || !navigator.vendor.startsWith('Apple')) return;
    // Dentro de una fecha o una hora del navegador, el tabulador va del día al mes.
    if (document.activeElement?.matches('input[type="date"], input[type="time"], input[type="datetime-local"], input[type="month"], input[type="week"], iframe')) return;
    event.preventDefault();
    next.focus();
    if (next instanceof HTMLInputElement && isEditable(next)) next.select();
}

export function createFocusTrap(root: HTMLElement): FocusTrap {
    let yo: Activa | null = null;

    const manda = (): boolean => yo !== null && activas[activas.length - 1] === yo;

    const onKeydown = (e: KeyboardEvent): void => {
        // Un panel que ya no está en el documento no puede secuestrar el tabulador.
        if (e.key !== 'Tab' || !manda() || !document.contains(root)) return;

        const activo = document.activeElement;
        const dentro = root.contains(activo);

        // Una capa suelta encima (la lista de un select, un aviso) gestiona su
        // foco. El panel de otro trap no cuenta: ese está debajo.
        if (!dentro && activo?.closest('dialog[open]')) return;
        const capa = dentro ? null : activo?.closest('[data-kore-layer]');
        if (capa && !activas.some((t) => capa.contains(t.root))) return;

        const items = focusableWithin(root);
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) {
            e.preventDefault();
            return;
        }

        if (!dentro) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && (activo === first || activo === root)) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && activo === last) {
            e.preventDefault();
            first.focus();
        }
    };

    /** Después de que lo haya visto lo de dentro: un editor o una lista abierta pueden quedarse la tecla. */
    const onStep = (e: KeyboardEvent): void => {
        if (e.key !== 'Tab' || !manda() || !root.contains(document.activeElement)) return;
        const items = focusableWithin(root);
        const at = items.indexOf(document.activeElement as HTMLElement);
        if (at >= 0 || !e.shiftKey) stepTab(e, items[at + (e.shiftKey ? -1 : 1)]);
    };

    return {
        activate(initial) {
            if (yo) return;

            const mia: Activa = { root, previous: focusedOrPressed() };
            yo = mia;
            activas.push(mia);
            document.addEventListener('keydown', onKeydown, true);
            document.addEventListener('keydown', onStep);

            // Un frame: el panel puede estar en plena entrada. Y si no basta, alguno
            // más: al volver a mostrar algo con `transition-behavior: allow-discrete`
            // el primer frame sigue en `display: none` y el foco se pierde.
            let intentos = 5;
            const enfocar = (): void => {
                if (yo !== mia || !manda()) return;
                // El consumidor ya ha puesto el foco donde quería.
                if (root.contains(document.activeElement)) return;
                const elegido = typeof initial === 'function' ? initial() : initial;
                // Sin desplazar: un panel lateral empieza fuera de la pantalla y
                // el navegador correría el contenedor para enseñar lo enfocado.
                (elegido ?? focusableWithin(root)[0] ?? root).focus({ preventScroll: true });
                if (--intentos > 0) requestAnimationFrame(enfocar);
            };
            requestAnimationFrame(enfocar);
        },

        deactivate(returnTo) {
            if (!yo) return;

            document.removeEventListener('keydown', onKeydown, true);
            document.removeEventListener('keydown', onStep);
            const previous = returnTo === false ? null : (returnTo ?? yo.previous);
            const i = activas.indexOf(yo);
            activas.splice(i, 1);
            yo = null;

            if (i < activas.length) {
                // Se cierra con otro encima. Si aquel se abrió desde este panel, su
                // punto de retorno va a desaparecer: hereda el nuestro.
                const hijo = activas.slice(i).find((t) => root.contains(t.previous));
                if (hijo) hijo.previous = previous;
                return;
            }

            if (returnTo === false) return;

            // Sin desplazar: la posición de la página la restaura el scroll lock.
            if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
            // El disparador ya no está (la fila que se acaba de borrar) o no se ve
            // (la opción de un menú): al menos, que el foco quede en el de debajo.
            if (document.activeElement !== previous) activas[activas.length - 1]?.root.focus({ preventScroll: true });
        },
    };
}

/** Donde se escribe: ahí las letras, el espacio y las flechas son suyas. */
export const isEditable = (el: Element | null): boolean =>
    el?.matches('input:not([type="button"], [type="checkbox"], [type="radio"], [type="submit"], [type="reset"], [type="file"], [type="image"]), textarea, select, [contenteditable]:not([contenteditable="false"])') ?? false;

/**
 * Un panel suelto se cierra con el tabulador y el foco vuelve a su disparador, desde
 * donde sigue el navegador. Si el disparador es lo último de un modal, saldría de él:
 * se le repite la tecla para que la atienda quien mantiene el foco dentro.
 */
export function continueTab(event: KeyboardEvent, trigger: HTMLElement | null): void {
    if (document.activeElement !== trigger) return;
    const again = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: event.shiftKey, bubbles: true, cancelable: true });
    trigger?.dispatchEvent(again);
    if (again.defaultPrevented) event.preventDefault();
}
