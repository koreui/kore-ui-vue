/** El control que abre un panel. Lo pone quien usa el componente, dentro de un slot. */
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch, type Ref } from 'vue';

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function useTrigger(wrapper: Readonly<Ref<HTMLElement | null>>, popup: 'menu' | 'dialog', panelId: string) {
    let isOpen: Readonly<Ref<boolean>> = ref(false);
    /** Sin nada enfocable dentro (un avatar, un texto), el botón es el envoltorio. */
    const isSelf = ref(false);

    const control = {
        get value(): HTMLElement | null {
            return isSelf.value ? wrapper.value : (wrapper.value?.querySelector<HTMLElement>(FOCUSABLE) ?? null);
        },
    };

    function mark(): void {
        if (!wrapper.value) return;
        const inner = wrapper.value.querySelector<HTMLElement>(FOCUSABLE);
        isSelf.value = !inner;
        const target = inner ?? wrapper.value;
        if (inner) for (const name of ['aria-haspopup', 'aria-expanded', 'aria-controls']) wrapper.value.removeAttribute(name);
        target.setAttribute('aria-haspopup', popup);
        target.setAttribute('aria-expanded', String(isOpen.value));
        if (isOpen.value) target.setAttribute('aria-controls', panelId);
        else target.removeAttribute('aria-controls');
    }

    onMounted(mark);
    onUpdated(mark);

    return {
        control,
        /** El panel se crea después: necesita saber cuál es el control. */
        follow(open: Readonly<Ref<boolean>>): void {
            isOpen = open;
            watch(open, mark, { flush: 'post' });
        },
        isSelf,
        isDisabled: (): boolean => control.value?.matches(':disabled, [aria-disabled="true"]') ?? false,
    };
}

/** `v-model:open` sobre un panel que también se abre y se cierra solo. */
export function useOpenModel(model: Ref<boolean>, popover: { open: Ref<boolean>; show: () => unknown; hide: () => void }): void {
    let isAlive = true;
    onBeforeUnmount(() => (isAlive = false));
    const follow = (): void => void (isAlive && (model.value ? popover.show() : popover.hide()));
    watch(
        popover.open,
        (now) => {
            model.value = now;
            // Quien lo usa puede no aceptarlo: manda lo que diga su `open`.
            void nextTick(follow);
        },
        { flush: 'sync' },
    );
    watch(model, follow);
    onMounted(() => model.value && popover.show());
}

const WIDTHS: Record<string, number> = { sm: 128, md: 192, lg: 256 };

/** El ancho de un panel en píxeles; `undefined`, el de su contenido. */
export const panelWidth = (width: string | number): number | undefined => WIDTHS[width] ?? (Number(width) > 0 ? Number(width) : undefined);
