<!-- La silueta de una `KoreCard`, con su mismo marco: nada salta al llegar los datos. -->
<script setup lang="ts">
import { useLook } from '../composables/look';
import KoreSkeleton from './KoreSkeleton.vue';
import SkeletonFrame from './skeleton/SkeletonFrame.vue';

const props = withDefaults(
    defineProps<{
        lines?: number;
        image?: boolean;
        imagePosition?: 'top' | 'left' | 'bottom';
        header?: boolean;
        footer?: boolean;
        bordered?: boolean;
        shadow?: boolean;
        padding?: boolean;
    }>(),
    { lines: 3, imagePosition: 'top', header: true, bordered: undefined, shadow: undefined, padding: undefined },
);
const bordered = useLook('card', 'bordered', () => props.bordered, true);
const shadow = useLook('card', 'shadow', () => props.shadow, true);
const padding = useLook('card', 'padding', () => props.padding, true);
</script>

<template>
    <SkeletonFrame
        class="relative overflow-hidden rounded-kore-lg bg-kore-surface"
        :class="[bordered && 'border border-kore-border', shadow && 'shadow-kore-sm', image && imagePosition === 'left' && 'flex']"
    >
        <KoreSkeleton v-if="image && imagePosition === 'left'" rounded="rounded-none" width="12rem" height="auto" class="shrink-0 self-stretch" />
        <KoreSkeleton v-else-if="image && imagePosition === 'top'" rounded="rounded-none" height="10rem" />
        <div class="min-w-0 flex-1">
            <div v-if="header" class="border-b border-kore-border" :class="padding ? 'px-6 py-4' : 'px-4 py-3'"><KoreSkeleton shape="text" height="1.25rem" width="40%" /></div>
            <div class="space-y-3" :class="padding ? 'px-6 py-4' : 'px-4 py-3'">
                <KoreSkeleton v-for="i in Math.max(1, lines)" :key="i" shape="text" height="0.875rem" :width="i === lines && lines > 1 ? '60%' : '100%'" />
            </div>
            <div v-if="footer" class="flex justify-end gap-2 border-t border-kore-border" :class="padding ? 'px-6 py-4' : 'px-4 py-3'"><KoreSkeleton width="5rem" height="2rem" /></div>
        </div>
        <KoreSkeleton v-if="image && imagePosition === 'bottom'" rounded="rounded-none" height="10rem" />
    </SkeletonFrame>
</template>
