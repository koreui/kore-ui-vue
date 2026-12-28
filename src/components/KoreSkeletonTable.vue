<!-- La silueta de `KoreTable`. Es una tabla de verdad: las columnas caen donde caerán después. -->
<script setup lang="ts">
import { computed } from 'vue';
import { useLook } from '../composables/look';
import { useKoreConfig } from '../config';
import KoreSkeleton from './KoreSkeleton.vue';
import SkeletonFrame from './skeleton/SkeletonFrame.vue';

const props = withDefaults(
    defineProps<{ columns?: number; rows?: number; headerless?: boolean; density?: 'compact' | 'normal' | 'relaxed'; shadow?: boolean }>(),
    { columns: 4, rows: 5, shadow: undefined },
);
const { ui } = useKoreConfig();
const shadow = useLook('table', 'shadow', () => props.shadow, false);
const cell = computed(() => ({ compact: 'px-3 py-2', normal: 'px-4 py-3', relaxed: 'px-4 py-5' })[props.density ?? ui.table.density]);
// Desiguales: una tabla de barras iguales no se parece a ninguna.
const WIDTHS = ['80%', '60%', '70%', '45%', '85%', '55%'];
</script>

<template>
    <SkeletonFrame class="overflow-x-auto rounded-kore-lg border border-kore-border bg-kore-surface" :class="shadow && 'shadow-kore-sm'">
        <table class="min-w-full divide-y divide-kore-border" aria-hidden="true">
            <thead v-if="!headerless" class="bg-kore-muted/60">
                <tr><td v-for="c in columns" :key="c" :class="cell"><KoreSkeleton shape="text" :width="WIDTHS[(c - 1) % WIDTHS.length]" /></td></tr>
            </thead>
            <tbody class="divide-y divide-kore-border">
                <tr v-for="r in rows" :key="r">
                    <td v-for="c in columns" :key="c" :class="cell"><KoreSkeleton shape="text" height="0.875rem" :width="WIDTHS[(r + c - 2) % WIDTHS.length]" /></td>
                </tr>
            </tbody>
        </table>
    </SkeletonFrame>
</template>
