/**
 * Lo que oye un lector de pantalla cuando algo cambia sin mover el foco. Dentro del
 * diálogo si lo hay: con un modal abierto, el resto de la página está apagado.
 */
export function announce(text: string, near: Element): void {
    const root = near.closest('[data-kore-layer], [role=dialog]') ?? document.body;
    const region = document.createElement('p');
    region.setAttribute('role', 'status');
    region.className = 'sr-only';
    root.append(region);
    // La región tiene que existir antes de cambiar para que se anuncie.
    setTimeout(() => (region.textContent = text), 50);
    setTimeout(() => region.remove(), 3000);
}
