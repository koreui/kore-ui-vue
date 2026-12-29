<script setup lang="ts">
import { Check, X } from '@lucide/vue';
import { computed } from 'vue';
import { useKoreConfig, type KoreIconSource } from '../../config';
import KoreIcon from '../KoreIcon.vue';

export type StepStatus = 'pending' | 'active' | 'complete' | 'error';

const props = defineProps<{ number: number; label?: string; icon?: KoreIconSource; status: StepStatus; current: boolean; disabled: boolean; blocked: boolean }>();
defineEmits<{ select: [] }>();

const { messages } = useKoreConfig();
const STATUS = {
    active: 'border-kore-primary bg-kore-primary text-kore-primary-fg',
    complete: 'border-kore-success bg-kore-success text-kore-success-fg',
    error: 'border-kore-destructive bg-kore-destructive text-kore-destructive-fg',
    pending: 'border-kore-input bg-kore-field text-kore-muted-fg',
};
/** El color y el icono no los oye nadie: el estado va en el nombre. */
const name = computed(() => {
    const status = props.status === 'complete' ? messages.vue.step_complete : props.status === 'error' ? messages.vue.step_error : null;
    return [props.label || `${messages.ui.step} ${props.number}`, status].filter(Boolean).join(', ');
});
</script>

<template>
    <button
        type="button"
        class="relative flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold tabular-nums kore-transition-base kore-focus disabled:cursor-not-allowed disabled:opacity-50"
        :class="[STATUS[status], current && 'shadow-[0_0_0_4px_var(--kore-ring-halo)]', blocked ? 'cursor-not-allowed' : 'cursor-pointer']"
        :disabled
        :aria-disabled="blocked || undefined"
        :aria-current="current ? 'step' : undefined"
        :aria-label="name"
        @click="$emit('select')"
    >
        <Check v-if="status === 'complete'" class="size-4" stroke-width="3" aria-hidden="true" />
        <X v-else-if="status === 'error'" class="size-4" stroke-width="3" aria-hidden="true" />
        <KoreIcon v-else-if="icon" :name="icon" size="md" />
        <template v-else>{{ number }}</template>
    </button>
</template>
