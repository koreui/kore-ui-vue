/**
 * `required` en un campo cuyo control no es de los que valida el navegador: un botón, una
 * zona editable, una lista de archivos. Una casilla sin nombre, que no se envía, frena el
 * formulario mientras el campo esté vacío; el aviso sale donde los demás errores.
 */
import { onMounted, shallowRef, watch, type ShallowRef } from 'vue';
import { useKoreConfig } from '../config';

export interface RequiredGuard {
    /** El aviso, o `''`. */
    missing: Readonly<ShallowRef<string>>;
    /** Si hay que pintar la casilla. */
    active: () => boolean;
    onInvalid: (event: Event) => void;
    onFocus: (event: FocusEvent) => void;
    onKeydown: () => void;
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
            if (!settings.shows()) return guard.setCustomValidity(messages.vue.required);
            missing.value = messages.vue.required;
            guard.form?.addEventListener('reset', forget, { once: true });
        },
        // El foco lo pone el navegador, al enviar o con `reportValidity()`. Con `checkValidity()` no, y robarlo
        // desde `invalid` cortaría a quien esté escribiendo en otro campo.
        onFocus(event) {
            if (!settings.shows()) return;
            const guard = event.target as HTMLInputElement;
            // Sin nada que decir, el navegador no abre su aviso encima del nuestro.
            guard.required = false;
            requestAnimationFrame(() => {
                guard.required = true;
                if (document.activeElement === guard) settings.focus();
            });
        },
        // Mover el foco antes cerraría el aviso del navegador.
        onKeydown: () => settings.focus(),
    };
}
