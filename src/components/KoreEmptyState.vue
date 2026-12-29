<script setup lang="ts">
import type { KoreIconSource } from '../config';
import KoreIcon from './KoreIcon.vue';

withDefaults(
    defineProps<{
        title?: string;
        description?: string;
        icon?: KoreIconSource;
        image?: string;
        /** `sm` para un hueco pequeño: una lista, una tarjeta. */
        size?: 'sm' | 'md';
        titleAs?: string;
    }>(),
    { size: 'md', titleAs: 'h3' },
);

defineSlots<{ default?(): unknown; icon?(): unknown; action?(): unknown }>();
</script>

<template>
    <div class="flex flex-col items-center justify-center text-center" :class="size === 'sm' ? 'px-4 py-6' : 'px-6 py-12'">
        <img v-if="image" :src="image" alt="" :class="size === 'sm' ? 'mb-3 size-16' : 'mb-4 size-24'" />
        <div
            v-else-if="icon || $slots.icon"
            class="flex items-center justify-center rounded-kore-lg border border-kore-border bg-kore-surface text-kore-muted-fg shadow-kore-xs"
            :class="size === 'sm' ? 'mb-3 size-9' : 'mb-4 size-11'"
        >
            <slot name="icon"><KoreIcon :name="icon!" :class="size === 'sm' ? 'size-4' : 'size-5'" /></slot>
        </div>
        <component :is="titleAs" v-if="title" class="font-semibold wrap-anywhere text-kore-fg" :class="size === 'sm' ? 'text-sm' : 'text-base'">{{ title }}</component>
        <p v-if="description" class="mt-1 max-w-sm text-sm text-pretty wrap-anywhere text-kore-muted-fg">{{ description }}</p>
        <div v-if="$slots.default" class="mt-2"><slot /></div>
        <div v-if="$slots.action" class="mt-4 flex flex-wrap items-center justify-center gap-2"><slot name="action" /></div>
    </div>
</template>
