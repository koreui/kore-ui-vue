/**
 * `/` busca y las flechas recorren la tabla. Son atajos: todo lo que se puede pulsar
 * sigue estando en el orden del tabulador.
 */
import { onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue';
import type { KoreRowId } from '../utils/table-types';
import { isEditable } from '../utils/focus-trap';

export function useTableKeyboard(options: {
    root: Readonly<Ref<HTMLElement | null>>;
    ids: () => readonly KoreRowId[];
    columns: () => number;
    focusSearch: () => boolean;
    toggleRow: (id: KoreRowId, isRange: boolean) => void;
    togglePage: () => void;
}) {
    const { root } = options;
    const row = shallowRef(-1);
    const cell = shallowRef(-1);
    const reset = (): void => void (row.value = cell.value = -1);
    const rowNode = (): HTMLElement | null => root.value?.querySelectorAll<HTMLElement>('[data-row]')[row.value] ?? null;

    // Otra página: la tercera fila ya no es la misma.
    watch(() => options.ids().join('\u0000'), reset);

    /** El foco está dentro, o en ninguna parte y el ratón encima. */
    function isOurs(): boolean {
        const active = document.activeElement;
        if (!root.value) return false;
        return root.value.contains(active) || ((!active || active === document.body) && root.value.matches(':hover'));
    }

    function onKeydown(event: KeyboardEvent): void {
        if (event.defaultPrevented || event.isComposing || !isOurs()) return;
        const active = document.activeElement;
        if (isEditable(active)) return;
        const { key } = event;
        if ((event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === 'a' && row.value !== -1) {
            event.preventDefault();
            return options.togglePage();
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return;

        if (key === '/') {
            if (options.focusSearch()) event.preventDefault();
            return;
        }
        if (key === 'Escape') return reset();
        const count = options.ids().length;
        if (key === 'ArrowDown' || key === 'ArrowUp') {
            if (!count) return;
            event.preventDefault();
            row.value = row.value === -1 ? 0 : Math.min(count - 1, Math.max(0, row.value + (key === 'ArrowDown' ? 1 : -1)));
            return rowNode()?.scrollIntoView?.({ block: 'nearest' });
        }
        if (row.value === -1) return;
        if (key === 'ArrowRight' || key === 'ArrowLeft') {
            event.preventDefault();
            const isRtl = getComputedStyle(root.value!).direction === 'rtl';
            const step = (key === 'ArrowRight') === !isRtl ? 1 : -1;
            cell.value = Math.min(options.columns() - 1, Math.max(0, cell.value + step));
            return rowNode()?.querySelectorAll('[data-cell]')[cell.value]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }
        // Con un botón enfocado, Intro y Espacio son suyos.
        if (active instanceof HTMLElement && active.closest('button, a[href], [role=button]')) return;
        if (key === 'Enter') {
            const target = rowNode()?.querySelectorAll('[data-cell]')[Math.max(0, cell.value)]?.querySelector<HTMLElement>('[data-activate], a[href], button');
            if (target) event.preventDefault();
            target?.click();
        } else if (key === ' ') {
            event.preventDefault();
            const id = options.ids()[row.value];
            if (id !== undefined) options.toggleRow(id, event.shiftKey);
        }
    }

    onMounted(() => document.addEventListener('keydown', onKeydown));
    onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown));
    return { row, cell, reset };
}
