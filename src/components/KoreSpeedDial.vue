<script lang="ts">
import type { KoreColor, KoreIconSource } from '../config';

export interface KoreSpeedDialItem {
    label: string;
    icon: KoreIconSource;
    href?: string;
    target?: string;
    color?: KoreColor;
    disabled?: boolean;
    onClick?: (event: MouseEvent) => unknown;
}
</script>

<script setup lang="ts">
import { Plus } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from 'vue';
import { useLayer } from '../composables/layers';
import { useLinkTag } from '../composables/link';
import { onNavigate } from '../composables/navigation';
import { vShown } from '../composables/shown';
import { useKoreConfig, type KoreSize } from '../config';
import { onPressOutside } from '../utils/press-outside';
import { safeHref } from '../utils/table-values';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        items?: readonly KoreSpeedDialItem[];
        icon?: KoreIconSource;
        /** Hacia dónde salen las acciones. En las esquinas de arriba, de fábrica hacia abajo. */
        direction?: 'up' | 'down' | 'left' | 'right';
        /** Fijo en una esquina de la pantalla. Sin ella, donde esté escrito. */
        position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
        color?: KoreColor;
        size?: KoreSize;
        /** Los nombres siempre a la vista, y no solo al pasar el ratón. */
        labels?: boolean;
        disabled?: boolean;
        ariaLabel?: string;
        animated?: boolean;
    }>(),
    { items: () => [], color: 'primary', animated: true },
);

const open = defineModel<boolean>('open', { default: false });

const { messages, ui } = useKoreConfig();
const linkTag = useLinkTag();
const menuId = useId();
const root = useTemplateRef('root');
const button = useTemplateRef('button');
const menu = useTemplateRef('menu');

const POSITION = {
    'bottom-right': 'fixed right-6 bottom-6 z-40', 'bottom-left': 'fixed bottom-6 left-6 z-40', 'top-right': 'fixed top-6 right-6 z-40', 'top-left': 'fixed top-6 left-6 z-40',
};
/** Fuera del flujo: al salir no mueven el botón, y un doble clic no cae en una acción. */
const PLACE = {
    up: 'inset-x-0 bottom-full justify-center pb-2', down: 'inset-x-0 top-full justify-center pt-2',
    left: 'inset-y-0 right-full items-center pr-2', right: 'inset-y-0 left-full items-center pl-2',
};
/** Las acciones suelen venir de los datos: una dirección que ejecute código se queda sin enlace. */
const actions = computed(() => props.items.map((item) => ({ ...item, href: safeHref(item.href) })));
const DIRECTION = { up: 'flex-col-reverse', down: 'flex-col', left: 'flex-row-reverse', right: 'flex-row' };
const SIZES = {
    sm: { main: 'size-10 pointer-coarse:size-12', mainIcon: 'size-4', item: 'size-8 pointer-coarse:size-11', itemIcon: 'sm' as const },
    md: { main: 'size-14', mainIcon: 'size-6', item: 'size-10 pointer-coarse:size-11', itemIcon: 'md' as const },
    lg: { main: 'size-16', mainIcon: 'size-7', item: 'size-12', itemIcon: 'lg' as const },
};
const COLORS: Record<KoreColor, string> = {
    primary: 'bg-kore-primary text-kore-primary-fg enabled:hover:bg-kore-primary-hover', secondary: 'bg-kore-secondary text-kore-secondary-fg enabled:hover:bg-kore-secondary/80',
    success: 'bg-kore-success text-kore-success-fg enabled:hover:bg-kore-success-hover', warning: 'bg-kore-warning text-kore-warning-fg enabled:hover:bg-kore-warning-hover',
    destructive: 'bg-kore-destructive text-kore-destructive-fg enabled:hover:bg-kore-destructive-hover', info: 'bg-kore-info text-kore-info-fg enabled:hover:bg-kore-info-hover',
};
const TEXT: Record<KoreColor, string> = {
    primary: 'text-kore-primary-text', secondary: 'text-kore-surface-fg', success: 'text-kore-success-text', warning: 'text-kore-warning-text',
    destructive: 'text-kore-destructive-text', info: 'text-kore-info-text',
};

const toward = computed(() => props.direction ?? (props.position?.startsWith('top') && ui.speedDial.direction === 'up' ? 'down' : ui.speedDial.direction));
const size = computed(() => SIZES[props.size ?? ui.speedDial.size]);
const isColumn = computed(() => toward.value === 'up' || toward.value === 'down');
/** El nombre va hacia dentro de la pantalla. */
const labelSide = computed(() => (!isColumn.value ? 'bottom-full left-1/2 mb-2 -translate-x-1/2' : props.position?.endsWith('left') ? 'top-1/2 left-full ml-2 -translate-y-1/2' : 'top-1/2 right-full mr-2 -translate-y-1/2'));

const layer = useLayer((event) => {
    event.preventDefault();
    close(true);
});
let stopWatching = (): void => {};

function close(returnFocus = false): void {
    open.value = false;
    if (returnFocus) button.value?.focus();
}
function follow(): void {
    stopWatching();
    if (!open.value) return layer.close();
    layer.open();
    stopWatching = onPressOutside(() => [root.value], () => close());
}
watch(open, follow, { flush: 'post' });
onMounted(() => open.value && follow());
onNavigate(() => close());
onBeforeUnmount(() => {
    layer.close();
    stopWatching();
});

const controls = (): HTMLElement[] => [...(menu.value?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled], [aria-disabled="true"])') ?? [])];

async function focusFirst(attempts = 5): Promise<void> {
    await nextTick();
    controls()[0]?.focus();
    // Al volver a enseñarse, `allow-discrete` lo deja un fotograma sin poder enfocarse.
    if (attempts > 0 && open.value && !menu.value?.contains(document.activeElement)) requestAnimationFrame(() => void focusFirst(attempts - 1));
}

function onToggle(event: MouseEvent): void {
    open.value = !open.value;
    // Un clic sin pulsaciones lo ha hecho el teclado.
    if (open.value && event.detail === 0) void focusFirst();
}

const FORWARD = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const BACK = { up: 'ArrowDown', down: 'ArrowUp', left: 'ArrowRight', right: 'ArrowLeft' };

function onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const list = controls();
    const at = list.indexOf(document.activeElement as HTMLElement);
    if (at === -1) {
        if (event.key !== FORWARD[toward.value] || props.disabled) return;
        event.preventDefault();
        open.value = true;
        return void focusFirst();
    }
    if (event.key === 'Tab') return close(true);
    if (event.key === ' ') {
        // Un enlace solo responde a Intro.
        event.preventDefault();
        return list[at]!.click();
    }
    const next =
        event.key === FORWARD[toward.value] ? list[(at + 1) % list.length]
        : event.key === BACK[toward.value] ? list.at(at - 1)
        : event.key === 'Home' ? list[0]
        : event.key === 'End' ? list.at(-1)
        : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
}

function choose(event: MouseEvent, item: KoreSpeedDialItem): void {
    if (item.disabled) return event.preventDefault();
    // Antes de ejecutarla: si abre un modal, el foco volverá al botón y no a una acción que ya no se ve.
    close(menu.value?.contains(document.activeElement));
    item.onClick?.(event);
}
</script>

<template>
    <div ref="root" class="inline-flex" :class="position ? POSITION[position] : 'relative'" :data-kore-motion="animated ? undefined : 'off'" @keydown="onKeydown">
        <div class="relative flex">
            <button
                ref="button"
                type="button"
                aria-haspopup="menu"
                :aria-expanded="open"
                :aria-controls="open ? menuId : undefined"
                :aria-label="ariaLabel ?? messages.ui.speed_dial"
                :disabled="disabled || undefined"
                class="inline-flex shrink-0 items-center justify-center rounded-full shadow-kore-lg kore-transition-base kore-focus disabled:cursor-not-allowed disabled:opacity-50"
                :class="[size.main, COLORS[color]]"
                @click="onToggle"
            >
                <!-- La talla más pequeña: así manda la de la clase. -->
                <KoreIcon size="xs" :name="icon ?? ui.speedDial.icon ?? Plus" class="kore-transition-base" :class="[size.mainIcon, open && 'rotate-45']" />
            </button>

            <div class="absolute z-20 flex" :class="[PLACE[toward], !open && 'pointer-events-none']">
            <div v-shown="open" :id="menuId" ref="menu" role="menu" :aria-orientation="isColumn ? 'vertical' : 'horizontal'" :aria-label="ariaLabel ?? messages.ui.speed_dial" class="kore-pop flex w-max items-center gap-2" :class="DIRECTION[toward]">
                <div v-for="(item, i) in actions" :key="`${item.label}-${i}`" class="group relative" :class="labels && !isColumn && 'flex flex-col items-center'" role="none">
                    <component
                        :is="item.href && !item.disabled ? linkTag(item.href, item.target) : item.href ? 'a' : 'button'"
                        role="menuitem"
                        tabindex="-1"
                        :type="item.href ? undefined : 'button'"
                        :href="item.disabled ? undefined : item.href"
                        :target="item.target"
                        :rel="item.target === '_blank' ? 'noopener noreferrer' : undefined"
                        :disabled="(!item.href && item.disabled) || undefined"
                        :aria-disabled="item.disabled || undefined"
                        :aria-label="item.label"
                        class="inline-flex items-center justify-center rounded-full border border-kore-border bg-kore-surface shadow-kore-md kore-transition kore-focus"
                        :class="[size.item, TEXT[item.color ?? 'secondary'], item.disabled ? 'cursor-not-allowed opacity-50' : 'hover:bg-kore-accent']"
                        @click="choose($event, item)"
                    >
                        <KoreIcon :name="item.icon" :size="size.itemIcon" />
                    </component>
                    <!-- En fila, cada acción ocupa lo que su nombre: si no, se pisarían. -->
                    <span v-if="labels && !isColumn" aria-hidden="true" class="invisible h-0 px-2 text-xs font-medium whitespace-nowrap">{{ item.label }}</span>
                    <span
                        aria-hidden="true"
                        class="pointer-events-none absolute z-10 rounded-kore-md bg-kore-fg px-2 py-1 text-xs font-medium whitespace-nowrap text-kore-bg kore-transition"
                        :class="[labelSide, !labels && 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100']"
                    >{{ item.label }}</span>
                </div>
            </div>
            </div>
        </div>
    </div>
</template>
