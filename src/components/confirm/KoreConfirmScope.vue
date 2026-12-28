<script setup lang="ts">
/** Lo de dentro usa otra cola de preguntas: la de las que salen encima. */
import { provide } from 'vue';
import { KORE_CONFIRM, type ConfirmHost } from '../../composables/confirm';

const props = defineProps<{ store: ConfirmHost }>();

provide(KORE_CONFIRM, props.store);
</script>

<template>
    <slot />
</template>
