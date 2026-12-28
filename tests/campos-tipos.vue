<script setup lang="ts">
/** Los tipos vistos desde una plantilla. Solo lo comprueba `npm run types:check`; no se monta. */
import { useForm } from '@inertiajs/vue3';
import { KoreInputOtp, KoreMaskable, KoreRange, KoreRating, KoreTagInput } from '../src';

const form = useForm({ tel: '', codigo: '', temas: [] as string[], volumen: 10, precio: [0, 10], nota: null as number | null });
</script>

<template>
    <KoreMaskable v-model="form.tel" :mask="['##', '###']" :tokens="{ H: /[0-9a-f]/i }" />
    <KoreInputOtp v-model="form.codigo" :separator-after="[2, 4]" @complete="(c) => c.length" />
    <KoreTagInput v-model="form.temas" :validate="(t) => t.length > 2 || 'Muy corta'"><template #tag="{ tag }">{{ tag.length }}</template></KoreTagInput>
    <KoreRange v-model="form.volumen" :marks="[0, { value: 50, label: 'Medio' }]" />
    <KoreRange v-model="form.precio" range :format="(v) => v.toFixed(2)" />
    <KoreRating v-model="form.nota" allow-half />
    <!-- @vue-expect-error dos asas no caben en un número -->
    <KoreRange v-model="form.volumen" range />
    <!-- @vue-expect-error un asa no devuelve una lista -->
    <KoreRange v-model="form.precio" />
</template>
