/** Un panel con contenido propio (un calendario, un reloj) que se abre desde un campo. */
import { nextTick, onBeforeUnmount, ref, type Ref } from 'vue';
import { useLayer } from './layers';
import { startFloating, type FloatingHandle } from '../utils/floating';
import { continueTab, focusableWithin } from '../utils/focus-trap';

type ElementRef = Readonly<Ref<HTMLElement | null>>;

export interface Popover {
    open: Ref<boolean>;
    /** El panel no se monta hasta que se abre por primera vez. */
    mounted: Ref<boolean>;
    show: () => Promise<void>;
    hide: (returnFocus?: boolean) => void;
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
}): Popover {
    const open = ref(false);
    const mounted = ref(false);
    let floating: FloatingHandle | null = null;
    let turn = 0;

    const layer = useLayer((event) => {
        event.preventDefault();
        if (!settings.onEscape?.()) hide(true);
    });

    function onMousedown(event: MouseEvent): void {
        const target = event.target as Node;
        if (settings.root.value?.contains(target) || settings.panel.value?.contains(target)) return;
        hide();
    }

    async function show(): Promise<void> {
        if (open.value) return;
        const mine = ++turn;
        // Cerrar y volver a abrir en el mismo instante deja dos aperturas a medias: vale la última.
        const stale = (): boolean => mine !== turn || !open.value || !settings.panel.value || !settings.anchor.value;
        mounted.value = true;
        open.value = true;
        layer.open();
        // En captura: quien pare la propagación no deja el panel abierto.
        document.addEventListener('mousedown', onMousedown, true);
        await nextTick();
        if (stale()) return;
        settings.onShown?.();
        await nextTick();
        if (stale()) return;
        // Antes de colocarlo, que lo oculta: así la siguiente tecla ya llega al panel.
        settings.enter?.();
        floating = startFloating(settings.anchor.value!, settings.panel.value!, { offset: 4, overlap: true, onClose: () => hide() });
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

    function hide(returnFocus = false): void {
        if (!open.value) return;
        open.value = false;
        layer.close();
        floating?.stop();
        floating = null;
        document.removeEventListener('mousedown', onMousedown, true);
        if (returnFocus) settings.trigger.value?.focus();
        settings.onHidden?.();
    }

    /** El panel está al final de <body>: al salir por un extremo se sigue desde el campo. */
    function onTab(event: KeyboardEvent): void {
        const stops = settings.panel.value ? focusableWithin(settings.panel.value) : [];
        const at = stops.indexOf(document.activeElement as HTMLElement);
        if (stops[at + (event.shiftKey ? -1 : 1)]) return;
        hide(true);
        if (event.shiftKey) event.preventDefault();
        else continueTab(event, settings.trigger.value);
    }

    onBeforeUnmount(() => hide());

    return { open, mounted, show, hide, onTab };
}
