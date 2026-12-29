<!-- Lo comprueba vue-tsc: lo que ve quien usa los gráficos con sus propios tipos. -->
<script setup lang="ts">
import { ref } from 'vue';
import { KoreChart, KoreChartBar, KoreChartDonut, KoreChartLine, KoreChartStream, type KoreChartMark, type KoreChartSelection, type KoreChartWindow } from '../src';

interface Venta { mes: string; total: number }
const ventas: Venta[] = [];
const tramo = ref<KoreChartWindow | null>(null);
const activo = ref<number | null>(null);
const marcas: KoreChartMark[] = [{ type: 'bar', y: 'total', color: 'chart-3' }];
const traer = (): Promise<void> => Promise.resolve();
const elegir = ({ row }: KoreChartSelection<Venta>): string => row.mes;
</script>

<template>
    <KoreChart v-model:window="tramo" v-model:active="activo" :data="ventas" :x="(fila) => fila.mes" :marks="marcas" :format="{ style: 'percent' }" @select="elegir">
        <KoreChartLine y="total" max-gap="2d" curve="monotone" dots />
        <KoreChartBar :y="(fila: Venta) => fila.total" stack="a" />
        <KoreChartStream :every="500" :load="traer" />
        <template #tooltip="{ row, series }">{{ row.total.toFixed(1) }} {{ series[0]?.label }}</template>
    </KoreChart>
    <KoreChart :data="ventas">
        <!-- @vue-expect-error: esa curva no existe -->
        <KoreChartLine y="total" curve="loca" />
    </KoreChart>
    <KoreChart :data="ventas"><KoreChartDonut y="total" /><template #center="{ label }">{{ label }}</template></KoreChart>
</template>
