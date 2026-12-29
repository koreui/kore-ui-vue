import { computed, reactive, toRefs, useAttrs, useId, type ComputedRef } from 'vue';
import { useKoreConfig, type KoreSize } from '../config';
import { firstError, useKoreErrors, type KoreError } from './errors';

/** Las props que comparten todos los componentes de formulario. */
export interface KoreFieldProps {
    label?: string;
    hint?: string;
    /** También es la clave con la que se busca el error de validación. */
    name?: string;
    id?: string;
    error?: KoreError;
    size?: KoreSize;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
    /** `false` no muestra el error ni marca el campo. */
    showError?: boolean;
    /** `false` apaga las transiciones de este componente y de su panel. */
    animated?: boolean;
}

/** Solo las props comunes, para un componente que se apoya en otro: las demás acabarían de atributos en el HTML. */
export function fieldPropsOf(props: KoreFieldProps): KoreFieldProps {
    const { label, hint, name, id, error, size, disabled, readonly, required, showError, animated } = props;
    return { label, hint, name, id, error, size, disabled, readonly, required, showError, animated };
}

/** Las props con el aviso que el propio campo tenga que dar; sin él, el del consumidor. */
export function withError<T extends KoreFieldProps>(props: T, own: () => string): KoreFieldProps {
    return reactive({ ...toRefs(props as KoreFieldProps), error: computed(() => own() || props.error) }) as KoreFieldProps;
}

export interface KoreFieldState {
    fieldId: ComputedRef<string>;
    size: ComputedRef<KoreSize>;
    errorMessage: ComputedRef<string | null>;
    hasError: ComputedRef<boolean>;
    describedBy: ComputedRef<string | undefined>;
    motion: ComputedRef<'off' | undefined>;
}

/**
 * Id, tamaño, error y `aria-describedby` de un campo. Todos los formularios pasan por aquí.
 * `extraIds` son otros textos que describen el campo: una descripción, una lista de reglas.
 * `exactError`: ver `useKoreErrors`.
 */
export function useField(props: KoreFieldProps, extraIds: () => string[] = () => [], exactError = false): KoreFieldState {
    const config = useKoreConfig();
    const errorOf = useKoreErrors();
    const generado = useId();
    const attrs = useAttrs();

    // Siempre con el sufijo de useId(): dos formularios de la misma página pueden
    // tener un campo `email`, y un id repetido deja huérfana la segunda etiqueta.
    const fieldId = computed(() => props.id ?? `kore-${generado}`);
    const errorMessage = computed(() =>
        props.showError === false ? null : (firstError(props.error) ?? errorOf(props.name, exactError)),
    );
    const hasError = computed(() => errorMessage.value !== null);

    return {
        fieldId,
        size: computed(() => props.size ?? config.form.size),
        errorMessage,
        hasError,
        // Se suma al del consumidor: si uno pisara al otro, se perdería el error o su texto.
        describedBy: computed(() => {
            const propio = hasError.value ? `${fieldId.value}-error` : props.hint ? `${fieldId.value}-hint` : undefined;
            return [attrs['aria-describedby'], ...extraIds(), propio].filter(Boolean).join(' ') || undefined;
        }),
        motion: computed(() => (props.animated === false ? 'off' : undefined)),
    };
}

/**
 * Relleno y letra de un control, por tamaño. Los mismos en todos los campos.
 * En táctil, 16px como mínimo: por debajo, Safari de iOS amplía la página al enfocar el campo.
 */
export const CONTROL_SIZE: Record<KoreSize, string> = {
    sm: 'text-xs pointer-coarse:text-base py-1.5 px-2.5',
    md: 'text-sm pointer-coarse:text-base py-2 px-3',
    lg: 'text-base py-2.5 px-3.5',
};

/** Uno de solo lectura no se confunde con uno que se puede escribir. */
export const READONLY = 'bg-kore-muted/40!';

export const CONTROL_ICON_SIZE: Record<KoreSize, string> = {
    sm: 'size-3.5',
    md: 'size-4',
    lg: 'size-5',
};
