<script setup lang="ts">
import type { DonutFigure } from '../../charts/figures';

defineProps<{ figure: DonutFigure; total: string; percent: (value: number) => string; isHighlighted: boolean; hasLegend: boolean; isSelectable: boolean; name?: string }>();
const emit = defineEmits<{ select: [rows: number[]] }>();
defineSlots<{ center?(props: { value: number; label: string }): unknown }>();

function onClick(event: MouseEvent, figure: DonutFigure): void {
    const slice = (event.target as Element).closest('[data-slice]')?.getAttribute('data-slice');
    if (slice) emit('select', figure.slices[Number(slice)]!.rows);
}
</script>

<template>
    <!-- La porción y su fila comparten `data-slice`: el resaltado es solo CSS. -->
    <div class="kore-chart-donut" :data-highlight="isHighlighted || undefined" @click="isSelectable && onClick($event, figure)">
        <div class="relative aspect-square w-[min(var(--kore-chart-height),100%)] shrink-0">
            <svg class="size-full" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                <path v-for="(slice, i) in figure.slices" :key="i" class="kore-chart-slice" :class="isSelectable && 'cursor-pointer'" :d="slice.path" :data-slice="i" :style="{ '--kore-series': slice.color }" />
            </svg>
            <div v-if="$slots.center" class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"><slot name="center" :value="figure.total" :label="total" /></div>
        </div>
        <!-- Sin leyenda a la vista, sigue estando para quien no ve el dibujo. -->
        <ul class="kore-chart-legend kore-chart-legend-vertical" :class="!hasLegend && 'sr-only'" role="list" :aria-label="name">
            <li v-for="(slice, i) in figure.slices" :key="i" :data-slice="i">
                <component :is="isSelectable ? 'button' : 'div'" :type="isSelectable ? 'button' : undefined" class="kore-chart-legend-item w-full" :class="isSelectable ? 'kore-focus rounded-kore-sm' : 'cursor-default'">
                    <span class="kore-chart-legend-dot" :style="{ '--kore-series': slice.color }" />
                    <span>{{ slice.label }}</span>
                    <span class="kore-chart-legend-value">{{ slice.value }}</span>
                    <span class="kore-chart-legend-percent">{{ percent(slice.percent) }}</span>
                </component>
            </li>
        </ul>
    </div>
</template>
