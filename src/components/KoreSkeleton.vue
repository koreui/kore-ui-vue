<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig } from '../config';

const props = withDefaults(
    defineProps<{
        shape?: 'rect' | 'circle' | 'text';
        width?: string;
        height?: string;
        /** Diámetro del círculo. */
        size?: string;
        /** Con `shape="text"`: la última línea es más corta. */
        lines?: number;
        animation?: 'shimmer' | 'pulse' | 'none';
        /** Una clase de Tailwind que sustituye al redondeo. */
        rounded?: string;
    }>(),
    { shape: 'rect', lines: 1 },
);

const { ui } = useKoreConfig();
const width = computed(() => props.width ?? (props.shape === 'circle' ? (props.size ?? '2.5rem') : '100%'));
const height = computed(() => props.height ?? { circle: props.size ?? '2.5rem', text: '0.75rem', rect: '1rem' }[props.shape]);
const box = computed(() => {
    const animation = props.animation ?? ui.skeleton.animation;
    return [
        'bg-kore-muted',
        props.rounded ?? { circle: 'rounded-full', text: 'rounded-kore-sm', rect: 'rounded-kore-md' }[props.shape],
        animation === 'pulse' && 'animate-pulse kore-anim-suave',
        animation === 'shimmer' && 'kore-skeleton-shimmer relative overflow-hidden',
    ];
});
</script>

<template>
    <div v-if="shape === 'text' && lines > 1" class="space-y-2" aria-hidden="true">
        <div v-for="i in lines" :key="i" :class="box" :style="{ width: i === lines ? '75%' : width, height }" />
    </div>
    <div v-else :class="box" :style="{ width, height }" aria-hidden="true" />
</template>
