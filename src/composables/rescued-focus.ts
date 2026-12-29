/**
 * Si desaparece lo que tenía el foco —se quita el filtro de su botón, o la fila deja de cumplirlo—,
 * el navegador lo deja en ninguna parte. Aquí pasa a lo que ocupa su sitio.
 */
import { onBeforeUnmount, onMounted, watch, type Ref, type WatchSource } from 'vue';
import { focusableWithin } from '../utils/focus-trap';

interface Place {
    row: HTMLElement;
    rowAt: number;
    /** Entre las celdas de la fila, y entre lo que se puede enfocar de ella. */
    cellAt: number;
    at: number;
}

export function useRescuedFocus(root: Readonly<Ref<HTMLElement | null>>, sources: WatchSource[], isBusy: () => boolean): void {
    let last: HTMLElement | null = null;
    let place: Place | null = null;

    const rows = (): HTMLElement[] => [...(root.value?.querySelectorAll<HTMLElement>('[data-row]') ?? [])];
    const cells = (row: HTMLElement): HTMLElement[] => [...row.querySelectorAll<HTMLElement>('[data-cell]')];

    function placeOf(el: HTMLElement): Place | null {
        const row = el.closest<HTMLElement>('[data-row]');
        if (!row) return null;
        const cell = el.closest<HTMLElement>('[data-cell]');
        return { row, rowAt: rows().indexOf(row), cellAt: cell ? cells(row).indexOf(cell) : -1, at: focusableWithin(cell ?? row).indexOf(el) };
    }
    function heir(): HTMLElement | undefined {
        if (place) {
            const all = rows();
            const row = place.row.isConnected ? place.row : all[Math.min(place.rowAt, all.length - 1)];
            const within = row && focusableWithin(cells(row)[place.cellAt] ?? row);
            const found = within?.length ? within[Math.min(Math.max(0, place.at), within.length - 1)] : row && focusableWithin(row)[0];
            if (found) return found;
        }
        // Un botón y no el buscador: en un móvil, enfocarlo abriría el teclado.
        return root.value?.querySelector<HTMLElement>('button:not(:disabled)') ?? undefined;
    }

    function onFocusin({ target }: FocusEvent): void {
        last = target instanceof HTMLElement && root.value?.contains(target) ? target : null;
    }
    /** Quien pulsa en otra parte suelta el foco a propósito. */
    function onPointerdown({ target }: PointerEvent): void {
        if (!last?.contains(target as Node)) last = null;
    }
    onMounted(() => {
        document.addEventListener('focusin', onFocusin);
        document.addEventListener('pointerdown', onPointerdown, true);
    });
    onBeforeUnmount(() => {
        document.removeEventListener('focusin', onFocusin);
        document.removeEventListener('pointerdown', onPointerdown, true);
    });

    // Antes de pintar, todo sigue en su sitio.
    watch(sources, () => {
        if (last?.isConnected) place = placeOf(last);
    });
    watch(sources, () => {
        if (!last || last.isConnected || isBusy() || document.activeElement !== document.body) return;
        heir()?.focus({ preventScroll: true });
    }, { flush: 'post' });
}
