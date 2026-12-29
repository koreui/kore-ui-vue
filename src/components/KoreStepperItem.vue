<!-- El contenido de un paso. Su círculo lo pinta `KoreStepper`, que lee estas props del slot. -->
<script setup lang="ts">
import { computed, inject } from 'vue';
import { useLazyPanel, type KoreLazy } from '../composables/lazy-panel';
import type { KoreIconSource } from '../config';
import { KORE_STEPPER, type KoreStepId } from './KoreStepper.vue';

const props = defineProps<{
    id?: KoreStepId;
    label?: string;
    description?: string;
    icon?: KoreIconSource;
    /** Sin él se deduce: lo que queda atrás está completo. */
    status?: 'pending' | 'complete' | 'error';
    disabled?: boolean;
    lazy?: KoreLazy;
}>();

const current = inject(KORE_STEPPER, null);
if (process.env.NODE_ENV !== 'production' && (!current || props.id === undefined)) {
    console.warn('[kore-ui] Un KoreStepperItem tiene que estar directamente en el slot de su KoreStepper, no dentro de otro componente.');
}

const isActive = computed(() => !current || current.value === String(props.id));
const isRendered = useLazyPanel(() => props.lazy, () => isActive.value);
</script>

<template>
    <div v-show="isActive"><slot v-if="isRendered" /></div>
</template>
