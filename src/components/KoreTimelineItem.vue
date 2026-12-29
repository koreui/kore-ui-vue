<script setup lang="ts">
import { computed, inject } from 'vue';
import type { KoreIconSource } from '../config';
import { FILL, TEXT, type KoreTone } from '../utils/palette';
import KoreIcon from './KoreIcon.vue';
import { KORE_TIMELINE } from './KoreTimeline.vue';

const props = defineProps<{ icon?: KoreIconSource; color?: Exclude<KoreTone, 'secondary'>; label?: string; timestamp?: string; datetime?: string }>();
defineSlots<{ default?(): unknown }>();

const inherited = inject(KORE_TIMELINE, null);
const tone = computed(() => props.color ?? inherited?.color.value ?? 'primary');
// De derecha a izquierda, los marcadores están en el otro lado. `!`, porque el tema fija `right`.
const LINE = { left: 'left-[15px] rtl:right-[15px] rtl:left-auto', right: 'rtl:right-auto! rtl:left-[15px]!', alternate: '' };
const BORDER = {
    primary: 'border-kore-primary/35', success: 'border-kore-success/35', warning: 'border-kore-warning/45',
    destructive: 'border-kore-destructive/35', info: 'border-kore-info/35', muted: 'border-kore-border',
};
const TINT = {
    primary: 'bg-kore-primary/12', success: 'bg-kore-success/12', warning: 'bg-kore-warning/15',
    destructive: 'bg-kore-destructive/12', info: 'bg-kore-info/12', muted: 'bg-kore-muted',
};
</script>

<template>
    <li class="relative flex gap-4 pb-8 last:pb-0 kore-timeline-item">
        <div class="hidden min-w-0 flex-1 kore-timeline-spacer" aria-hidden="true" />
        <div class="absolute top-8 bottom-0 w-px bg-kore-border kore-timeline-connector" :class="LINE[inherited?.variant.value ?? 'left']" aria-hidden="true" />
        <!-- Opaco, porque tapa la línea; el tinte va en una capa interior. -->
        <div class="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border bg-kore-surface kore-timeline-marker" :class="BORDER[tone]">
            <span class="absolute inset-0 rounded-full" :class="TINT[tone]" aria-hidden="true" />
            <KoreIcon v-if="icon" :name="icon" class="relative size-4" :class="TEXT[tone]" />
            <span v-else class="relative size-2 rounded-full" :class="FILL[tone]" />
        </div>
        <div class="min-w-0 flex-1 pt-0.5 wrap-break-word kore-timeline-content">
            <p v-if="label" class="text-sm font-semibold text-kore-fg">{{ label }}</p>
            <p v-if="timestamp" class="text-xs text-kore-muted-fg"><time v-if="datetime" :datetime>{{ timestamp }}</time><template v-else>{{ timestamp }}</template></p>
            <div v-if="$slots.default" class="mt-1 text-sm text-kore-muted-fg"><slot /></div>
        </div>
    </li>
</template>
