/**
 * Errores de validación por nombre de campo: el `$errors` de Blade.
 *
 *     const form = useForm({ email: '' });
 *     provideKoreErrors(() => form.errors);
 *
 * A partir de ahí, `<KoreInput name="email">` muestra su error sin declararlo.
 */
import { inject, provide, toValue, type InjectionKey, type MaybeRefOrGetter } from 'vue';

export type KoreError = string | string[] | null | undefined;
export type KoreErrorBag = Record<string, KoreError>;

const KORE_ERRORS: InjectionKey<MaybeRefOrGetter<KoreErrorBag>> = Symbol('kore-errors');

export function provideKoreErrors(errors: MaybeRefOrGetter<KoreErrorBag>): void {
    provide(KORE_ERRORS, errors);
}

export function useKoreErrors(): (name: string | undefined) => string | null {
    const errors = inject(KORE_ERRORS, null);

    // `etiquetas[]` es como se envía el campo; el error llega como `etiquetas`.
    return (name) => (errors && name ? errorFor(toValue(errors), name.replace(/\[\]$/, '')) : null);
}

/**
 * El error del campo o, si es una lista, el de uno de sus elementos: el servidor
 * valida `etiquetas` pero también `etiquetas.1`, y ese no tiene campo propio.
 */
function errorFor(errors: KoreErrorBag, name: string): string | null {
    const propio = firstError(errors[name]);
    if (propio) return propio;

    const indice = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.\\d+$`);
    const clave = Object.keys(errors).find((k) => indice.test(k) && firstError(errors[k]));

    return clave ? firstError(errors[clave]) : null;
}

export function firstError(error: KoreError): string | null {
    return (Array.isArray(error) ? error[0] : error) || null;
}
