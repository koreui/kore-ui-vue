/**
 * Con qué se está usando la página: `data-kore-pointer` en `<html>` tras pulsar con el ratón o el dedo.
 *
 * Un panel que se abre con el ratón lleva el foco dentro, y el navegador le pone el marco con
 * cualquier tecla que se pulse después, también Mayús sola. Así espera a una que haga algo.
 */
const SILENT = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn']);

export const isSilentKey = (event: KeyboardEvent): boolean => SILENT.has(event.key) || event.ctrlKey || event.metaKey;

let isWatching = false;
let pressed: HTMLElement | null = null;

/**
 * Quién tiene el foco. Safari en Mac no se lo da a un botón al pulsarlo: se queda en la página o en la
 * ventana que lo contiene. Entonces, lo último pulsado.
 */
export function focusedOrPressed(): Element | null {
    const active = document.activeElement;
    return pressed?.isConnected && active?.contains(pressed) ? pressed : active;
}

/** Basta con uno para toda la página. */
export function watchPointerMode(): void {
    if (isWatching || typeof document === 'undefined') return;
    isWatching = true;
    const { dataset } = document.documentElement;
    document.addEventListener('pointerdown', (event) => {
        dataset.korePointer = '';
        pressed = (event.target as Element).closest?.<HTMLElement>('button, a[href], [tabindex]');
    }, true);
    document.addEventListener('keydown', (event) => {
        if (isSilentKey(event)) return;
        delete dataset.korePointer;
        pressed = null;
    }, true);
}
