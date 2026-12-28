/**
 * Un control nativo cuyo valor también lo escribe otro: el `reset` del navegador y
 * el de `<Form>` de Inertia cambian el DOM sin pasar por Vue. Sin esto, el campo
 * enseña un valor, el v-model guarda otro y el siguiente repintado recupera lo borrado.
 *
 * El reinicio parcial de Inertia no emite ningún evento, solo asigna `el.value` o
 * `el.checked`: se detecta poniendo un setter en el propio elemento, como hace
 * React. Lo que hace el usuario no pasa por el setter. Comparar el DOM con el
 * estado al repintar no sirve: el navegador marca la casilla ANTES del `click`, y
 * un repintado en ese instante tomaría el clic por un reinicio.
 *
 * Es una directiva y no hooks del componente porque el control puede vivir en el
 * slot de `KoreField`, que se repinta por su cuenta.
 */
import type { ObjectDirective } from 'vue';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function useDomValue<T extends Control>(settings: {
    /** Lo que Vue quiere pintar. */
    state: () => string;
    /** Lo que hay en el DOM, con el mismo formato. */
    read: (el: T) => string;
    /** Hacer propio lo que otro ha escrito en el DOM. */
    adopt: (el: T) => void;
    /** Volver al valor que había al montar. */
    restore: (el: T) => void;
}): ObjectDirective<T> {
    let painted = '';
    let pending = false;
    let form: HTMLFormElement | null = null;
    let stop: () => void = () => {};

    /** Inertia no sabe qué valor inicial tenía un control deshabilitado: le deja el que ve. */
    const take = (el: T): void => (el.disabled ? settings.restore(el) : settings.adopt(el));

    /** Un `<select multiple>` se reinicia opción a opción, y ahí no hay setter que valga. */
    const isMultiple = (el: T): boolean => el instanceof HTMLSelectElement && el.multiple;

    function watchWrites(el: T): () => void {
        const property = el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? 'checked' : 'value';
        const native = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el) as object, property);
        if (!native?.set || !native.get) return () => {};

        Object.defineProperty(el, property, {
            configurable: true,
            enumerable: native.enumerable,
            get: () => native.get!.call(el),
            set(value: unknown) {
                native.set!.call(el, value);
                // Se compara lo asignado, no lo leído: el navegador limpia el valor
                // de algunos tipos, y lo que escribe Vue siempre es el estado.
                if (pending || String(value) === settings.state()) return;
                pending = true;
                queueMicrotask(() => {
                    if (!pending) return;
                    pending = false;
                    take(el);
                });
            },
        });
        return () => delete (el as unknown as Record<string, unknown>)[property];
    }

    return {
        mounted(el) {
            painted = settings.read(el);
            form = el.form;

            const onReset = (event: Event): void => {
                pending = false;
                // El de Inertia llega ya escrito. El del navegador avisa antes de
                // reiniciar, se puede cancelar, y vuelve al atributo `value`, que
                // Vue mantiene igual al valor actual: no sirve como inicial.
                if (event instanceof CustomEvent) take(el);
                else setTimeout(() => event.defaultPrevented || settings.restore(el));
            };
            // Un gestor de contraseñas asigna el valor y avisa él mismo: ya se atiende como si se tecleara.
            const onUser = (): void => {
                pending = false;
                painted = settings.read(el);
            };
            const unwatch = watchWrites(el);
            form?.addEventListener('reset', onReset);
            el.addEventListener('input', onUser, true);
            el.addEventListener('change', onUser, true);
            stop = () => {
                pending = false;
                unwatch();
                form?.removeEventListener('reset', onReset);
                el.removeEventListener('input', onUser, true);
                el.removeEventListener('change', onUser, true);
            };
        },
        beforeUpdate(el) {
            if (isMultiple(el) && settings.state() === painted && settings.read(el) !== painted) settings.adopt(el);
        },
        updated(el) {
            painted = settings.read(el);
        },
        beforeUnmount: () => stop(),
    };
}
