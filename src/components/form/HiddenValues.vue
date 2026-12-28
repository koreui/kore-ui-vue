<!-- Los valores de un campo compuesto, para el formulario que lo contiene. Los atiende `useSelectForm`. -->
<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
    name?: string;
    values: readonly (string | number)[];
    /** El campo guarda una lista: van como `nombre[]`. */
    list?: boolean;
    disabled?: boolean;
    form?: string;
}>();

const formName = computed(() => (props.list && !props.name?.endsWith('[]') ? `${props.name}[]` : props.name));
</script>

<template>
    <template v-if="name">
        <input v-for="(value, i) in values" :key="i" type="hidden" :name="formName" :value :disabled :form />
        <!-- Deshabilitada no se envía. Sirve para enterarse de que Inertia reinicia una lista vacía, que no tiene otro input. -->
        <input v-if="list" type="checkbox" hidden disabled data-kore-sentinel aria-hidden="true" :name="formName" :form />
    </template>
</template>
