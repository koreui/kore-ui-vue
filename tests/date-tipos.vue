<script setup lang="ts">
/** Los tipos vistos desde una plantilla. Solo lo comprueba `npm run types:check`; no se monta. */
import { useForm } from '@inertiajs/vue3';
import { KoreDatepicker, KoreTimePicker } from '../src';

const form = useForm({ dia: null as string | null, cita: '', rango: [] as string[], fechas: null as string[] | null, hora: '' });
const texto = (t: string) => t;
</script>

<template>
    <KoreDatepicker v-model="form.dia" :disabled-dates="(d) => d.endsWith('13')" helpers />
    <KoreDatepicker v-model="form.cita" with-time :format="{ dateStyle: 'medium' }" />
    <KoreDatepicker v-model="form.rango" mode="range" :presets="[{ label: 'Q1', start: '2026-01-01', end: '2026-03-31' }]">
        <template #day="{ day, date, selected }">{{ texto(day) }}{{ texto(date) }}{{ selected }}</template>
        <template #footer="{ close }"><button @click="close()" /></template>
    </KoreDatepicker>
    <KoreDatepicker v-model="form.fechas" mode="multiple" :disabled-dates="['2026-01-01', ['2026-02-01', '2026-02-03']]" />
    <!-- @vue-expect-error un rango no cabe en una cadena -->
    <KoreDatepicker v-model="form.cita" mode="range" />
    <!-- @vue-expect-error una fecha suelta no cabe en una lista -->
    <KoreDatepicker v-model="form.rango" />
    <KoreTimePicker v-model="form.hora" time-format="12" now />
</template>
