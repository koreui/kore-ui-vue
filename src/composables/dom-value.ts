/**
 * Un control nativo cuyo valor también lo escribe otro: el `reset` del navegador y
 * el de `<Form>` de Inertia cambian el DOM sin pasar por Vue. Sin esto, el campo
 * enseña un valor, el v-model guarda otro y el siguiente repintado recupera lo borrado.
 *
 * Es una directiva y no hooks del componente porque el control puede vivir en el
 * slot de `KoreField`, que se repinta por su cuenta.
 */
import type { ObjectDirective } from 'vue';

type Control = HTMLInputElement | HTMLSelectElement;

export function useDomValue<T extends Control>(settings: {
    /** Lo que Vue quiere pintar. */
    state: () => string;
    /** Lo que hay en el DOM, con el mismo formato. */
    read: (el: T) => string;
    /** Hacer propio lo que otro ha escrito en el DOM. */
    adopt: (el: T) => void;
    /** Volver al valor que había al montar. */
    restore: () => void;
}): ObjectDirective<T> {
    let painted = '';
    let form: HTMLFormElement | null = null;
    let onReset: (event: Event) => void;

    return {
        mounted(el) {
            painted = settings.read(el);
            form = el.form;
            onReset = (event) => {
                // El de Inertia llega ya escrito. El del navegador avisa antes de
                // reiniciar, se puede cancelar, y vuelve al atributo `value`, que
                // Vue mantiene igual al valor actual: no sirve como inicial.
                if (event instanceof CustomEvent) settings.adopt(el);
                else setTimeout(() => event.defaultPrevented || settings.restore());
            };
            form?.addEventListener('reset', onReset);
        },
        // Un reinicio parcial de Inertia no emite ningún evento: se detecta al ir a repintar.
        beforeUpdate(el) {
            if (settings.state() === painted && settings.read(el) !== painted) settings.adopt(el);
        },
        updated(el) {
            painted = settings.read(el);
        },
        beforeUnmount() {
            form?.removeEventListener('reset', onReset);
        },
    };
}
