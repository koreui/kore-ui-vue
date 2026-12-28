/** El aspecto de una superficie: prop → `ui.<componente>` → `ui.look` → lo que hace el componente. */
import { computed, type ComputedRef } from 'vue';
import { useKoreConfig, type KoreLook } from '../config';

export function useLook(
    component: 'card' | 'stats' | 'table' | 'descriptions',
    flag: keyof KoreLook,
    prop: () => boolean | undefined,
    fallback: boolean,
): ComputedRef<boolean> {
    const { ui } = useKoreConfig();
    return computed(() => prop() ?? (ui[component] as Partial<KoreLook>)[flag] ?? ui.look[flag] ?? fallback);
}
