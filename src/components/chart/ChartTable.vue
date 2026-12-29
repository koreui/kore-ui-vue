<!-- Los datos en una tabla que no se ve: un dibujo es mudo para un lector de pantalla. -->
<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig } from '../../config';
import { replaceText } from '../../utils/text';

const props = defineProps<{
    label: string;
    corner: string;
    headers: readonly string[];
    total: number;
    /** Se piden de una en una: escribir una fecha cuesta, y solo hacen falta las primeras. */
    row: (index: number) => { label: string; cells: readonly string[] };
}>();
const { chart, messages } = useKoreConfig();
const rows = computed(() => Array.from({ length: Math.min(props.total, chart.tableMaxRows) }, (_, i) => props.row(i)));
</script>

<template>
    <!-- El recorte va en la caja: en la tabla, ensancharía la página. -->
    <div class="sr-only">
        <table>
            <caption>{{ label }}<template v-if="total > rows.length">. {{ replaceText(messages.vue.chart_rows, { count: rows.length, total }) }}</template></caption>
            <thead>
                <tr><th scope="col">{{ corner }}</th><th v-for="(header, i) in headers" :key="i" scope="col">{{ header }}</th></tr>
            </thead>
            <tbody>
                <tr v-for="(item, i) in rows" :key="i"><th scope="row">{{ item.label }}</th><td v-for="(cell, n) in item.cells" :key="n">{{ cell }}</td></tr>
            </tbody>
        </table>
    </div>
</template>
