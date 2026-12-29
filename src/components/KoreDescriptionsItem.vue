<script setup lang="ts">
import { computed, inject } from 'vue';
import { useKoreConfig, type KoreIconSource, type KoreSize } from '../config';
import { KORE_DESCRIPTIONS } from './KoreDescriptions.vue';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(defineProps<{ label: string; value?: string | number | boolean | null; icon?: KoreIconSource; span?: 1 | 2 | 3 }>(), { span: 1, value: undefined });
defineSlots<{ default?(): unknown }>();

const { ui, messages } = useKoreConfig();
const list = inject(KORE_DESCRIPTIONS, null);
const horizontal = computed(() => (list?.layout.value ?? ui.descriptions.layout) === 'horizontal');
const bordered = computed(() => list?.bordered.value ?? false);
const text = computed(() => (typeof props.value === 'boolean' ? messages.ui[props.value ? 'yes' : 'no'] : props.value === '' ? list?.empty.value : (props.value ?? list?.empty.value)));
const size = computed(() => list?.size.value ?? ui.descriptions.size);

// Más ancho que la lista, la rejilla inventaría columnas.
const width = computed(() => Math.min(props.span, list?.columns.value ?? props.span) as 1 | 2 | 3);
const SPAN = { 1: '[--span:1]', 2: '[--span:1] sm:col-span-2 sm:[--span:2]', 3: '[--span:1] sm:col-span-3 sm:[--span:3]' };
// Un tercio de una columna, ocupe las que ocupe el dato: así las etiquetas quedan alineadas.
const LABEL = 'w-[calc((100%-(var(--span)-1)*(2*var(--pad)+1px))/(3*var(--span)))]';
const PADDING: Record<KoreSize, string> = { sm: 'px-3 py-2 [--pad:--spacing(3)]', md: 'px-4 py-3 [--pad:--spacing(4)]', lg: 'px-5 py-4 [--pad:--spacing(5)]' };
const VALUE: Record<KoreSize, string> = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };
const ICON: Record<KoreSize, string> = { sm: 'size-3.5', md: 'size-4', lg: 'size-5' };
</script>

<template>
    <div :class="[SPAN[width], bordered && ['bg-kore-surface', PADDING[size]], horizontal && 'flex items-start gap-4']">
        <dt
            class="flex items-center gap-1.5 font-medium text-kore-muted-fg"
            :class="[size === 'lg' ? 'text-sm' : 'text-xs', horizontal ? ['shrink-0', bordered ? LABEL : 'w-32'] : 'mb-1']"
        >
            <KoreIcon v-if="icon" :name="icon" class="shrink-0" :class="ICON[size]" />
            {{ label }}
        </dt>
        <dd class="min-w-0 wrap-anywhere text-kore-fg" :class="[VALUE[size], horizontal && 'flex-1']">
            <slot>{{ text }}</slot>
        </dd>
    </div>
</template>
