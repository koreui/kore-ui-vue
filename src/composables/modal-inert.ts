/**
 * Lo que queda detrás de un modal no se puede alcanzar con el ratón, el teclado
 * ni el lector de pantalla: se marca `inert` todo lo que cuelga de <body> menos
 * el modal de arriba.
 *
 * El original dejaba esto a `x-trap.inert`, que marcaba también los paneles
 * teleportados, y otro observador los iba desmarcando. Aquí la regla se decide
 * una vez: `[data-kore-layer]` que no sea un modal (la lista de un select, los
 * avisos) no se marca nunca.
 *
 * <body> es del documento, no de la aplicación Vue: por eso el estado vive en el
 * módulo, como el del scroll lock. Con SSR no se toca.
 */
const modales: HTMLElement[] = [];
/** Solo lo marcado aquí: un `inert` que ya puso el consumidor no es nuestro. */
const marcados = new Set<Element>();
let observador: MutationObserver | null = null;

function tapado(el: Element): boolean {
    const arriba = modales[modales.length - 1];
    if (!arriba || el === arriba) return false;
    // Un <dialog> abierto con `showModal()`, como el de los errores de Inertia, va por encima de todo.
    if (el instanceof HTMLDialogElement && el.open) return false;
    return !el.hasAttribute('data-kore-layer') || modales.includes(el as HTMLElement);
}

function aplicar(): void {
    for (const el of marcados) {
        if (tapado(el)) continue;
        el.removeAttribute('inert');
        marcados.delete(el);
    }
    for (const el of document.body.children) {
        if (!tapado(el) || el.hasAttribute('inert')) continue;
        el.setAttribute('inert', '');
        marcados.add(el);
    }
}

export function pushModal(root: HTMLElement): void {
    if (modales.includes(root)) return;

    // Todos comparten z-index, así que manda el orden en el documento. Un modal
    // que se conserva al cerrar puede haber quedado por delante del que ahora
    // tiene debajo.
    const arriba = modales[modales.length - 1];
    if (arriba && root.compareDocumentPosition(arriba) & Node.DOCUMENT_POSITION_FOLLOWING) document.body.append(root);

    modales.push(root);
    aplicar();

    if (observador) return;
    observador = new MutationObserver(aplicar);
    observador.observe(document.body, { childList: true });
}

export function removeModal(root: HTMLElement): void {
    const i = modales.indexOf(root);
    if (i === -1) return;
    modales.splice(i, 1);
    aplicar();

    if (modales.length > 0) return;
    observador?.disconnect();
    observador = null;
}
