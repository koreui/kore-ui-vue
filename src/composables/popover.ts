/** Un panel con contenido propio (un calendario, un reloj) que se abre desde un campo. */
import { nextTick, onBeforeUnmount, onMounted, ref, type Ref } from 'vue';
import { useLayer } from './layers';
import { startFloating, type FloatingHandle, type FloatingOptions } from '../utils/floating';
import { continueTab, focusableWithin, stepTab } from '../utils/focus-trap';
import { watchPointerMode } from '../utils/pointer-mode';
import { onPressOutside } from '../utils/press-outside';

type ElementRef = { readonly value: HTMLElement | null };

export interface Popover {
    open: Ref<boolean>;
    /** El panel no se monta hasta que se abre por primera vez. */
    mounted: Ref<boolean>;
    show: () => Promise<void>;
    /** Sin decir nada, el foco vuelve solo si estaba dentro del panel. */
    hide: (returnFocus?: boolean) => void;
    z: Readonly<Ref<number | undefined>>;
    /** Para el `keydown` del panel. */
    onTab: (event: KeyboardEvent) => void;
}

export function usePopover(settings: {
    /** Contra qué se coloca. */
    anchor: ElementRef;
    /** Lo que, al pulsarlo, no cuenta como fuera. */
    root: ElementRef;
    panel: ElementRef;
    /** A quién vuelve el foco. */
    trigger: ElementRef;
    /** El panel ya está en el documento. */
    onShown?: () => void;
    /** Llevar el foco dentro. Se repite si no lo consigue. Sin ella, el foco se queda donde está. */
    enter?: () => void;
    onHidden?: () => void;
    /** Devuelve `true` si ha atendido Escape y el panel debe seguir abierto. */
    onEscape?: () => boolean;
    /** No se cierra al pulsar fuera. */
    persistent?: () => boolean;
    floating?: () => FloatingOptions;
}): Popover {
    const open = ref(false);
    const mounted = ref(false);
    let floating: FloatingHandle | null = null;
    let turn = 0;

    const layer = useLayer((event) => {
        event.preventDefault();
        if (!settings.onEscape?.()) hide(true);
    });

    let stopWatching = (): void => {};

    function onOutside(): void {
        // Un select o un modal abiertos desde el panel: lo pulsado es cosa suya.
        if (settings.persistent?.() || !layer.isTop() || layer.wasCoveredOnPress()) return;
        hide(false);
    }

    /** La tecla con la que se abrió, si se mantiene pulsada, elegiría lo primero del panel. */
    function onHeldKey(event: KeyboardEvent): void {
        if (!event.repeat) document.removeEventListener('keydown', onHeldKey, true);
        else if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }

    async function show(): Promise<void> {
        if (open.value) return;
        const mine = ++turn;
        // Cerrar y volver a abrir en el mismo instante deja dos aperturas a medias: vale la última.
        const stale = (): boolean => mine !== turn || !open.value || !settings.panel.value || !settings.anchor.value;
        mounted.value = true;
        open.value = true;
        layer.open();
        stopWatching = onPressOutside(() => [settings.root.value, settings.panel.value], onOutside);
        document.addEventListener('keydown', onHeldKey, true);
        await nextTick();
        if (stale()) return;
        settings.onShown?.();
        await nextTick();
        if (stale()) return;
        // Antes de colocarlo, que lo oculta: así la siguiente tecla ya llega al panel.
        settings.enter?.();
        floating = startFloating(settings.anchor.value!, settings.panel.value!, { offset: 4, overlap: true, ...settings.floating?.(), onClose: () => hide() });
        if (settings.enter) enter(5);
    }

    /**
     * Lo invisible no admite foco. Al volver a abrir el panel, `allow-discrete` lo
     * deja un fotograma en `display: none`, y el primer intento se pierde.
     */
    function enter(attempts: number): void {
        const { panel, trigger } = settings;
        if (!open.value || !panel.value || panel.value.contains(document.activeElement)) return;
        settings.enter!();
        // Si el foco se ha ido a otro sitio, no se le quita.
        const waiting = document.activeElement === document.body || document.activeElement === trigger.value;
        if (attempts > 0 && waiting) requestAnimationFrame(() => enter(attempts - 1));
    }

    function hide(returnFocus = settings.panel.value?.contains(document.activeElement) ?? false): void {
        if (!open.value) return;
        open.value = false;
        layer.close();
        floating?.stop();
        floating = null;
        stopWatching();
        document.removeEventListener('keydown', onHeldKey, true);
        if (returnFocus) settings.trigger.value?.focus();
        settings.onHidden?.();
    }

    /** El panel está al final de <body>: al salir por un extremo se sigue desde el campo. */
    function onTab(event: KeyboardEvent): void {
        const stops = settings.panel.value ? focusableWithin(settings.panel.value) : [];
        const at = stops.indexOf(document.activeElement as HTMLElement);
        const next = stops[at + (event.shiftKey ? -1 : 1)];
        if (next) return stepTab(event, next);
        hide(true);
        if (event.shiftKey) event.preventDefault();
        else continueTab(event, settings.trigger.value);
    }

    onMounted(watchPointerMode);
    onBeforeUnmount(() => hide(false));

    return { open, mounted, show, hide, onTab, z: layer.z };
}
