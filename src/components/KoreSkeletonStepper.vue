<!-- La silueta de un `KoreStepper`: los círculos, sus conectores y el panel del paso activo. -->
<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig } from '../config';
import KoreSkeleton from './KoreSkeleton.vue';
import SkeletonFrame from './skeleton/SkeletonFrame.vue';

const props = withDefaults(
    defineProps<{ steps?: number; variant?: 'horizontal' | 'vertical' | 'compact'; panel?: boolean; lines?: number }>(),
    { steps: 3, panel: true, lines: 3 },
);
const { ui } = useKoreConfig();
const variant = computed(() => props.variant ?? ui.stepper.variant);
const count = computed(() => Math.max(1, Math.floor(props.steps)));
</script>

<template>
    <SkeletonFrame class="w-full">
        <div v-if="variant === 'vertical'" class="mb-4 space-y-1">
            <div v-for="i in count" :key="i" class="flex items-stretch">
                <div class="flex shrink-0 flex-col items-center">
                    <KoreSkeleton shape="circle" size="2rem" />
                    <KoreSkeleton v-if="i < count" width="2px" height="2rem" class="my-1" />
                </div>
                <div class="ml-3 min-w-0 flex-1 pt-1.5"><KoreSkeleton shape="text" height="0.875rem" width="35%" /></div>
            </div>
        </div>
        <div v-else class="mb-4 flex">
            <div v-for="i in count" :key="i" class="flex min-w-0 flex-1 flex-col items-center">
                <div class="flex w-full items-center">
                    <div class="h-px flex-1" :class="i > 1 && 'bg-kore-border'" />
                    <KoreSkeleton shape="circle" size="2rem" class="mx-2 shrink-0" />
                    <div class="h-px flex-1" :class="i < count && 'bg-kore-border'" />
                </div>
                <KoreSkeleton v-if="variant !== 'compact'" shape="text" height="0.75rem" width="70%" class="mt-2" />
            </div>
        </div>
        <div v-if="panel" class="space-y-3 rounded-kore-lg border border-kore-border bg-kore-surface p-4">
            <KoreSkeleton v-for="i in Math.max(1, lines)" :key="i" shape="text" height="0.875rem" :width="i === lines && lines > 1 ? '60%' : '100%'" />
        </div>
    </SkeletonFrame>
</template>
