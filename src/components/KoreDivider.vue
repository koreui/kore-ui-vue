<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig, type KoreIconSource } from '../config';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        label?: string;
        icon?: KoreIconSource;
        align?: 'left' | 'center' | 'right';
        orientation?: 'horizontal' | 'vertical';
        type?: 'solid' | 'dashed' | 'dotted';
    }>(),
    { align: 'center', orientation: 'horizontal' },
);

defineSlots<{ default?(): unknown }>();

const { ui } = useKoreConfig();
const line = computed(() => ({ solid: 'border-solid', dashed: 'border-dashed', dotted: 'border-dotted' })[props.type ?? ui.divider.type]);
</script>

<template>
    <div v-if="orientation === 'vertical'" role="separator" aria-orientation="vertical" class="self-stretch border-s border-kore-border" :class="line" />
    <div v-else-if="label || icon || $slots.default" role="separator" aria-orientation="horizontal" :aria-label="label" class="flex w-full items-center gap-3">
        <div class="border-t border-kore-border" :class="[line, align === 'left' ? 'w-[5%] shrink-0' : 'flex-1']" />
        <span class="flex min-w-0 items-center gap-1.5 text-sm wrap-anywhere text-kore-muted-fg">
            <KoreIcon v-if="icon" :name="icon" class="size-4 shrink-0" />
            <template v-if="label">{{ label }}</template>
            <slot />
        </span>
        <div class="border-t border-kore-border" :class="[line, align === 'right' ? 'w-[5%] shrink-0' : 'flex-1']" />
    </div>
    <div v-else role="separator" aria-orientation="horizontal" class="w-full border-t border-kore-border" :class="line" />
</template>
