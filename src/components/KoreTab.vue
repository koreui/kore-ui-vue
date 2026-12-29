<script lang="ts">
import type { InjectionKey, ShallowRef } from 'vue';

export type KoreTabId = string | number;

export const KORE_TAB: InjectionKey<{ base: string; current: Readonly<ShallowRef<string | null>>; reveal: (key: string) => void }> = Symbol('kore-tab');
</script>

<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, provide, reactive, shallowRef, useId, useSlots, watch, type ComponentPublicInstance, type VNode } from 'vue';
import { domId } from '../composables/lazy-panel';
import { useKoreConfig, type KoreIconSource } from '../config';
import { focusableWithin } from '../utils/focus-trap';
import { isOn, NodeOutlet, slotItems, type SlotItem } from '../utils/slot-items';
import KoreIcon from './KoreIcon.vue';
import KoreTabItem from './KoreTabItem.vue';

const props = withDefaults(
    defineProps<{
        variant?: 'line' | 'pill' | 'enclosed';
        orientation?: 'horizontal' | 'vertical';
        /** Las pestañas se reparten todo el ancho. */
        block?: boolean;
        /** `manual`: las flechas solo mueven el foco, y se elige con Intro. */
        activation?: 'auto' | 'manual';
        /** Se llama antes de cerrar una pestaña. Si devuelve `false`, sigue abierta. */
        beforeClose?(id: KoreTabId): unknown;
        /** El nombre de la lista de pestañas. */
        ariaLabel?: string;
        animated?: boolean;
    }>(),
    { orientation: 'horizontal', activation: 'auto', animated: true },
);

/** El `id` de la pestaña elegida. Sin él, la primera que se pueda elegir. */
const model = defineModel<KoreTabId | null>();
const emit = defineEmits<{ close: [id: KoreTabId] }>();
defineSlots<{ default?(): unknown; actions?(): unknown; /** Cuando no queda ninguna pestaña. */ empty?(): unknown }>();

const { messages, ui } = useKoreConfig();
const slots = useSlots();
const base = useId();
/** Dentro de un `v-for`, la `ref` de siempre sería un array. */
const list = shallowRef<HTMLElement | null>(null);
const setList = (el: Element | ComponentPublicInstance | null): void => void (list.value = el as HTMLElement | null);
const actions = shallowRef<HTMLElement | null>(null);
const setActions = (el: Element | ComponentPublicInstance | null): void => void (actions.value = el as HTMLElement | null);
const variant = computed(() => props.variant ?? ui.tab.variant);
const isVertical = computed(() => props.orientation === 'vertical');

/** Las cerradas aquí: quien las puso en el slot puede tardar en quitarlas, o no hacerlo. */
const closed = reactive(new Set<string>());
const current = shallowRef<string | null>(null);
provide(KORE_TAB, { base, current, reveal: (key) => tabs.filter((tab) => tab.key === key).forEach(select) });

let tabs: SlotItem[] = [];
let present = new Set<string>();
const isEnabled = (tab: SlotItem): boolean => !isOn(tab.props.disabled);

/** La que se abre sin que nadie la elija. Se recuerda: que otra se habilite no la cambia. */
let initial: string | null = null;

/** Se llama al pintar: ahí es donde el slot dice qué pestañas hay. */
function collect(): { tabs: SlotItem[]; nodes: VNode[]; stop: string | null } {
    const found = slotItems(slots.default?.() as VNode[] | undefined, KoreTabItem);
    present = new Set(found.items.map((tab) => tab.key));
    tabs = found.items.filter((tab) => !closed.has(tab.key));
    const picked = tabs.find((tab) => tab.key === String(model.value ?? ''));
    const chosen = picked ?? tabs.find((tab) => tab.key === initial) ?? tabs.find(isEnabled);
    current.value = chosen?.key ?? null;
    initial = picked ? null : current.value;
    // Si la elegida se deshabilita, el tabulador entra por la primera que se pueda pulsar.
    const stop = (chosen && isEnabled(chosen) ? chosen : tabs.find(isEnabled))?.key ?? null;
    return { tabs, stop, nodes: found.nodes.filter((node) => node.type !== KoreTabItem || !closed.has(String(node.key))) };
}

const buttonOf = (key: string | null): HTMLElement | null => (key === null ? null : document.getElementById(domId(base, 'tab', key)));

function select(tab: SlotItem): void {
    if (isEnabled(tab) && tab.key !== current.value) model.value = tab.id;
}

const closing = new Set<string>();

async function close(tab: SlotItem): Promise<void> {
    if (closing.has(tab.key)) return;
    closing.add(tab.key);
    try {
        if (props.beforeClose && (await props.beforeClose(tab.id)) === false) return;
    } finally {
        closing.delete(tab.key);
    }
    const at = tabs.findIndex((other) => other.key === tab.key);
    if (at === -1) return;
    const hadFocus = list.value?.contains(document.activeElement) || document.activeElement === document.body;
    // La de al lado: primero la siguiente, y si no hay, la anterior.
    if (current.value === tab.key) model.value = (tabs.slice(at + 1).find(isEnabled) ?? tabs.slice(0, at).reverse().find(isEnabled))?.id ?? null;
    closed.add(tab.key);
    emit('close', tab.id);
    await nextTick();
    // Cerrada la última, a lo que haya al lado: el botón de «nueva pestaña».
    if (hadFocus) (buttonOf(current.value) ?? (actions.value && focusableWithin(actions.value)[0]))?.focus();
}

function onKeydown(event: KeyboardEvent): Promise<void> | undefined {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const enabled = tabs.filter(isEnabled);
    const focused = tabs.find((tab) => buttonOf(tab.key) === document.activeElement);
    if (!focused || enabled.length === 0) return;
    if (event.key === 'Delete' && isOn(focused.props.closeable)) {
        event.preventDefault();
        // Se devuelve: si `beforeClose` falla, lo recoge el `errorHandler` de la aplicación.
        return close(focused);
    }

    const isRtl = getComputedStyle(list.value!).direction === 'rtl';
    const [forward, back] = isVertical.value ? ['ArrowDown', 'ArrowUp'] : isRtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const at = enabled.indexOf(focused);
    const next =
        event.key === forward ? enabled[(at + 1) % enabled.length]
        : event.key === back ? enabled.at(at <= 0 ? -1 : at - 1)
        : event.key === 'Home' ? enabled[0]
        : event.key === 'End' ? enabled.at(-1)
        : undefined;
    if (!next) return;
    event.preventDefault();
    if (props.activation === 'auto') select(next);
    buttonOf(next.key)?.focus();
}

/** La posición la leen los estilos de `.kore-tab-indicator`. Sin medidas (dentro de algo oculto) se esconde. */
const indicator = shallowRef<Record<string, string> | null>(null);
/** Se enciende un fotograma después de colocarlo: la primera vez aparece en su sitio, sin deslizarse. */
const isReady = shallowRef(false);
let lastShown: string | null = null;

function place(): void {
    const box = buttonOf(current.value)?.parentElement;
    if (!box || !list.value || box.offsetWidth === 0) {
        if (indicator.value) indicator.value = null;
        isReady.value = false;
        lastShown = null;
        return;
    }
    const next = { '--kore-tab-x': `${box.offsetLeft}px`, '--kore-tab-y': `${box.offsetTop}px`, '--kore-tab-w': `${box.offsetWidth}px`, '--kore-tab-h': `${box.offsetHeight}px` };
    if (JSON.stringify(next) !== JSON.stringify(indicator.value)) indicator.value = next;
    if (!isReady.value) requestAnimationFrame(() => (isReady.value = indicator.value !== null));
    if (lastShown !== current.value) reveal(box);
    lastShown = current.value;
}

/** Trae la pestaña a la vista moviendo solo la lista, no la página. */
function reveal(box: HTMLElement): void {
    const { scrollLeft, clientWidth } = list.value!;
    if (box.offsetLeft < scrollLeft) list.value!.scrollLeft = box.offsetLeft;
    else if (box.offsetLeft + box.offsetWidth > scrollLeft + clientWidth) list.value!.scrollLeft = box.offsetLeft + box.offsetWidth - clientWidth;
}

let observer: ResizeObserver | undefined;
let observed = new WeakSet<Element>();
/** También cada pestaña: su slot, o una fuente que llega tarde, la ensanchan sin repintar esto. */
function observe(): void {
    for (const el of [list.value!, ...list.value!.children]) {
        if (observed.has(el)) continue;
        observed.add(el);
        observer?.observe(el);
    }
}
onMounted(() => {
    place();
    if (typeof ResizeObserver === 'undefined') return;
    observer = new ResizeObserver(place);
    observe();
});
onUpdated(() => {
    place();
    observe();
    // Ya no está en el slot: si vuelve, se enseña.
    for (const key of closed) if (!present.has(key)) closed.delete(key);
});
onBeforeUnmount(() => observer?.disconnect());
// Elegir desde fuera una pestaña cerrada la vuelve a abrir.
watch(model, (id) => closed.delete(String(id)), { flush: 'sync' });
</script>

<template>
    <div class="flex" :class="isVertical ? 'flex-row' : 'flex-col'" :data-kore-motion="animated ? undefined : 'off'">
        <template v-for="found in [collect()]" :key="0">
            <div
                class="shrink-0"
                :class="[
                    // Con `minmax(0, 1fr)` la lista se desplaza en vez de ensanchar a su contenedor, y sigue midiendo lo suyo en una fila flex.
                    isVertical ? 'flex flex-col' : 'grid grid-cols-[minmax(0,1fr)_auto] items-center',
                    variant === 'line' ? (isVertical ? 'border-l border-kore-border' : 'border-b border-kore-border') : 'bg-kore-muted p-1',
                    variant === 'pill' && 'rounded-kore-lg',
                    variant === 'enclosed' && (isVertical ? 'rounded-l-kore-lg' : 'rounded-t-kore-lg'),
                ]"
            >
                <div
                    :ref="setList"
                    role="tablist"
                    :aria-orientation="orientation"
                    :aria-label
                    class="relative flex min-w-0"
                    :class="[isVertical ? 'flex-col' : 'overflow-x-auto [scrollbar-width:none]', variant !== 'line' && 'gap-1']"
                    @keydown="onKeydown"
                >
                    <span
                        aria-hidden="true"
                        class="kore-tab-indicator"
                        :data-variant="variant === 'line' ? 'line' : 'pill'"
                        :data-orientation="orientation"
                        :data-ready="isReady ? '' : undefined"
                        :style="indicator ?? undefined"
                    />
                    <div v-for="tab in found.tabs" :key="tab.key" role="presentation" class="relative z-10 flex shrink-0 items-center" :class="block && !isVertical && 'flex-1'">
                        <button
                            :id="domId(base, 'tab', tab.key)"
                            type="button"
                            role="tab"
                            :aria-selected="tab.key === current"
                            :aria-controls="domId(base, 'panel', tab.key)"
                            :aria-keyshortcuts="isOn(tab.props.closeable) ? 'Delete' : undefined"
                            :disabled="!isEnabled(tab)"
                            :tabindex="tab.key === found.stop ? 0 : -1"
                            class="flex flex-1 items-center gap-2 text-sm font-medium whitespace-nowrap kore-transition disabled:cursor-not-allowed disabled:opacity-50"
                            :class="[
                                tab.key === current ? (variant === 'line' ? 'text-kore-primary-text' : 'text-kore-fg') : 'text-kore-muted-fg enabled:hover:text-kore-fg',
                                variant === 'line' ? 'px-3.5 py-2.5 kore-focus-inset' : 'rounded-kore-md px-3 py-1.5 kore-focus-inset',
                                block && !isVertical && 'justify-center',
                            ]"
                            @click="select(tab)"
                            @auxclick="$event.button === 1 && isOn(tab.props.closeable) && ($event.preventDefault(), close(tab))"
                        >
                            <KoreIcon v-if="tab.props.icon" :name="(tab.props.icon as KoreIconSource)" size="md" class="shrink-0" />
                            <NodeOutlet v-if="tab.slots.label" :nodes="tab.slots.label({ active: tab.key === current })" />
                            <template v-else>{{ tab.props.label ?? tab.id }}</template>
                            <span
                                v-if="tab.props.badge !== undefined && tab.props.badge !== null && tab.props.badge !== ''"
                                class="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-kore-primary/10 px-1 text-[10px] font-semibold text-kore-primary-text"
                            >{{ tab.props.badge }}</span>
                        </button>
                        <button
                            v-if="isOn(tab.props.closeable)"
                            type="button"
                            tabindex="-1"
                            :aria-label="`${messages.ui.close_tab}: ${tab.props.label ?? tab.id}`"
                            class="rounded-kore-sm p-0.5 kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg pointer-coarse:p-1.5"
                            :class="[variant === 'line' ? '-ml-0.5 mr-3.5' : '-ml-1.5 mr-1.5', tab.key === current && variant === 'line' ? 'text-kore-primary-text' : 'text-kore-muted-fg']"
                            @click="close(tab)"
                        >
                            <X class="size-3" aria-hidden="true" />
                        </button>
                    </div>
                </div>
                <div v-if="$slots.actions" :ref="setActions" class="flex shrink-0 items-center gap-1" :class="isVertical ? 'pt-1' : 'pl-1'"><slot name="actions" /></div>
            </div>

            <div
                class="min-w-0 flex-1"
                :class="variant === 'enclosed' ? ['border border-kore-border p-4', isVertical ? 'rounded-r-kore-lg border-l-0' : 'rounded-b-kore-lg border-t-0'] : isVertical ? 'pl-4' : 'pt-4'"
            >
                <NodeOutlet :nodes="found.nodes" />
                <slot v-if="found.tabs.length === 0" name="empty" />
            </div>
        </template>
    </div>
</template>
