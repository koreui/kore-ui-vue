<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig } from '../config';
import { isKnown, percentOf, progressColor, type KoreProgressColor } from '../utils/progress';

const props = withDefaults(
    defineProps<{
        value?: number | null;
        max?: number;
        size?: 'sm' | 'md' | 'lg' | 'xl';
        color?: KoreProgressColor;
        label?: string;
        showValue?: boolean;
        format?: (value: number, max: number) => string;
        /** De 0 a 100: el grosor sobre el diámetro. */
        strokeWidth?: number;
        indeterminate?: boolean;
    }>(),
    { max: 100, showValue: true, strokeWidth: 8 },
);

defineSlots<{ default?(props: { percent: number; text: string }): unknown }>();

const { ui, messages } = useKoreConfig();
const unknown = computed(() => props.indeterminate || !isKnown(props.value));
const percent = computed(() => (unknown.value ? 25 : percentOf(props.value!, props.max)));
const text = computed(() => props.format?.(props.value ?? 0, props.max) ?? `${Math.round(percent.value)}%`);

const radius = computed(() => (100 - props.strokeWidth) / 2);
const length = computed(() => 2 * Math.PI * radius.value);
const SIZE = { sm: 'size-16', md: 'size-20', lg: 'size-28', xl: 'size-36' };
const TEXT = { sm: 'text-xs', md: 'text-sm', lg: 'text-lg', xl: 'text-2xl' };
const STROKE = {
    primary: 'stroke-kore-primary', success: 'stroke-kore-success', warning: 'stroke-kore-warning', destructive: 'stroke-kore-destructive', info: 'stroke-kore-info',
};
</script>

<template>
    <div
        role="progressbar"
        class="relative inline-flex items-center justify-center"
        :class="SIZE[size ?? ui.progress.size]"
        :aria-label="label ?? (unknown ? messages.ui.loading : messages.vue.progress)"
        :aria-valuenow="unknown ? undefined : Math.round(percent)"
        :aria-valuemin="unknown ? undefined : 0"
        :aria-valuemax="unknown ? undefined : 100"
        :aria-valuetext="unknown || !format ? undefined : text"
    >
        <svg class="size-full -rotate-90" :class="unknown && 'animate-spin kore-anim-spinner'" viewBox="0 0 100 100" aria-hidden="true">
            <circle class="fill-none stroke-kore-accent" cx="50" cy="50" :r="radius" :stroke-width="strokeWidth" />
            <!-- A cero no se dibuja: con las puntas redondas quedaría un punto. -->
            <circle
                v-if="percent > 0"
                class="fill-none transition-all kore-duration-slow"
                :class="STROKE[progressColor(unknown && (color ?? ui.progress.color) === 'auto' ? 'primary' : (color ?? ui.progress.color), percent)]"
                cx="50"
                cy="50"
                :r="radius"
                :stroke-width="strokeWidth"
                stroke-linecap="round"
                :stroke-dasharray="length"
                :stroke-dashoffset="length * (1 - percent / 100)"
            />
        </svg>
        <span v-if="!unknown && (showValue || $slots.default)" class="absolute inset-0 flex items-center justify-center font-semibold tabular-nums text-kore-fg" :class="TEXT[size ?? ui.progress.size]">
            <slot :percent :text>{{ text }}</slot>
        </span>
    </div>
</template>
