/**
 * `/` busca y las flechas recorren la tabla. Son atajos: todo lo que se puede pulsar
 * sigue estando en el orden del tabulador.
 */
import { computed, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue';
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
    /** Donde estaba el foco al empezar a recorrer: desde entonces manda la celda marcada. */
    const left = shallowRef<Element | null>(null);
    let holdsSpace = false;
    const reset = (): void => void ((row.value = cell.value = -1), (left.value = null));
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
            left.value = active;
            row.value = row.value === -1 ? 0 : Math.min(count - 1, Math.max(0, row.value + (key === 'ArrowDown' ? 1 : -1)));
            return rowNode()?.scrollIntoView?.({ block: 'nearest' });
        }
        if (row.value === -1) return;
        if (key === 'ArrowRight' || key === 'ArrowLeft') {
            event.preventDefault();
            left.value = active;
            const isRtl = getComputedStyle(root.value!).direction === 'rtl';
            const step = (key === 'ArrowRight') === !isRtl ? 1 : -1;
            cell.value = Math.min(options.columns() - 1, Math.max(0, cell.value + step));
            return rowNode()?.querySelectorAll('[data-cell]')[cell.value]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        }
        // Con un botón recién enfocado, Intro y Espacio son suyos.
        if (active !== left.value && active instanceof HTMLElement && active.closest('button, a[href], [role=button]')) return;
        if (key === 'Enter') {
            const target = rowNode()?.querySelectorAll('[data-cell]')[Math.max(0, cell.value)]?.querySelector<HTMLElement>('[data-activate], a[href], button');
            event.preventDefault();
            target?.click();
        } else if (key === ' ') {
            event.preventDefault();
            holdsSpace = true;
            const id = options.ids()[row.value];
            if (id !== undefined) options.toggleRow(id, event.shiftKey);
        }
    }

    /** Firefox pulsa el botón al soltar la barra, aunque la pulsación se haya usado para otra cosa. */
    function onKeyup(event: KeyboardEvent): void {
        if (event.key !== ' ' || !holdsSpace) return;
        holdsSpace = false;
        event.preventDefault();
    }
    const onFocus = (event: FocusEvent): void => void (event.target !== left.value && (left.value = null));

    onMounted(() => {
        document.addEventListener('keydown', onKeydown);
        document.addEventListener('keyup', onKeyup);
        document.addEventListener('focusin', onFocus);
    });
    onBeforeUnmount(() => {
        document.removeEventListener('keydown', onKeydown);
        document.removeEventListener('keyup', onKeyup);
        document.removeEventListener('focusin', onFocus);
    });
    /** Lo que tiene el foco ya no es donde se está: su marco sobra. */
    const isRoving = computed(() => row.value !== -1 && left.value !== null);
    return { row, cell, isRoving, reset };
}
