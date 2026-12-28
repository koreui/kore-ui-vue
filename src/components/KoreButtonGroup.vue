<script setup lang="ts">
import { useKoreConfig } from '../config';

withDefaults(
    defineProps<{
        /** De qué es el grupo. Sin él, un lector solo dice «Acciones». */
        label?: string;
        orientation?: 'horizontal' | 'vertical';
        animated?: boolean;
    }>(),
    { orientation: 'horizontal', animated: true },
);

defineSlots<{ default?(): unknown }>();
const { messages } = useKoreConfig();
</script>

<template>
    <div
        role="group"
        :aria-label="label ?? messages.ui.button_group"
        :data-kore-motion="animated ? undefined : 'off'"
        class="inline-flex [&>*]:rounded-none [&>*:focus-visible]:z-10 [&>*]:relative"
        :class="
            orientation === 'vertical'
                ? 'flex-col [&>*:first-child]:rounded-t-kore-md [&>*:last-child]:rounded-b-kore-md [&>*+*]:-mt-px'
                : '[&>*:first-child]:rounded-s-kore-md [&>*:last-child]:rounded-e-kore-md [&>*+*]:-ms-px'
        "
    >
        <slot />
    </div>
</template>
