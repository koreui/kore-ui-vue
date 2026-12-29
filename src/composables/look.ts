/** El aspecto de una superficie: prop → `ui.<componente>` → `ui.look` → lo que hace el componente. */
import { computed, type ComputedRef } from 'vue';
import { useKoreConfig, type KoreLook } from '../config';

/**
 * Botones sueltos en un pie. Vue quita los espacios entre ellos y saldrían pegados. Si solo hay botones, en fila;
 * con más cosas, un margen que cualquier clase propia pueda cambiar.
 * Un enlace sin botones es parte de un texto, y CSS no ve los textos: en fila lo partiría en columnas.
 */
export const LOOSE_BUTTONS =
    'not-has-[>:not(button,a)]:has-[>:is(button,.kore-press)]:flex flex-wrap items-center gap-2 has-[>:not(button,a)]:[:where(&>:is(button,.kore-press,span)+:is(button,.kore-press))]:ms-2';

export function useLook(
    component: 'card' | 'stats' | 'table' | 'descriptions',
    flag: keyof KoreLook,
    prop: () => boolean | undefined,
    fallback: boolean,
): ComputedRef<boolean> {
    const { ui } = useKoreConfig();
    return computed(() => prop() ?? (ui[component] as Partial<KoreLook>)[flag] ?? ui.look[flag] ?? fallback);
}
