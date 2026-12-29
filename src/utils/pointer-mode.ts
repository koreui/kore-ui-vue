/**
 * Con qué se está usando la página: `data-kore-pointer` en `<html>` tras pulsar con el ratón o el dedo.
 *
 * Un panel que se abre con el ratón lleva el foco dentro, y el navegador le pone el marco con
 * cualquier tecla que se pulse después, también Mayús sola. Así espera a una que haga algo.
 */
const SILENT = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn']);

export const isSilentKey = (event: KeyboardEvent): boolean => SILENT.has(event.key) || event.ctrlKey || event.metaKey;

let isWatching = false;

/** Al montar, y no antes: en el servidor no hay documento. Basta con uno para toda la página. */
export function watchPointerMode(): void {
    if (isWatching) return;
    isWatching = true;
    const { dataset } = document.documentElement;
    document.addEventListener('pointerdown', () => void (dataset.korePointer = ''), true);
    document.addEventListener('keydown', (event) => {
        if (!isSilentKey(event)) delete dataset.korePointer;
    }, true);
}
