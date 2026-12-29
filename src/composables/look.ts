/** El aspecto de una superficie: prop → `ui.<componente>` → `ui.look` → lo que hace el componente. */
import { computed, type ComputedRef } from 'vue';
import { useKoreConfig, type KoreLook } from '../config';

/**
 * Botones sueltos en un pie. Vue quita los espacios entre ellos y saldrían pegados. Si solo hay botones, en fila;
 * con más cosas, un margen que cualquier clase propia pueda cambiar.
 */
export const LOOSE_BUTTONS =
    'not-has-[>:not(button,a)]:flex flex-wrap items-center gap-2 has-[>:not(button,a)]:[:where(&>:is(button,a,span)+:is(button,a))]:ms-2';

export function useLook(
    component: 'card' | 'stats' | 'table' | 'descriptions',
    flag: keyof KoreLook,
    prop: () => boolean | undefined,
    fallback: boolean,
): ComputedRef<boolean> {
    const { ui } = useKoreConfig();
    return computed(() => prop() ?? (ui[component] as Partial<KoreLook>)[flag] ?? ui.look[flag] ?? fallback);
}
