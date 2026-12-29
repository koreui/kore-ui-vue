/**
 * `required` en un campo cuyo control no es de los que valida el navegador: un botón, una
 * zona editable, una lista de archivos. Un input sin nombre, que no se envía, frena el
 * formulario mientras el campo esté vacío; el aviso sale donde los demás errores.
 */
import { nextTick, onMounted, shallowRef, watch, type ShallowRef } from 'vue';
import { useKoreConfig } from '../config';

export interface RequiredGuard {
    /** El aviso, o `''`. */
    missing: Readonly<ShallowRef<string>>;
    /** Si hay que pintar el input. */
    active: () => boolean;
    onInvalid: (event: Event) => void;
}

export function useRequired(settings: {
    required: () => boolean;
    empty: () => boolean;
    /** Con `:show-error="false"` no hay dónde decirlo: lo dice el navegador. */
    shows: () => boolean;
    focus: () => void;
}): RequiredGuard {
    const { messages } = useKoreConfig();
    const missing = shallowRef('');
    const active = (): boolean => settings.required() && settings.empty();
    const forget = (): void => void (missing.value = '');

    // Montado: `empty` lee valores que el campo declara después.
    onMounted(() => watch(active, forget));

    return {
        missing,
        active,
        onInvalid(event) {
            const guard = event.target as HTMLInputElement;
            const { form } = guard;
            if (settings.shows()) {
                event.preventDefault();
                missing.value = messages.vue.required;
                form?.addEventListener('reset', forget, { once: true });
            }
            // El navegador lleva el foco al primero que falle y no haya cancelado su aviso: si el primero es este, aquí.
            const first = form && ([...form.elements] as HTMLInputElement[]).find((el) => el.willValidate && !el.validity.valid);
            if (first && first !== guard) return;
            // En una pestaña o un paso cerrados, espera a que se abran.
            void nextTick(() => requestAnimationFrame(() => settings.focus()));
        },
    };
}
