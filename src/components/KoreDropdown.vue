<script lang="ts">
import type { InjectionKey } from 'vue';

export const KORE_MENU: InjectionKey<{ close: () => void; focus: () => void }> = Symbol('kore-menu');
</script>

<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { provide, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { usePopover } from '../composables/popover';
import { panelWidth, useOpenModel, useTrigger } from '../composables/trigger';
import { vShown } from '../composables/shown';
import { useKoreConfig } from '../config';
import type { KorePlacement } from '../utils/floating';
import { isEditable } from '../utils/focus-trap';
import { createTypeahead } from '../utils/typeahead';
import KoreButton from './KoreButton.vue';

const props = withDefaults(
    defineProps<{
        /** El texto del botón, si no se pone otro disparador en el slot `trigger`. */
        label?: string;
        position?: KorePlacement;
        /** `auto` mide lo que su contenido, y como poco lo que el disparador. Un número son píxeles. */
        width?: 'auto' | 'sm' | 'md' | 'lg' | number | `${number}`;
        maxHeight?: string;
        /** No se cierra al pulsar fuera. */
        persistent?: boolean;
        disabled?: boolean;
        /** El nombre del menú. */
        ariaLabel?: string;
        animated?: boolean;
    }>(),
    { animated: true },
);

const model = defineModel<boolean>('open', { default: false });

defineSlots<{ trigger?(props: { open: boolean }): unknown; default?(props: { close: () => void }): unknown }>();

const { messages, ui } = useKoreConfig();
const panelId = useId();
const wrapper = useTemplateRef('wrapper');
const panel = useTemplateRef('panel');

/** A qué va el foco al abrir. Con el ratón, al menú sin elegir nada: las flechas ya responden. */
let entry: 'first' | 'last' | 'menu' = 'menu';

/** Las que se pueden elegir y se ven: una oculta con CSS no admite foco. */
const items = (): HTMLElement[] =>
    [...(panel.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled], [aria-disabled="true"])') ?? [])].filter((item) => item.offsetParent !== null);

const trigger = useTrigger(wrapper, 'menu', panelId);
const popover = usePopover({
    anchor: wrapper,
    root: wrapper,
    panel,
    trigger: trigger.control,
    persistent: () => props.persistent,
    enter() {
        const item = entry === 'menu' ? undefined : items().at(entry === 'first' ? 0 : -1);
        (item ?? panel.value)?.focus({ preventScroll: true });
        // Sin colocar todavía, que el navegador lo trajera a la vista movería la página.
        if (item && panel.value) panel.value.scrollTop = item.offsetTop + item.offsetHeight - panel.value.clientHeight;
    },
    onHidden: () => (entry = 'menu'),
    floating() {
        const fixedWidth = panelWidth(props.width ?? ui.dropdown.width);
        return { placement: props.position ?? ui.dropdown.position, fixedWidth, minWidth: !fixedWidth };
    },
});
const { open, mounted, z } = popover;
trigger.follow(open);
/** Con un disparador propio, el menú se llama como él. */
const triggerName = shallowRef('');
watch(open, (isOpen) => {
    const { value: control } = trigger.control;
    if (isOpen) triggerName.value = (control?.getAttribute('aria-label') ?? control?.textContent ?? '').replace(/\s+/g, ' ').trim();
}, { flush: 'sync' });
useOpenModel(model, popover);

const close = (): void => popover.hide(true);
provide(KORE_MENU, { close, focus: () => open.value && panel.value?.focus({ preventScroll: true }) });

function openAt(where: typeof entry): void {
    if (props.disabled || trigger.isDisabled()) return;
    entry = where;
    void popover.show();
}

function onClick(event: MouseEvent): void {
    // Un clic sin pulsaciones lo ha hecho el teclado.
    if (open.value) close();
    else openAt(event.detail === 0 ? 'first' : 'menu');
}

function onTriggerKeydown(event: KeyboardEvent): void {
    const isOwn = trigger.isSelf.value && (event.key === 'Enter' || event.key === ' ');
    if (!isOwn && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (isOwn && open.value) close();
    else openAt(event.key === 'ArrowUp' ? 'last' : 'first');
}

const search = createTypeahead();

function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Tab') return popover.onTab(event);
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const isVertical = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    // Desde un buscador puesto en el menú, las flechas pasan a las opciones.
    if (isEditable(event.target as Element) && !(isVertical && (event.target as Element).matches('input:not([type]), input[type="text"], input[type="search"]'))) return;
    const list = items();
    const at = list.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;

    if (event.key === 'ArrowDown') next = list[(at + 1) % list.length];
    else if (event.key === 'ArrowUp') next = list.at(at <= 0 ? -1 : at - 1);
    else if (event.key === 'Home') next = list[0];
    else if (event.key === 'End') next = list.at(-1);
    else if (event.key === ' ' && at !== -1 && !search.isActive()) {
        // Un enlace solo responde a Intro.
        event.preventDefault();
        return list[at]!.click();
    } else if (event.key.length === 1 && (event.key !== ' ' || search.isActive())) next = list[search(event.key, list.map((item) => item.textContent ?? ''), at)];
    else return;

    event.preventDefault();
    next?.focus();
}

/** Que el ratón y las flechas señalen lo mismo. */
function onPointermove(event: PointerEvent): void {
    const active = document.activeElement;
    if (event.pointerType !== 'mouse' || (isEditable(active) && panel.value?.contains(active))) return;
    const item = items().find((el) => el.contains(event.target as Node));
    if ((item ?? panel.value) !== active) (item ?? panel.value)?.focus({ preventScroll: true });
}

defineExpose({ show: () => openAt('first'), hide: () => popover.hide() });
</script>

<template>
    <div class="relative inline-flex" :data-kore-motion="animated ? undefined : 'off'">
        <div
            ref="wrapper"
            class="inline-flex"
            :class="trigger.isSelf.value && 'cursor-pointer rounded-kore-md kore-focus'"
            :role="trigger.isSelf.value ? 'button' : undefined"
            :tabindex="trigger.isSelf.value ? 0 : undefined"
            :aria-disabled="(trigger.isSelf.value && disabled) || undefined"
            @click="onClick"
            @keydown="onTriggerKeydown"
        >
            <slot name="trigger" :open><KoreButton variant="outline" color="secondary" :label="label ?? messages.ui.menu" :icon-right="ChevronDown" :disabled /></slot>
        </div>

        <Teleport v-if="mounted" to="body">
            <div
                v-shown="open"
                :id="panelId"
                ref="panel"
                data-kore-layer
                role="menu"
                aria-orientation="vertical"
                :aria-label="ariaLabel ?? label ?? (triggerName || messages.ui.menu)"
                tabindex="-1"
                class="kore-pop fixed z-[9999] kore-panel w-max overflow-y-auto p-1 outline-none"
                :class="panelWidth(width ?? ui.dropdown.width) ? 'max-w-[calc(100vw-1rem)]' : 'max-w-[min(24rem,calc(100vw-1rem))]'"
                :style="{ zIndex: z, maxHeight: `min(${maxHeight ?? '18rem'}, calc(100dvh - 1rem))` }"
                @keydown="onKeydown"
                @pointermove="onPointermove"
            >
                <slot :close />
            </div>
        </Teleport>
    </div>
</template>
