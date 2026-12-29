import { isSilentKey } from './pointer-mode';

/**
 * El marco de foco de una región entera (una tabla que se desplaza, un gráfico). El navegador lo
 * enciende con cualquier tecla que se pulse después de un clic, también Mayús sola: aquí espera
 * a una que haga algo.
 */
const regionOf = (event: Event): HTMLElement => event.currentTarget as HTMLElement;

/** Se ponen en la región con `v-bind`, junto a la clase `data-kore-pointer:outline-none`. */
export const quietFocus = {
    onPointerdown(event: PointerEvent): void {
        regionOf(event).dataset.korePointer = '';
    },
    onKeydown(event: KeyboardEvent): void {
        if (!isSilentKey(event)) delete regionOf(event).dataset.korePointer;
    },
    onFocusout(event: FocusEvent): void {
        // Al pulsar en la región, el foco puede venir de algo de dentro.
        if (event.relatedTarget !== event.currentTarget) delete regionOf(event).dataset.korePointer;
    },
};
