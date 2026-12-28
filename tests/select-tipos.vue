<script setup lang="ts">
/** Los tipos vistos desde una plantilla. Solo lo comprueba `npm run types:check`; no se monta. */
import { useForm } from '@inertiajs/vue3';
import { ref } from 'vue';
import { KoreSelect } from '../src';

interface Cliente { id: number; nombre: string }

defineProps<{ clientes: Cliente[]; grupos: Record<string, Record<string, string>> }>();

const form = useForm({ cliente: null as number | null, ids: [] as number[], color: '', activo: false });
const union = ref<'x' | 'y'>('x');
const buscar = async (_texto: string, _signal: AbortSignal, _pagina: number) => ({ options: [] as Cliente[], hasMore: false });
const crear = async (nombre: string): Promise<Cliente> => ({ id: 1, nombre });
const texto = (t: string) => t;
const numero = (_: number | null | undefined) => {};
const numeros = (_: number[] | undefined) => {};
</script>

<template>
    <KoreSelect
        v-model="form.cliente"
        :options="clientes"
        option-value="id"
        option-label="nombre"
        :filter="(o, busqueda) => o.nombre.includes(busqueda)"
        :creatable="crear"
        @update:model-value="numero"
    >
        <template #option="{ option }">{{ texto(option.nombre) }}</template>
        <template #footer="{ close, search }"><button @click="close()">{{ texto(search) }}</button></template>
    </KoreSelect>
    <KoreSelect v-model="form.cliente" :async="buscar" option-value="id">
        <template #selected="{ option }">{{ texto(option.nombre) }}</template>
    </KoreSelect>
    <KoreSelect v-model="form.ids" :options="clientes" option-value="id" multiple @update:model-value="numeros" />
    <KoreSelect v-model="form.color" :options="['rojo', 'verde']" />
    <KoreSelect v-model="form.color" :options="{ a: 'A' }" />
    <KoreSelect v-model="form.color" async="/clientes" />
    <KoreSelect v-model="form.activo" :options="[{ value: true, label: 'Sí' }]" />
    <KoreSelect v-model="union" :options="[{ value: 'x', label: 'X' }]" />
    <KoreSelect v-model="form.color" :options="grupos" grouped>
        <template #option="{ option }">{{ texto(option.label) }}</template>
    </KoreSelect>

    <!-- @vue-expect-error un string no cabe en un select de números -->
    <KoreSelect v-model="form.color" :options="clientes" option-value="id" />
    <!-- @vue-expect-error una lista necesita `multiple` -->
    <KoreSelect v-model="form.ids" :options="clientes" option-value="id" />
    <!-- @vue-expect-error y `multiple`, una lista -->
    <KoreSelect v-model="form.cliente" :options="clientes" option-value="id" multiple />
</template>
