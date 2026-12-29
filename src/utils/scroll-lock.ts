/**
 * Bloqueo del scroll del body, compartido por todo lo que se abre por encima de
 * la página. Portado de kore-ui/resources/js/utils/scroll-lock.js.
 *
 * Es un recurso GLOBAL del documento (no de la aplicación Vue), por eso vive en
 * el módulo: solo se toca desde el navegador, así que con SSR no se comparte
 * nada entre visitantes. Lleva un conteo de dueños y el body se libera cuando
 * se va el último.
 *
 * En iOS, `position: fixed` + `top: -scrollY` es lo único que funciona; el precio es
 * restaurar el scroll a mano al soltar. En lo demás basta `overflow: hidden`, que no
 * mueve nada: con el body fijo, Firefox se lleva también las cabeceras `sticky`.
 */
import { currentPath } from '../composables/navigation';

const owners = new Set<string | symbol>();
let savedScrollY = 0;
/** La página bloqueada: a otra no hay que devolverle este scroll. */
let savedPath = '';
let historyTimer: ReturnType<typeof setTimeout> | undefined;
/** El `scrollbar-gutter` previo de <html>, o `null` si el lock no lo ha tocado. */
let savedGutter: string | null = null;
/** Sin iOS: a quién se le quitó el desbordamiento, y cuál tenía. */
let clipped: { el: HTMLElement; overflow: string } | null = null;

/** Un iPad se presenta como un Mac, pero con pantalla táctil. */
const isIos = (): boolean => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function lockScroll(owner: string | symbol): void {
    if (owners.has(owner)) return;

    const isFirst = owners.size === 0;
    owners.add(owner);
    if (!isFirst) return;

    savedScrollY = window.scrollY;
    savedPath = currentPath();
    reserveScrollbar();

    if (!isIos()) {
        // El del body pasa a la ventana solo si el de <html> es `visible`; si no, cuenta el de <html>.
        const root = document.documentElement;
        const el = ['visible', ''].includes(getComputedStyle(root).overflowY) ? document.body : root;
        clipped = { el, overflow: el.style.overflow };
        el.style.overflow = 'hidden';
        return;
    }

    window.addEventListener('scroll', keepHistoryScroll, true);
    const { style } = document.body;
    style.position = 'fixed';
    style.top = `-${savedScrollY}px`;
    style.left = '0';
    style.right = '0';
}

export function unlockScroll(owner: string | symbol): void {
    if (!owners.delete(owner) || owners.size > 0) return;
    release(true);
}

/**
 * Suelta el lock sin restaurar el scroll: tras una visita de Inertia la posición
 * guardada pertenece a la página anterior.
 */
export function releaseScrollLock(): void {
    owners.clear();
    release(false);
}

export function isScrollLocked(): boolean {
    return owners.size > 0;
}

/**
 * Con el body fijo la barra de scroll desaparece y la página gana su ancho: todo
 * se corre al abrir y vuelve al cerrar. Solo se reserva si la barra ocupa sitio
 * AHORA; con barras superpuestas reservarla provocaría el salto.
 */
function reserveScrollbar(): void {
    const root = document.documentElement;
    if (window.innerWidth - root.clientWidth <= 0) return;

    savedGutter = root.style.scrollbarGutter ?? '';
    root.style.scrollbarGutter = 'stable';
}

/**
 * Con el body fijo `scrollY` es 0, e Inertia lo guarda en el historial 100 ms
 * después de cada scroll: volver atrás dejaría la página arriba del todo. Se
 * corrige lo que acaba de guardar.
 */
function keepHistoryScroll(): void {
    clearTimeout(historyTimer);
    historyTimer = setTimeout(() => {
        const { state } = window.history;
        // Sin `page` no es una entrada de Inertia. La posición puede faltar: si se
        // abre antes de esos 100 ms, aún no había guardado ninguna.
        if (!state?.page || savedPath !== currentPath() || (state.documentScrollPosition?.top ?? 0) === savedScrollY) return;
        window.history.replaceState({ ...state, documentScrollPosition: { top: savedScrollY, left: 0 } }, '');
    }, 150);
}

function release(restoreScroll: boolean): void {
    window.removeEventListener('scroll', keepHistoryScroll, true);
    clearTimeout(historyTimer);

    if (savedGutter !== null) {
        document.documentElement.style.scrollbarGutter = savedGutter;
        savedGutter = null;
    }

    if (clipped) {
        clipped.el.style.overflow = clipped.overflow;
        clipped = null;
        // Nada se ha movido, salvo que algo haya desplazado la página por debajo.
        if (restoreScroll && savedPath === currentPath() && window.scrollY !== savedScrollY) window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
        savedScrollY = 0;
        return;
    }

    const { style } = document.body;
    style.position = '';
    style.top = '';
    style.left = '';
    style.right = '';

    // `instant`: con `scroll-behavior: smooth` en <html>, la restauración se animaría.
    if (restoreScroll && savedPath === currentPath()) window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
    savedScrollY = 0;
}
