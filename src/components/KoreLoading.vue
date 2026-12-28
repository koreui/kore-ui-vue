<script setup lang="ts">
import { useKoreConfig, type KoreSize } from '../config';
import KoreSpinner from './KoreSpinner.vue';

withDefaults(
    defineProps<{
        type?: 'spinner' | 'dots' | 'pulse';
        size?: KoreSize;
        text?: string;
        /** Cubre el contenedor, que debe ser `relative`. */
        overlay?: boolean;
        blur?: boolean;
        /** `false` si algo ya anuncia el estado: dos avisos para un solo hecho sobran. */
        announce?: boolean;
    }>(),
    { size: 'md', announce: true },
);

const { ui, messages } = useKoreConfig();
const SPINNER: Record<KoreSize, string> = { sm: 'size-4', md: 'size-6', lg: 'size-8' };
const DOT: Record<KoreSize, string> = { sm: 'size-1.5', md: 'size-2', lg: 'size-3' };
const TEXT: Record<KoreSize, string> = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };
</script>

<template>
    <div
        :role="announce ? 'status' : undefined"
        class="flex-col items-center justify-center gap-2"
        :class="overlay ? ['absolute inset-0 z-10 flex rounded-[inherit] bg-kore-surface/80', blur && 'backdrop-blur-sm'] : 'inline-flex'"
    >
        <div v-if="(type ?? ui.loading.type) === 'dots'" class="flex items-center gap-1" aria-hidden="true">
            <span v-for="i in 3" :key="i" class="animate-bounce rounded-full bg-current kore-anim-suave" :class="DOT[size]" :style="{ animationDelay: `${(i - 1) * 150}ms` }" />
        </div>
        <span v-else-if="(type ?? ui.loading.type) === 'pulse'" class="animate-pulse rounded-full bg-current opacity-50 kore-anim-suave" :class="SPINNER[size]" aria-hidden="true" />
        <KoreSpinner v-else class="text-kore-primary-text" :class="SPINNER[size]" />

        <span v-if="text" class="text-kore-muted-fg" :class="TEXT[size]">{{ text }}</span>
        <span v-else-if="announce" class="sr-only">{{ messages.ui.loading }}</span>
    </div>
</template>
