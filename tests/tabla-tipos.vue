<!-- Solo se comprueba con vue-tsc: los tipos de los slots de la tabla. -->
<script setup lang="ts">
import { KoreTable } from '../src';

interface Persona { id: number; nombre: string; pais: { nombre: string } | null }
defineProps<{ personas: Persona[] }>();
const columnas = [{ key: 'nombre', label: 'Nombre' }, { key: 'acciones', label: '' }];
</script>

<template>
    <KoreTable :headers="columnas" :rows="personas">
        <template #cell-nombre="{ row, value }">{{ row.nombre.length + value.toUpperCase() }}</template>
        <template #cell-pais="{ value }">
            <!-- @vue-expect-error El país puede faltar: el valor conserva su tipo. -->
            {{ value.nombre }}
        </template>
        <template #cell-acciones="{ row }">{{ row.id.toFixed() }}</template>
        <template #cell-pais.nombre="{ value }">{{ value }}</template>
        <template #header-nombre="{ header, direction }">{{ header.label }}{{ direction }}</template>
    </KoreTable>
    <KoreTable :headers="['A', 'B']" :rows="[['a', 1], ['b', 2]]"><template #cell-0="{ value }">{{ value }}</template></KoreTable>
</template>
