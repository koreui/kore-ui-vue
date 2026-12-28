<!-- La silueta de un gráfico: el marco, el eje y barras de altura desigual. -->
<script setup lang="ts">
import KoreSkeleton from './KoreSkeleton.vue';
import SkeletonFrame from './skeleton/SkeletonFrame.vue';

withDefaults(defineProps<{ bars?: number; height?: string; axis?: boolean; legend?: boolean; bordered?: boolean }>(), {
    bars: 7, height: '16rem', axis: true, bordered: true,
});
// Fijas: si cambiaran en cada repintado, parpadearía.
const HEIGHTS = [55, 80, 40, 95, 65, 30, 75, 50, 88, 45, 70, 35];
</script>

<template>
    <SkeletonFrame class="rounded-kore-lg bg-kore-surface p-4" :class="bordered && 'border border-kore-border'">
        <div v-if="legend" class="mb-3 flex items-center gap-4">
            <div v-for="i in 3" :key="i" class="flex items-center gap-1.5"><KoreSkeleton shape="circle" size="0.625rem" /><KoreSkeleton shape="text" width="3rem" /></div>
        </div>
        <div class="flex gap-3" :style="{ height }">
            <div v-if="axis" class="flex shrink-0 flex-col justify-between py-1"><KoreSkeleton v-for="i in 5" :key="i" shape="text" height="0.625rem" width="1.75rem" /></div>
            <div class="flex min-w-0 flex-1 items-end gap-2">
                <KoreSkeleton v-for="i in bars" :key="i" class="flex-1" rounded="rounded-t-kore-sm" :height="`${HEIGHTS[(i - 1) % HEIGHTS.length]}%`" />
            </div>
        </div>
        <!-- El hueco del eje: 1.75rem de las etiquetas y 0.75rem de separación. -->
        <div v-if="axis" class="mt-2 flex gap-2 ps-10"><KoreSkeleton v-for="i in bars" :key="i" shape="text" height="0.625rem" class="flex-1" /></div>
    </SkeletonFrame>
</template>
