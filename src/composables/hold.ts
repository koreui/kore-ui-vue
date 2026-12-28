/** Un botón que da un paso al pulsarlo y sigue mientras se mantiene. */
import { onDeactivated, onScopeDispose } from 'vue';

const DELAY = 400;
const INTERVAL = 75;

/** Devuelve si se puede seguir: al llegar al límite el botón se deshabilita y ya no avisa de que se suelta. */
type Step = () => boolean;

export interface Hold {
    /** Para `pointerdown`. */
    press: (event: PointerEvent, step: Step) => void;
    /** Para `click`: el dedo, el teclado y los lectores de pantalla. */
    click: (step: Step) => void;
    /** Para `pointerup`. */
    release: () => void;
    /** Para `pointerleave` y `pointercancel`. */
    cancel: () => void;
}

export function useHold(onEnd: () => void = () => {}): Hold {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let interval: ReturnType<typeof setInterval> | undefined;
    /** Esta pulsación ya ha dado algún paso: su `click` no cuenta. */
    let counted = false;
    let pressed = false;

    function stop(): void {
        clearTimeout(timeout);
        clearInterval(interval);
        if (pressed && counted) onEnd();
        pressed = false;
    }

    function cancel(): void {
        stop();
        counted = false;
    }

    onScopeDispose(cancel);
    onDeactivated(cancel);

    return {
        press(event, step) {
            if (event.button !== 0) return;
            cancel();
            pressed = true;
            // Con el dedo aún no se sabe si pulsa o va a desplazar la página.
            if (event.pointerType !== 'touch') {
                counted = true;
                if (!step()) return;
            }
            timeout = setTimeout(() => {
                interval = setInterval(() => {
                    counted = true;
                    if (!step()) clearInterval(interval);
                }, INTERVAL);
            }, DELAY);
        },
        click(step) {
            if (!counted) {
                step();
                onEnd();
            }
            counted = false;
        },
        release() {
            stop();
            // El `click` llega justo después, si llega.
            setTimeout(() => (counted = false));
        },
        cancel,
    };
}
