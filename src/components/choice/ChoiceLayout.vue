<script setup lang="ts">
import type { KoreChoiceVariant } from '../../composables/choice';
import type { KoreSize } from '../../config';

/** Pulsar la descripción es pulsar el control, menos en sus enlaces. No es otra `<label>`: entraría en el nombre. */
function press(event: MouseEvent): void {
    if (!(event.target as Element).closest('a, button')) document.getElementById(props.fieldId)?.click();
}

/** El control con su etiqueta, su descripción y su error. La raíz lleva `kore-checkbox`, `kore-radio` o `kore-toggle`: por ahí apaga el tema el movimiento. */
const props = defineProps<{
    fieldId: string;
    label?: string;
    description?: string;
    labelPosition?: 'left' | 'right';
    size: KoreSize;
    disabled?: boolean;
    required?: boolean;
    errorMessage?: string | null;
    variant?: KoreChoiceVariant;
    /** El interruptor: más hueco, y la etiqueta baja hasta el centro de la pista. */
    wide?: boolean;
}>();

defineSlots<{ default(): unknown; label?(): unknown; description?(): unknown }>();

const LABEL_SIZE = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };
</script>

<template>
    <div>
        <div
            class="flex items-start"
            :class="[
                wide ? 'gap-3' : 'gap-2',
                labelPosition === 'left' && 'flex-row-reverse justify-end',
                variant === 'card' &&
                    'relative h-full rounded-kore-md border border-kore-input bg-kore-field p-3 kore-transition has-[:checked]:border-kore-primary has-[:checked]:bg-kore-primary/5',
                variant === 'card' && !disabled && 'hover:border-kore-input-hover',
            ]"
        >
            <slot />

            <div
                v-if="label || description || $slots.label || $slots.description"
                class="select-none"
                :class="[variant === 'card' && 'min-w-0 flex-1 [&_:is(a,button)]:relative [&_:is(a,button)]:z-10', wide && 'pt-0.5']"
            >
                <!-- `block`: en línea, hereda el alto de línea de la página y cae por debajo del control.
                     En la tarjeta, la etiqueta se estira por encima: se pulsa entera, menos sus enlaces. -->
                <label
                    v-if="label || $slots.label"
                    :for="fieldId"
                    class="block font-medium text-kore-fg"
                    :class="[
                        LABEL_SIZE[size],
                        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                        variant === 'card' && 'after:absolute after:inset-0',
                    ]"
                ><slot name="label">{{ label }}</slot><span v-if="required" class="text-kore-destructive-text ml-0.5" aria-hidden="true">*</span></label>
                <p
                    v-if="description || $slots.description"
                    :id="`${fieldId}-description`"
                    class="text-xs text-kore-muted-fg mt-0.5"
                    :class="disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'"
                    @click="press"
                ><slot name="description">{{ description }}</slot></p>
            </div>
        </div>

        <p v-if="errorMessage" :id="`${fieldId}-error`" class="mt-1 text-sm text-kore-destructive-text" role="alert">{{ errorMessage }}</p>
    </div>
</template>
