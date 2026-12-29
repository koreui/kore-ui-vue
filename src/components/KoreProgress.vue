<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig, type KoreSize } from '../config';
import { FILL } from '../utils/palette';
import { isKnown, percentOf, progressColor, type KoreProgressColor } from '../utils/progress';

const props = withDefaults(
    defineProps<{
        /** Sin valor, la barra se mueve sin decir cuánto falta. */
        value?: number | null;
        max?: number;
        size?: KoreSize;
        color?: KoreProgressColor;
        label?: string;
        showValue?: boolean;
        /** El texto del valor: `(v, max) => `${v} de ${max}``. De fábrica, el porcentaje. */
        format?: (value: number, max: number) => string;
        indeterminate?: boolean;
        striped?: boolean;
        /** Las rayas se mueven. */
        animated?: boolean;
    }>(),
    { max: 100 },
);

const { ui, messages } = useKoreConfig();
const unknown = computed(() => props.indeterminate || !isKnown(props.value));
const percent = computed(() => (unknown.value ? 0 : percentOf(props.value!, props.max)));
const text = computed(() => props.format?.(props.value ?? 0, props.max) ?? `${Math.round(percent.value)}%`);
const HEIGHT: Record<KoreSize, string> = { sm: 'h-1.5', md: 'h-2.5', lg: 'h-4' };
</script>

<template>
    <div class="w-full">
        <div v-if="label || (showValue && !unknown)" class="mb-1.5 flex items-center justify-between gap-3">
            <span class="text-sm font-medium text-kore-fg">{{ label }}</span>
            <span v-if="showValue && !unknown" class="text-sm tabular-nums text-kore-muted-fg">{{ text }}</span>
        </div>
        <div
            role="progressbar"
            class="overflow-hidden rounded-full bg-kore-accent"
            :class="HEIGHT[size ?? ui.progress.size]"
            :aria-label="label ?? messages.ui.loading"
            :aria-valuenow="unknown ? undefined : Math.round(percent)"
            :aria-valuemin="unknown ? undefined : 0"
            :aria-valuemax="unknown ? undefined : 100"
            :aria-valuetext="unknown || !format ? undefined : text"
        >
            <div
                class="h-full rounded-full transition-all kore-duration-slow"
                :class="[
                    FILL[progressColor(unknown && (color ?? ui.progress.color) === 'auto' ? 'primary' : (color ?? ui.progress.color), percent)],
                    (striped || animated) && 'kore-progress-striped',
                    animated && 'kore-progress-animated',
                    unknown && 'kore-progress-indeterminate',
                ]"
                :style="unknown ? undefined : { width: `${percent}%` }"
            />
        </div>
    </div>
</template>
