<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, shallowRef, useAttrs, useId, useSlots, watch, type ComponentPublicInstance, type VNode } from 'vue';
import { useLayer } from '../composables/layers';
import { useLinkTag } from '../composables/link';
import { useBranch, useSidebarContext, type KoreSidebarLink } from '../composables/sidebar-context';
import { startFloating, type FloatingHandle } from '../utils/floating';
import { hasContent } from '../utils/nav-active';
import { onPressOutside } from '../utils/press-outside';
import { NodeOutlet } from '../utils/slot-items';
import { linkHref } from '../utils/table-values';
import ItemContent from './sidebar/ItemContent.vue';

const props = withDefaults(defineProps<Omit<KoreSidebarLink, 'onClick'>>(), { active: undefined });

/** Con `v-model:opened`, para seguir el submenú desde fuera. */
const emit = defineEmits<{ 'update:opened': [opened: boolean] }>();
defineSlots<{ default?(): unknown }>();
// La clase va a la fila; lo demás (`@click`, el `method` de Inertia), al enlace.
defineOptions({ inheritAttrs: false });

const context = useSidebarContext('KoreSidebarItem');
const attrs = useAttrs();
const slots = useSlots();
const linkTag = useLinkTag();
const menuId = useId();
/** Dentro de un `v-for`, la `ref` de siempre sería un array. */
const root = shallowRef<HTMLElement | null>(null);
const submenu = shallowRef<HTMLElement | null>(null);
const setRoot = (el: Element | ComponentPublicInstance | null): void => void (root.value = el as HTMLElement | null);
const setSubmenu = (el: Element | ComponentPublicInstance | null): void => void (submenu.value = el as HTMLElement | null);
const branch = useBranch(context, true);

const isOpen = shallowRef(props.opened ?? false);
const isFlyout = shallowRef(false);
const isActive = shallowRef(false);
let wasInside = false;

const control = (): HTMLElement | null => root.value?.querySelector<HTMLElement>('[data-kore-nav]') ?? null;

/** Se llama al pintar: es donde el slot dice qué hay dentro. */
function collect(): { nodes: VNode[] | undefined; hasChildren: boolean; isInside: boolean } {
    const nodes = slots.default?.() as VNode[] | undefined;
    const hasChildren = hasContent(nodes) || Boolean(props.items?.length);
    const isInside = hasChildren && branch.hasActiveChild(nodes, props.items);
    // La rama de la página actual se abre al llegar a ella; cerrarla después es cosa del usuario.
    if (isInside && !wasInside) isOpen.value = true;
    wasInside = isInside;
    isActive.value = branch.isActive(props, isInside);
    return { nodes, hasChildren, isInside };
}

branch.follow(() => isActive.value);
watch(isOpen, (now) => emit('update:opened', now));
watch(() => props.opened, (now) => now !== undefined && (isOpen.value = now));

const link = computed(() => linkHref(props.href));
const tag = computed(() => (link.value ? (props.disabled ? 'a' : linkTag(link.value, props.target)) : 'button'));
const rest = computed(() => {
    const { class: _class, style: _style, ...others } = attrs;
    return others;
});

function onClick(event: MouseEvent): void {
    if (!props.disabled) return;
    event.preventDefault();
    event.stopImmediatePropagation();
}

function onToggle(): void {
    if (props.disabled) return;
    if (context.isIconOnly()) void openFlyout();
    else isOpen.value = !isOpen.value;
}

// --- Reducida a iconos ---

/** Entre el icono y el panel hay un hueco: al cruzarlo, el panel no puede cerrarse. */
const CLOSE_DELAY = 180;
let timer: ReturnType<typeof setTimeout> | undefined;
let floating: FloatingHandle | null = null;
let stopWatching = (): void => {};
/** Escape devuelve el foco al icono, y eso no debe volver a abrirlo. */
let isReturning = false;

const layer = useLayer((event) => {
    event.preventDefault();
    const hadFocus = submenu.value?.contains(document.activeElement);
    closeFlyout();
    if (!hadFocus) return;
    isReturning = true;
    control()?.focus();
    isReturning = false;
});
const flyout = { root: null as unknown as HTMLElement, close: closeFlyout };

function closeOthers(): void {
    for (const other of [...context.flyouts]) if (!other.root.contains(root.value)) other.close();
}

async function openFlyout(): Promise<void> {
    closeOthers();
    context.hideTip();
    if (isFlyout.value || !submenu.value || !root.value) return;
    isFlyout.value = true;
    flyout.root = root.value;
    context.flyouts.add(flyout);
    layer.open();
    stopWatching = onPressOutside(() => [root.value], closeFlyout);
    await nextTick();
    const anchor = control();
    if (!isFlyout.value || !anchor || !submenu.value) return;
    floating = startFloating(anchor, submenu.value, { placement: context.placement() === 'right' ? 'left-start' : 'right-start', offset: 8, overlap: true, onClose: closeFlyout });
}

function closeFlyout(): void {
    clearTimeout(timer);
    if (!isFlyout.value) return;
    isFlyout.value = false;
    // Los que cuelgan de él se quedarían sin sitio.
    for (const other of [...context.flyouts]) if (other !== flyout && root.value?.contains(other.root)) other.close();
    context.flyouts.delete(flyout);
    layer.close();
    stopWatching();
    floating?.stop();
    floating = null;
    // Es el mismo submenú de siempre: al ensanchar la barra tiene que volver a su sitio.
    submenu.value?.removeAttribute('style');
    submenu.value?.removeAttribute('data-kore-motion');
}

function onEnter(event: MouseEvent | FocusEvent): void {
    clearTimeout(timer);
    if (!context.isIconOnly() || isReturning) return;
    if (submenu.value) {
        if (!props.disabled) void openFlyout();
        return;
    }
    closeOthers();
    const anchor = control();
    if (anchor && !branch.isNested && (event.type !== 'focusin' || anchor.matches(':focus-visible'))) context.showTip(anchor, props.label);
}

function onLeave(event: MouseEvent | FocusEvent): void {
    // El foco pasa de una entrada a otra dentro del mismo submenú.
    if (event.type === 'focusout' && root.value?.contains(event.relatedTarget as Node | null)) return;
    clearTimeout(timer);
    if (!submenu.value) context.hideTip();
    else if (isFlyout.value) timer = setTimeout(closeFlyout, CLOSE_DELAY);
}

onBeforeUnmount(() => {
    clearTimeout(timer);
    closeFlyout();
});

const LINK = 'kore-sidebar-link relative w-full rounded-kore-md py-2 text-sm kore-transition kore-focus pointer-coarse:py-2.5';
</script>

<template>
    <template v-for="view in [collect()]" :key="0">
        <li
            :ref="setRoot"
            class="relative"
            :class="attrs.class"
            :style="(attrs.style as string)"
            :data-kore-active="isActive || undefined"
            :data-kore-has-children="view.hasChildren ? '' : undefined"
            :data-kore-open="view.hasChildren ? isOpen : undefined"
            @mouseenter="onEnter"
            @mouseleave="onLeave"
            @focusin="onEnter"
            @focusout="onLeave"
        >
            <template v-if="view.hasChildren">
                <button
                    v-bind="rest"
                    type="button"
                    data-kore-nav
                    :aria-expanded="context.isIconOnly() ? isFlyout : isOpen"
                    :aria-controls="menuId"
                    :disabled="disabled || undefined"
                    :class="[LINK, isActive ? 'font-medium text-kore-primary-text' : 'text-kore-fg', disabled ? 'cursor-not-allowed opacity-50' : 'hover:bg-kore-muted']"
                    @click="onToggle"
                >
                    <ItemContent :label :icon :badge :badge-variant :badge-color :badge-max :active="isActive" />
                    <ChevronRight class="kore-sidebar-chevron kore-sidebar-label size-4 shrink-0 text-kore-muted-fg" aria-hidden="true" />
                </button>
                <div :ref="setSubmenu" class="kore-sidebar-submenu" :class="isFlyout && 'z-10 max-h-[calc(100dvh-1rem)] overflow-y-auto'" :data-flyout="isFlyout ? 'true' : undefined">
                    <div>
                        <ul :id="menuId" role="list" class="ms-4 mt-1 space-y-1 border-l border-kore-border pl-3">
                            <KoreSidebarItem v-for="(item, i) in items" :key="item.href ?? `${item.label}-${i}`" v-bind="item" />
                            <NodeOutlet :nodes="view.nodes" />
                        </ul>
                    </div>
                </div>
            </template>
            <component
                :is="tag"
                v-else
                v-bind="rest"
                data-kore-nav
                :type="tag === 'button' ? 'button' : undefined"
                :href="disabled ? undefined : link"
                :target
                :rel="target === '_blank' ? 'noopener noreferrer' : undefined"
                :aria-current="isActive ? 'page' : undefined"
                :aria-disabled="disabled || undefined"
                :disabled="(tag === 'button' && disabled) || undefined"
                :class="[LINK, isActive ? 'bg-kore-primary/10 font-medium text-kore-primary-text' : ['text-kore-fg', !disabled && 'hover:bg-kore-muted'], disabled && 'cursor-not-allowed opacity-50']"
                @click.capture="onClick"
            >
                <span v-if="isActive" class="absolute inset-y-1 start-0 w-(--kore-sidebar-accent-width) rounded-full bg-kore-primary" aria-hidden="true" />
                <ItemContent :label :icon :badge :badge-variant :badge-color :badge-max :active="isActive" />
            </component>
        </li>
    </template>
</template>
