<!-- Lo de dentro de una celda: el slot de la columna o el valor, con su descripción. -->
<script setup lang="ts">
import { h } from 'vue';
import type { DataRow } from '../../composables/data-table';
import type { TableColumn } from '../../composables/table-columns';
import { valueAt } from '../../utils/table-values';
import DataCell from './DataCell.vue';
import DataDescribed from './DataDescribed.vue';

const props = defineProps<{ item: DataRow; index: number; column: TableColumn; render?: (data: any) => any }>();

/** Fijo: un componente nuevo en cada pintado volvería a montar el contenido. */
const Inner = (): unknown =>
    props.render ? props.render({ row: props.item.row, value: valueAt(props.item.row, props.column.key), index: props.index }) : h(DataCell, { item: props.item, column: props.column });
</script>

<template>
    <DataDescribed v-if="column.description" :column :row="item.row"><Inner /></DataDescribed>
    <Inner v-else />
</template>
