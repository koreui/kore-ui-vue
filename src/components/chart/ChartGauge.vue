<script setup lang="ts">
import type { GaugeFigure } from '../../charts/figures';

defineProps<{ figure: GaugeFigure; name: string; caption?: string }>();
defineSlots<{ center?(props: { value: number; label: string }): unknown }>();
</script>

<template>
    <div class="kore-chart-gauge" role="img" :aria-label="`${name}: ${figure.label}`" :style="{ '--kore-gauge': figure.color }">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
            <path class="kore-chart-gauge-track" :d="figure.track" fill="none" />
            <path v-if="figure.arc" class="kore-chart-gauge-arc" :d="figure.arc" fill="none" />
            <line v-for="(tick, i) in figure.ticks" :key="i" class="kore-chart-gauge-tick" v-bind="tick" />
        </svg>
        <div class="kore-chart-gauge-label" aria-hidden="true">
            <slot name="center" :value="figure.value" :label="figure.label">
                <span class="kore-chart-gauge-value">{{ figure.label }}</span>
                <span v-if="caption" class="kore-chart-gauge-caption">{{ caption }}</span>
            </slot>
        </div>
    </div>
</template>
