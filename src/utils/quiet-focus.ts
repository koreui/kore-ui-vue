/**
 * El marco de foco de una región entera (una tabla que se desplaza, un gráfico). El navegador lo
 * enciende con cualquier tecla que se pulse después de un clic, también Mayús sola: aquí espera
 * a una que haga algo.
 */
const SILENT = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn']);

const regionOf = (event: Event): HTMLElement => event.currentTarget as HTMLElement;

/** Se ponen en la región con `v-bind`, junto a la clase `data-kore-pointer:outline-none`. */
export const quietFocus = {
    onPointerdown(event: PointerEvent): void {
        regionOf(event).dataset.korePointer = '';
    },
    onKeydown(event: KeyboardEvent): void {
        if (!SILENT.has(event.key) && !event.ctrlKey && !event.metaKey) delete regionOf(event).dataset.korePointer;
    },
    onFocusout(event: FocusEvent): void {
        // Al pulsar en la región, el foco puede venir de algo de dentro.
        if (event.relatedTarget !== event.currentTarget) delete regionOf(event).dataset.korePointer;
    },
};
