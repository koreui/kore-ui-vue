<script setup lang="ts">
withDefaults(
    defineProps<{
        label?: string;
        hint?: string;
        errorMessage?: string | null;
        fieldId?: string;
        required?: boolean;
        /**
         * `false` cuando lo que envuelve no es un control etiquetable (un
         * `role="radiogroup"`, un combobox): el grupo se nombra con
         * `aria-labelledby="<fieldId>-label"`.
         */
        labelable?: boolean;
    }>(),
    { labelable: true },
);

defineEmits<{ labelClick: [event: MouseEvent] }>();
</script>

<template>
    <div class="kore-field">
        <label
            v-if="label"
            :id="fieldId && `${fieldId}-label`"
            :for="labelable ? fieldId : undefined"
            class="block text-sm font-medium text-kore-fg mb-1"
            @click="$emit('labelClick', $event)"
        >
            {{ label }}
            <span v-if="required" class="text-kore-destructive-text ml-0.5" aria-hidden="true">*</span>
        </label>

        <slot />

        <p v-if="errorMessage" :id="fieldId && `${fieldId}-error`" class="mt-1 text-sm text-kore-destructive-text" role="alert">{{ errorMessage }}</p>
        <p v-else-if="hint" :id="fieldId && `${fieldId}-hint`" class="mt-1 text-sm text-kore-muted-fg">{{ hint }}</p>
    </div>
</template>
