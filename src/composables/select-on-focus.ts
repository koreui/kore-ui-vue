/** Selecciona todo el texto al entrar en un campo, también con el ratón. */
import { nextTick } from 'vue';

export function useSelectOnFocus(): { onFocus: (event: Event) => void; onMouseup: (event: Event) => void; stop: () => void } {
    let entering = false;

    return {
        onFocus(event) {
            const input = event.target as HTMLInputElement;
            entering = true;
            // El texto puede cambiar al entrar.
            void nextTick(() => document.activeElement === input && input.select());
        },
        onMouseup(event) {
            const input = event.target as HTMLInputElement;
            const { selectionStart: start, selectionEnd: end, value } = input;
            const whole = start === 0 && end === value.length;
            // Quien ha arrastrado para elegir un trozo se queda con su trozo.
            if (entering && (start === end || whole)) {
                // Safari quita la selección al soltar dentro de ella.
                event.preventDefault();
                input.select();
            }
            entering = false;
        },
        stop: () => (entering = false),
    };
}
