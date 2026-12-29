<!-- La segunda línea de una celda, encima o debajo de su valor. -->
<script setup lang="ts">
import { computed } from 'vue';
import type { TableColumn } from '../../composables/table-columns';

const props = defineProps<{ column: TableColumn; row: any }>();
const text = computed(() => props.column.description?.(props.row));
const isAbove = computed(() => props.column.descriptionPosition === 'above');
const LINE = 'block text-xs font-normal text-kore-muted-fg';
</script>

<template>
    <span v-if="text && isAbove" class="mb-0.5" :class="LINE">{{ text }}</span>
    <slot />
    <span v-if="text && !isAbove" class="mt-0.5" :class="LINE">{{ text }}</span>
</template>
