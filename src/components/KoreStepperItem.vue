<!-- El contenido de un paso. Su círculo lo pinta `KoreStepper`, que lee estas props del slot. -->
<script setup lang="ts">
import { computed, inject } from 'vue';
import { domId, useInvalidReveal, useLazyPanel, type KoreLazy } from '../composables/lazy-panel';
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

const stepper = inject(KORE_STEPPER, null);
const key = computed(() => String(props.id));
if (process.env.NODE_ENV !== 'production' && (!stepper || props.id === undefined)) {
    console.warn('[kore-ui] Un KoreStepperItem tiene que estar directamente en el slot de su KoreStepper, no dentro de otro componente.');
}

const isActive = computed(() => !stepper || stepper.current.value === key.value);
const isRendered = useLazyPanel(() => props.lazy, () => isActive.value);
const onInvalid = useInvalidReveal(() => isActive.value, () => stepper?.reveal(key.value));
</script>

<template>
    <div v-show="isActive" :id="stepper ? domId(stepper.base, 'step', key) : undefined" tabindex="-1" class="outline-none" @invalid.capture="onInvalid"><slot v-if="isRendered" /></div>
</template>
