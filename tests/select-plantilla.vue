<script setup lang="ts">
/** Lo que escribe un consumidor: atributos booleanos sin valor. Montar con `props` no pasa por aquí. */
import { reactive } from 'vue';
import { KoreSelect } from '../src';

const opciones = ['prensa', 'radio', 'tele'];
const v = reactive({ varios: [] as string[], uno: 'prensa', nativo: [] as string[] });

defineExpose({ v });
</script>

<template>
    <form>
        <KoreSelect id="varios" v-model="v.varios" :options="opciones" multiple searchable clearable creatable select-all virtual />
        <KoreSelect id="uno" v-model="v.uno" :options="opciones" />
        <KoreSelect id="nativo" v-model="v.nativo" :options="opciones" native multiple />
        <KoreSelect id="grupos" :options="{ A: ['1'], B: ['2'] }" grouped />
        <KoreSelect id="apagado" name="apagado" :options="opciones" disabled />
        <KoreSelect id="lectura" name="lectura" :options="opciones" readonly required label="Lectura" />
        <KoreSelect id="limpiar" model-value="radio" :options="opciones" clearable />
    </form>
</template>
