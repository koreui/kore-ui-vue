<script setup lang="ts">
import { Check, Minus, X } from '@lucide/vue';
import { computed } from 'vue';
import { useKoreConfig, type KoreIconSource, type KoreSize } from '../config';
import { TEXT, type KoreTone } from '../utils/palette';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        /** `null` es «no se sabe», que no es lo mismo que no. */
        value: boolean | number | null;
        trueIcon?: KoreIconSource;
        falseIcon?: KoreIconSource;
        trueColor?: KoreTone;
        falseColor?: KoreTone;
        trueLabel?: string;
        falseLabel?: string;
        size?: KoreSize;
        /** Escribe el texto al lado del icono. */
        showLabel?: boolean;
    }>(),
    { size: 'md' },
);

const { ui, messages } = useKoreConfig();
const SIZE: Record<KoreSize, string> = { sm: 'size-4', md: 'size-5', lg: 'size-6' };
const TEXT_SIZE: Record<KoreSize, string> = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };

const state = computed(() => {
    if (props.value === null || props.value === undefined) return { icon: Minus, color: 'muted' as const, label: messages.vue.no_value };
    return props.value
        ? { icon: props.trueIcon ?? ui.boolean.trueIcon ?? Check, color: props.trueColor ?? ui.boolean.trueColor, label: props.trueLabel ?? messages.ui.yes }
        : { icon: props.falseIcon ?? ui.boolean.falseIcon ?? X, color: props.falseColor ?? ui.boolean.falseColor, label: props.falseLabel ?? messages.ui.no };
});
</script>

<template>
    <span class="inline-flex items-center justify-center gap-1.5 align-middle" :class="TEXT[state.color]" :role="showLabel ? undefined : 'img'" :aria-label="showLabel ? undefined : state.label">
        <KoreIcon :name="state.icon" :class="SIZE[size]" />
        <span v-if="showLabel" class="text-kore-fg" :class="TEXT_SIZE[size]">{{ state.label }}</span>
    </span>
</template>
