<script lang="ts">
export type KoreResultStatus = 'success' | 'info' | 'warning' | 'error' | 403 | 404 | 500 | '403' | '404' | '500';
</script>

<script setup lang="ts">
import { CircleCheck, CircleX, Info, Lock, SearchX, ServerCrash, TriangleAlert } from '@lucide/vue';
import { computed } from 'vue';
import { useKoreConfig, type KoreIconSource } from '../config';
import { TINT } from '../utils/palette';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        status?: KoreResultStatus;
        title?: string;
        description?: string;
        icon?: KoreIconSource;
        titleAs?: string;
    }>(),
    { titleAs: 'h3' },
);

defineSlots<{ default?(): unknown; action?(): unknown }>();

const STATUS = {
    success: [CircleCheck, 'success'], info: [Info, 'info'], warning: [TriangleAlert, 'warning'], error: [CircleX, 'destructive'],
    404: [SearchX, 'muted'], 403: [Lock, 'warning'], 500: [ServerCrash, 'destructive'],
} as const;
const { ui } = useKoreConfig();
const look = computed(() => STATUS[props.status ?? ui.result.status] ?? STATUS.info);
</script>

<template>
    <div class="flex flex-col items-center justify-center px-6 py-12 text-center">
        <div class="mb-4 flex size-16 items-center justify-center rounded-full" :class="TINT[look[1]]"><KoreIcon :name="icon ?? look[0]" class="size-8" /></div>
        <component :is="titleAs" v-if="title" class="text-lg font-semibold text-kore-fg">{{ title }}</component>
        <p v-if="description" class="mt-1 max-w-md text-sm text-kore-muted-fg">{{ description }}</p>
        <div v-if="$slots.default" class="mt-2"><slot /></div>
        <div v-if="$slots.action" class="mt-6 flex flex-wrap items-center justify-center gap-3"><slot name="action" /></div>
    </div>
</template>
