<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig, type KoreIconSource, type KoreSize } from '../config';
import { BADGE, FILL, type KoreBadgeVariant, type KoreTone } from '../utils/palette';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        label?: string | number;
        icon?: KoreIconSource;
        size?: KoreSize;
        variant?: KoreBadgeVariant;
        color?: KoreTone;
        /** Solo un punto de color. `label` pasa a ser su nombre para lectores de pantalla. */
        dot?: boolean;
        /** Con un `label` numérico mayor, se escribe `99+`. */
        max?: number;
    }>(),
    { size: 'md', color: 'primary' },
);

defineSlots<{ default?(): unknown }>();

const config = useKoreConfig();
const SIZE: Record<KoreSize, string> = { sm: 'text-[10px] px-1.5 py-0.5', md: 'text-xs px-2 py-0.5', lg: 'text-sm px-3 py-1' };
const ICON: Record<KoreSize, string> = { sm: 'size-3', md: 'size-3.5', lg: 'size-4' };

const text = computed(() => (props.max !== undefined && Number(props.label) > props.max ? `${props.max}+` : props.label));
</script>

<template>
    <span v-if="dot" class="inline-block size-2 rounded-full" :class="FILL[color]"><span v-if="label !== undefined" class="sr-only">{{ label }}</span></span>
    <span v-else class="inline-flex items-center gap-1 rounded-full font-medium tabular-nums" :class="[BADGE[variant ?? config.ui.badge.variant][color], SIZE[size]]">
        <KoreIcon v-if="icon" :name="icon" :class="ICON[size]" />
        <template v-if="text !== undefined">{{ text }}</template>
        <slot />
    </span>
</template>
