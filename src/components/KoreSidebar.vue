<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, provide, shallowRef, useAttrs, useTemplateRef, watch } from 'vue';
import { useCurrentUrl } from '../composables/current-url';
import { useLayer } from '../composables/layers';
import { onNavigate } from '../composables/navigation';
import { BREAKPOINT_PX, SIDEBAR_COOKIE, useShellStore, type KoreBreakpoint } from '../composables/shell';
import { KORE_SIDEBAR, type Flyout, type KoreSidebarEntry } from '../composables/sidebar-context';
import { useKoreConfig } from '../config';
import { readCookie } from '../utils/cookie';
import { startFloating, type FloatingHandle } from '../utils/floating';
import { createFocusTrap, type FocusTrap } from '../utils/focus-trap';
import { lockScroll, unlockScroll } from '../utils/scroll-lock';
import SidebarEntries from './sidebar/SidebarEntries.vue';

const props = withDefaults(
    defineProps<{
        /** La distingue de otras barras, también en la cookie. */
        id?: string;
        /** El menú como datos, en lugar de —o además de— el slot. */
        items?: readonly KoreSidebarEntry[];
        collapsible?: boolean;
        /** Reducida a iconos en la primera visita. Después manda lo que eligió el usuario. */
        collapsed?: boolean;
        placement?: 'left' | 'right';
        width?: string;
        collapsedWidth?: string;
        /** Por debajo de ese ancho es un cajón. */
        breakpoint?: KoreBreakpoint;
        /** Recordar si está reducida. */
        persist?: boolean;
        /** Marcar sola la entrada de la página actual. */
        smart?: boolean;
        /** Un velo detrás del cajón. */
        overlay?: boolean;
        /** Siempre en iconos: al pasar el ratón se ensancha por encima del contenido. */
        rail?: boolean;
        /** Reducida, se ensancha al pasar el ratón. */
        expandOnHover?: boolean;
        ariaLabel?: string;
        animated?: boolean;
    }>(),
    {
        id: 'main', animated: true,
        collapsible: undefined, collapsed: undefined, persist: undefined, smart: undefined, overlay: undefined, rail: undefined, expandOnHover: undefined,
    },
);

const emit = defineEmits<{
    /** Con `v-model:collapsed`, para seguirla desde fuera. */
    'update:collapsed': [collapsed: boolean];
    open: [];
    close: [];
}>();

defineSlots<{ default?(): unknown; header?(props: { collapsed: boolean }): unknown; footer?(props: { collapsed: boolean }): unknown }>();
defineOptions({ inheritAttrs: false });

const { messages, shell: { sidebar: defaults } } = useKoreConfig();
const attrs = useAttrs();
const side = computed(() => props.placement ?? defaults.placement);
const shell = useShellStore('KoreSidebar');
const nav = useTemplateRef('nav');
const tip = useTemplateRef('tip');
const { id } = props;

const isRail = computed(() => props.rail ?? defaults.rail);
const hoverExpand = computed(() => isRail.value || (props.expandOnHover ?? defaults.expandOnHover));
const breakpoint = computed(() => props.breakpoint ?? defaults.breakpoint);
const persists = computed(() => props.persist ?? defaults.persist);
const hasOverlay = computed(() => props.overlay ?? defaults.overlay);
const sizes = computed(() => ({ width: props.width ?? defaults.width, collapsedWidth: props.collapsedWidth ?? defaults.collapsedWidth }));

// Sin SSR se lee ya la cookie. Al hidratar hay que empezar por lo que pintó el servidor.
const isHydrating = typeof document !== 'undefined' && document.querySelector(`[data-kore-sidebar-id="${id}"]`) !== null;
if (typeof document !== 'undefined' && !isHydrating) shell.refresh();
const canCollapse = computed(() => props.collapsible ?? defaults.collapsible);
// Si ya no se puede reducir, una cookie de antes la dejaría en iconos sin salida.
const remembered = (): boolean | undefined => (persists.value && canCollapse.value ? shell.saved(id) : undefined);

const entry = shell.register(id, {
    options: () => ({
        ...sizes.value,
        placement: side.value,
        breakpoint: breakpoint.value,
        collapsible: canCollapse.value,
        persist: persists.value,
        rail: isRail.value,
        overlay: hasOverlay.value,
    }),
    collapsed: remembered() ?? props.collapsed ?? defaults.collapsed,
    open: false,
    isMobile: false,
});

const isCollapsed = computed(() => isRail.value || entry.collapsed);
const isIconOnly = computed(() => !entry.isMobile && isCollapsed.value && !hoverExpand.value);
const isDrawer = computed(() => entry.isMobile && entry.open);

watch(() => entry.collapsed, (now) => emit('update:collapsed', now));
watch(() => props.collapsed, (now) => {
    if (now !== undefined && now !== entry.collapsed) shell.setCollapsed(id, now);
});

let media: MediaQueryList | null = null;
function onMedia(): void {
    entry.isMobile = media?.matches ?? false;
    // En ancho no hay cajón: hay que soltar la página.
    if (!entry.isMobile) entry.open = false;
}
function watchWidth(): void {
    media?.removeEventListener('change', onMedia);
    // El mismo límite que la hoja de estilos.
    media = window.matchMedia(`(max-width: ${BREAKPOINT_PX[breakpoint.value] - 0.02}px)`);
    media.addEventListener('change', onMedia);
    onMedia();
}
onMounted(() => {
    watchWidth();
    if (readCookie(SIDEBAR_COOKIE) !== null) shell.refresh();
    const saved = remembered();
    if (saved !== undefined) entry.collapsed = saved;
    if (props.collapsed !== undefined && props.collapsed !== entry.collapsed) emit('update:collapsed', entry.collapsed);
});
watch(breakpoint, watchWidth);

// --- El cajón ---

const lockKey = Symbol('kore-sidebar');
let trap: FocusTrap | null = null;
const layer = useLayer((event) => {
    event.preventDefault();
    entry.open = false;
}, 'modal');

function enter(): void {
    emit('open');
    layer.open();
    if (!hasOverlay.value || !nav.value) return;
    lockScroll(lockKey);
    trap = createFocusTrap(nav.value);
    // Entre las que se ven: la actual puede estar en una rama cerrada.
    trap.activate(() => controls().find((el) => el.getAttribute('aria-current') === 'page') ?? controls()[0]);
}

function leave(): void {
    layer.close();
    unlockScroll(lockKey);
    trap?.deactivate();
    trap = null;
}

// Después de pintar: el contenido ya no está `inert` y se le puede devolver el foco.
watch(isDrawer, (now) => {
    if (now) return enter();
    leave();
    emit('close');
}, { flush: 'post' });

onNavigate(() => {
    entry.open = false;
    closeFlyouts();
});

/** Inertia no avisa si la visita reemplaza la entrada del historial, como al pulsar la página actual. */
function onPick(event: MouseEvent): void {
    const link = (event.target as Element).closest<HTMLElement>('[data-kore-nav]');
    if (!link) return;
    if (link.matches('a[href]:not([target="_blank"])') && !(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) entry.open = false;
    // Con el ratón, el foco que se queda en la entrada la dejaría ensanchada.
    if (hoverExpand.value && !entry.isMobile && event.detail > 0) link.blur();
}

// Una página guardada con `KeepAlive` no reserva sitio ni responde al botón.
onActivated(() => {
    if (shell.entries[id] !== entry) shell.restore(id, entry);
});
onDeactivated(() => {
    entry.open = false;
    closeFlyouts();
    shell.unregister(id, entry);
});
onBeforeUnmount(() => {
    media?.removeEventListener('change', onMedia);
    closeFlyouts();
    leave();
    shell.unregister(id, entry);
});

// --- Reducida a iconos: submenús flotantes y nombre de cada icono ---

const flyouts = new Set<Flyout>();
const tipText = shallowRef('');
let tipFloating: FloatingHandle | null = null;

function hideTip(): void {
    tipFloating?.stop();
    tipFloating = null;
    tipText.value = '';
}

async function showTip(anchor: HTMLElement, text: string): Promise<void> {
    hideTip();
    tipText.value = text;
    await nextTick();
    if (tipText.value !== text || !tip.value || !anchor.isConnected) return;
    tipFloating = startFloating(anchor, tip.value, { placement: side.value === 'right' ? 'left' : 'right', offset: 12, onClose: hideTip });
}

function closeFlyouts(): void {
    for (const flyout of [...flyouts]) flyout.close();
    hideTip();
}
watch(isIconOnly, closeFlyouts);

const { url, knowsOrigin } = useCurrentUrl();
provide(KORE_SIDEBAR, {
    url,
    knowsOrigin,
    smart: () => props.smart ?? defaults.smart,
    placement: () => side.value,
    isIconOnly: () => isIconOnly.value,
    flyouts,
    showTip,
    hideTip,
});

// --- Teclado ---

/** Las entradas que se ven. Las de un submenú cerrado siguen en el documento. */
const controls = (): HTMLElement[] =>
    [...(nav.value?.querySelectorAll<HTMLElement>('[data-kore-nav]:not(:disabled, [aria-disabled="true"])') ?? [])].filter((el) => {
        // Reducida, el título de un grupo no se ve ni se puede enfocar.
        if (isIconOnly.value && el.closest('.kore-sidebar-group-header')) return false;
        for (let branch = el.parentElement?.closest<HTMLElement>('.kore-sidebar-submenu'); branch; branch = branch.parentElement?.closest<HTMLElement>('.kore-sidebar-submenu')) {
            const isShown = isIconOnly.value ? branch.hasAttribute('data-flyout') : branch.parentElement?.getAttribute('data-kore-open') === 'true';
            if (!isShown) return false;
        }
        return true;
    });

function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const list = controls();
    const current = document.activeElement as HTMLElement;
    const at = list.indexOf(current);
    // Lo que haya en la cabecera o en el pie conserva sus flechas.
    if (at === -1) return;

    const [forward, back] = side.value === 'right' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const expanded = current.getAttribute('aria-expanded');
    const parent = current.closest('.kore-sidebar-submenu')?.parentElement?.querySelector<HTMLElement>('[data-kore-nav]');
    let next: HTMLElement | null | undefined;

    if (event.key === 'ArrowDown') next = list[at + 1];
    else if (event.key === 'ArrowUp') next = list[at - 1];
    else if (event.key === 'Home') next = list[0];
    else if (event.key === 'End') next = list.at(-1);
    else if (event.key === forward && expanded !== null) {
        if (expanded === 'true') next = list[at + 1];
        else current.click();
    } else if (event.key === back) {
        if (expanded === 'true' && !isIconOnly.value) current.click();
        else next = parent;
    } else return;

    event.preventDefault();
    next?.focus();
}
</script>

<template>
    <!-- El envoltorio une cada barra a su velo: con dos barras, abrir una encendería los dos. -->
    <div class="contents" :data-kore-motion="animated ? undefined : 'off'">
        <nav
            v-bind="attrs"
            :id="`kore-sidebar-${id}`"
            ref="nav"
            class="kore-sidebar"
            :data-kore-sidebar-id="id"
            :data-kore-sidebar="isCollapsed && !entry.isMobile ? 'collapsed' : 'expanded'"
            :data-placement="side"
            :data-breakpoint="breakpoint"
            :data-open="entry.open"
            :data-hover-expand="hoverExpand || undefined"
            :style="{ '--kore-sidebar-width': sizes.width, '--kore-sidebar-width-collapsed': sizes.collapsedWidth }"
            :aria-label="ariaLabel ?? messages.ui.sidebar"
            :inert="(entry.isMobile && !entry.open) || undefined"
            @keydown="onKeydown"
            @click="onPick"
        >
            <div v-if="$slots.header" class="kore-sidebar-header h-16 shrink-0 border-b border-kore-border">
                <slot name="header" :collapsed="isCollapsed && !entry.isMobile" />
            </div>

            <!-- Solo se ve en el cajón: lo enciende la hoja de estilos. -->
            <button
                type="button"
                class="kore-sidebar-close size-8 shrink-0 items-center justify-center rounded-kore-md text-kore-muted-fg kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg pointer-coarse:size-10"
                :class="$slots.header ? 'absolute end-3 top-3 z-10' : 'ms-auto me-3 mt-3'"
                :aria-label="messages.ui.close_nav"
                @click="entry.open = false"
            >
                <X class="size-5" aria-hidden="true" />
            </button>

            <div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-3" @scroll.passive="closeFlyouts">
                <ul role="list" class="space-y-1">
                    <SidebarEntries v-if="items" :items />
                    <slot />
                </ul>
            </div>

            <div v-if="$slots.footer" class="shrink-0 border-t border-kore-border px-3 py-3">
                <ul role="list" class="space-y-1"><slot name="footer" :collapsed="isCollapsed && !entry.isMobile" /></ul>
            </div>

            <!-- Decorativo: cada entrada ya lleva su nombre. -->
            <div ref="tip" aria-hidden="true" class="kore-sidebar-tooltip" :data-show="tipText ? 'true' : undefined">{{ tipText }}</div>
        </nav>
        <div v-if="hasOverlay" class="kore-sidebar-backdrop" aria-hidden="true" @click="entry.open = false" />
    </div>
</template>
