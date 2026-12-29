<script setup lang="ts">
import { useId, useTemplateRef } from 'vue';
import { usePopover } from '../composables/popover';
import { panelWidth, useOpenModel, useTrigger } from '../composables/trigger';
import { vShown } from '../composables/shown';
import { useKoreConfig } from '../config';
import type { KorePlacement } from '../utils/floating';
import { focusableWithin } from '../utils/focus-trap';
import KoreButton from './KoreButton.vue';

const props = withDefaults(
    defineProps<{
        /** El texto del botón, si no se pone otro disparador en el slot `trigger`. */
        label?: string;
        title?: string;
        position?: KorePlacement;
        /** Un número son píxeles. */
        width?: 'auto' | 'sm' | 'md' | 'lg' | number | `${number}`;
        /** No se cierra al pulsar fuera. */
        persistent?: boolean;
        disabled?: boolean;
        /** El nombre del panel, si no lleva `title`. */
        ariaLabel?: string;
        padding?: boolean;
        animated?: boolean;
    }>(),
    { position: 'bottom-start', width: 'auto', padding: true, animated: true },
);

const model = defineModel<boolean>('open', { default: false });

defineSlots<{ trigger?(props: { open: boolean }): unknown; default?(props: { close: () => void }): unknown }>();

const { messages } = useKoreConfig();
const id = useId();
const wrapper = useTemplateRef('wrapper');
const panel = useTemplateRef('panel');

const trigger = useTrigger(wrapper, 'dialog', id);
const popover = usePopover({
    anchor: wrapper,
    root: wrapper,
    panel,
    trigger: trigger.control,
    persistent: () => props.persistent,
    enter: () => ((panel.value && focusableWithin(panel.value)[0]) ?? panel.value)?.focus({ preventScroll: true }),
    floating: () => ({ placement: props.position, fixedWidth: panelWidth(props.width), fitHeight: 240 }),
});
const { open, mounted, onTab, z } = popover;
trigger.follow(open);
useOpenModel(model, popover);

const close = (): void => popover.hide(true);

function toggle(): void {
    if (open.value) close();
    else if (!props.disabled && !trigger.isDisabled()) void popover.show();
}

function onTriggerKeydown(event: KeyboardEvent): void {
    if (!trigger.isSelf.value || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    toggle();
}

defineExpose({ show: popover.show, hide: () => popover.hide() });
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
            @click="toggle"
            @keydown="onTriggerKeydown"
        >
            <slot name="trigger" :open><KoreButton variant="outline" color="secondary" :label="label ?? messages.vue.content" :disabled /></slot>
        </div>

        <Teleport v-if="mounted" to="body">
            <div
                v-shown="open"
                :id
                ref="panel"
                data-kore-layer
                role="dialog"
                :aria-labelledby="title && !ariaLabel ? `${id}-title` : undefined"
                :aria-label="ariaLabel ?? (title ? undefined : (label ?? messages.vue.content))"
                tabindex="-1"
                class="kore-pop fixed z-[9999] kore-panel in-data-kore-pointer:**:outline-none! w-max max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-1rem)] overflow-auto text-sm outline-none"
                :class="[padding && 'p-4', width === 'auto' && 'has-[.kore-field]:min-w-64']"
                :style="{ zIndex: z }"
                @keydown.tab="onTab"
            >
                <p v-if="title" :id="`${id}-title`" class="mb-2 font-medium text-kore-fg">{{ title }}</p>
                <slot :close />
            </div>
        </Teleport>
    </div>
</template>
