<script setup lang="ts">
import type { FunnelStage } from '../../charts/figures';

defineProps<{ stages: readonly FunnelStage[]; percent: (value: number) => string; isHighlighted: boolean; isSelectable: boolean; name?: string }>();
defineEmits<{ select: [row: number] }>();
</script>

<template>
    <div class="kore-chart-funnel" :data-highlight="isHighlighted || undefined">
        <div class="kore-chart-funnel-plot" aria-hidden="true">
            <div
                v-for="(stage, i) in stages"
                :key="i"
                class="kore-chart-funnel-stage"
                :class="isSelectable && 'cursor-pointer'"
                :data-stage="i"
                :style="{ '--kore-series': stage.color, top: `${stage.top}%`, height: `${stage.height}%`, clipPath: stage.clip }"
                @click="isSelectable && $emit('select', i)"
            />
        </div>
        <ul class="kore-chart-funnel-labels" role="list" :aria-label="name">
            <li v-for="(stage, i) in stages" :key="i" :data-stage="i" :style="{ '--kore-series': stage.color }">
                <component :is="isSelectable ? 'button' : 'div'" :type="isSelectable ? 'button' : undefined" class="kore-chart-funnel-label w-full text-start" :class="isSelectable && 'kore-focus rounded-kore-sm'" @click="isSelectable && $emit('select', i)">
                    <span class="kore-chart-funnel-dot" aria-hidden="true" />
                    <span class="kore-chart-funnel-name">{{ stage.label }}</span>
                    <span class="kore-chart-funnel-value">{{ stage.value }}</span>
                    <span class="kore-chart-funnel-percent">{{ percent(stage.percent) }}</span>
                    <span v-if="stage.drop !== null" class="kore-chart-funnel-drop">{{ percent(-stage.drop).replace('-', '−') }}</span>
                </component>
            </li>
        </ul>
    </div>
</template>
