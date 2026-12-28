<script setup lang="ts">
/** Los tipos vistos desde una plantilla. Solo lo comprueba `npm run types:check`; no se monta. */
import { useForm } from '@inertiajs/vue3';
import { createUploader, KoreEditor, KoreProse } from '../src';

const form = useForm({ cuerpo: '', resumen: null as string | null });
const subir = createUploader<{ url: string }>('/imagenes');
</script>

<template>
    <KoreEditor v-model="form.cuerpo" :toolbar="['bold', '|', 'link']" :formats="['bold', 'link']" @failed="(f, e) => [f.name, e]" />
    <KoreEditor v-model="form.resumen" format="markdown" :upload="subir"><template #tools="{ insertText, flags }"><button @click="insertText(String(flags.bold))" /></template></KoreEditor>
    <KoreProse :html="form.cuerpo" :formats="['bold']" />
    <!-- @vue-expect-error no existe ese botón -->
    <KoreEditor v-model="form.cuerpo" :toolbar="['tabla']" />
</template>
