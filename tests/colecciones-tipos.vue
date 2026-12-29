<script setup lang="ts">
/** Los tipos vistos desde una plantilla. Solo lo comprueba `npm run types:check`; no se monta. */
import { ref } from 'vue';
import { KoreKanban, KoreOrderList, KoreSortable, KoreTransfer, KoreTree } from '../src';

interface Tarea { uid: number; nombre: string; estado: 'nueva' | 'hecha' }
interface Carpeta { id: number; name: string; hijos?: Carpeta[] }

const tareas = ref<Tarea[]>([]);
const carpetas: Carpeta[] = [];
const elegidos = ref<number[]>([]);
const abiertas = ref<(string | number)[]>([]);
const textos = ref<string[]>([]);
const personas = [{ value: 1, label: 'Ana', correo: 'a@b.c' }];
</script>

<template>
    <KoreSortable v-model="tareas" item-key="uid" :item-label="(t) => t.nombre" :accepts="(t) => t.estado === 'nueva'" @moved="({ item }) => item.nombre">
        <template #default="{ item, index }">{{ item.nombre.length + index }}</template>
    </KoreSortable>
    <KoreSortable :model-value="tareas" item-key="uid" @update:model-value="(v) => (tareas = v)" />
    <KoreKanban :cards="tareas" :columns="[]" @update:cards="(v) => (tareas = v)" />
    <KoreKanban v-model:cards="tareas" :columns="[{ id: 'nueva', extra: 1 }]" card-key="uid" card-column="estado" :can-move="(t, c) => t.uid > c.extra" @moved="({ card, column }) => card.nombre + column.trim()">
        <template #card="{ card, column }">{{ card.nombre }} {{ column.extra.toFixed() }}</template>
    </KoreKanban>
    <KoreOrderList v-model="elegidos" :items="personas"><template #item="{ item }">{{ item.correo.length }}</template></KoreOrderList>
    <KoreTransfer v-model="elegidos" :items="personas" @transfer="(values, to) => [values[0]!.toFixed(), to]"><template #item="{ item }">{{ item.correo.length }}</template></KoreTransfer>
    <KoreTree v-model:expanded="abiertas" :nodes="carpetas" node-key="id" node-label="name" node-children="hijos" :load-children="async (n) => n.hijos ?? []" @node-click="(n) => n.name.length" />
    <!-- @vue-expect-error los valores son números -->
    <KoreTransfer v-model="textos" :items="personas" />
    <KoreKanban v-model:cards="tareas" :columns="[]">
        <template #card="{ card }">
            <!-- @vue-expect-error la tarjeta no tiene ese campo -->
            {{ card.titulo }}
        </template>
    </KoreKanban>
</template>
