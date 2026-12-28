<!-- La silueta de `KoreStats`, con sus dos variantes. -->
<script setup lang="ts">
import { computed } from 'vue';
import { useLook } from '../composables/look';
import { useKoreConfig } from '../config';
import KoreSkeleton from './KoreSkeleton.vue';
import SkeletonFrame from './skeleton/SkeletonFrame.vue';

const props = withDefaults(
    defineProps<{ variant?: 'default' | 'compact'; icon?: boolean; trend?: boolean; bordered?: boolean; shadow?: boolean; padding?: boolean }>(),
    { icon: true, trend: true, bordered: undefined, shadow: undefined, padding: undefined },
);
const { ui } = useKoreConfig();
const compact = computed(() => (props.variant ?? ui.stats.variant) === 'compact');
const bordered = useLook('stats', 'bordered', () => props.bordered, true);
const shadow = useLook('stats', 'shadow', () => props.shadow, true);
const padding = useLook('stats', 'padding', () => props.padding, true);
</script>

<template>
    <SkeletonFrame class="block rounded-kore-lg bg-kore-surface" :class="[bordered && 'border border-kore-border', shadow && 'shadow-kore-sm', padding && (compact ? 'p-4' : 'p-6')]">
        <div v-if="compact" class="flex items-center gap-3">
            <KoreSkeleton v-if="icon" shape="circle" size="2.5rem" rounded="rounded-kore-md" class="shrink-0" />
            <div class="min-w-0 flex-1 space-y-2">
                <KoreSkeleton shape="text" height="0.75rem" width="45%" />
                <KoreSkeleton shape="text" height="1.25rem" width="30%" />
            </div>
            <KoreSkeleton v-if="trend" width="2.5rem" height="0.875rem" class="shrink-0" />
        </div>
        <template v-else>
            <div class="flex items-center justify-between">
                <div class="min-w-0 flex-1 space-y-2">
                    <KoreSkeleton shape="text" height="0.875rem" width="40%" />
                    <KoreSkeleton shape="text" height="1.875rem" width="55%" />
                </div>
                <KoreSkeleton v-if="icon" shape="circle" size="3rem" rounded="rounded-kore-lg" class="ms-4 shrink-0" />
            </div>
            <div v-if="trend" class="mt-2"><KoreSkeleton width="3.5rem" height="0.875rem" /></div>
        </template>
    </SkeletonFrame>
</template>
