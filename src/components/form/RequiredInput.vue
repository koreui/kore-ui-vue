<!-- La casilla que frena el envío de un campo obligatorio vacío. Lo atiende `useRequired`. -->
<script setup lang="ts">
import type { RequiredGuard } from '../../composables/required';

defineProps<{ guard: RequiredGuard; form?: string }>();
</script>

<template>
    <!-- Sin `hidden`: el navegador no puede enfocar lo que no se ve. Casilla y no texto: un segundo campo de texto quita el envío con Intro. -->
    <input
        v-if="guard.active()"
        type="checkbox"
        required
        tabindex="-1"
        aria-hidden="true"
        data-kore-required
        :form
        class="pointer-events-none absolute bottom-0 left-1/2 size-px border-0 p-0 opacity-0"
        @invalid="guard.onInvalid"
        @focus="guard.onFocus"
        @keydown="guard.onKeydown"
    />
</template>
