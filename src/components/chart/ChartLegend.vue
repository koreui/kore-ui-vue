<!-- Los nombres de las series. Cada uno la apaga y la enciende. -->
<script setup lang="ts">
import type { Mark } from '../../charts/spec';

defineProps<{ marks: readonly Mark[]; hidden: ReadonlySet<string> }>();
defineEmits<{ toggle: [key: string] }>();
</script>

<template>
    <!-- El `role` no sobra: sin viñetas, Safari deja de anunciarla como lista. -->
    <ul class="kore-chart-legend" role="list">
        <li v-for="mark in marks" :key="mark.key">
            <button type="button" class="kore-chart-legend-item kore-focus rounded-kore-sm" :aria-pressed="!hidden.has(mark.key)" @click="$emit('toggle', mark.key)">
                <span class="kore-chart-legend-dot" :style="{ '--kore-series': mark.cssColor }" />
                <span>{{ mark.name }}</span>
            </button>
        </li>
    </ul>
</template>
