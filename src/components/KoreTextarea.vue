<script setup lang="ts">
import { computed, useAttrs, useTemplateRef } from 'vue';
import { CONTROL_SIZE, useField, type KoreFieldProps } from '../composables/field';
import { useTextValue } from '../composables/text-value';
import { useKoreConfig } from '../config';
import { replaceText } from '../utils/text';
import KoreField from './KoreField.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            rows?: number;
            /** Crece con el contenido. */
            autoResize?: boolean;
            /** Filas a partir de las que deja de crecer y se desplaza. */
            maxRows?: number;
            /** Límite de caracteres, con contador. */
            maxLength?: number;
            /** Contador sin límite. */
            counter?: boolean;
            /** Milisegundos sin teclear antes de actualizar el v-model. Salir del campo no espera. */
            debounce?: number;
        }
    >(),
    { showError: true, animated: true },
);

// Los atributos (placeholder, class…) van al <textarea>, como en Blade.
defineOptions({ inheritAttrs: false });

const [model, modifiers] = defineModel<string | null, 'trim'>();

const config = useKoreConfig();
const attrs = useAttrs();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const textarea = useTemplateRef('textarea');

const { text, onInput, onChange, flush, vDomValue } = useTextValue<HTMLTextAreaElement>(model, {
    ...modifiers,
    debounce: () => props.debounce,
});

/** Relleno vertical de CONTROL_SIZE más el borde. */
const EXTRA_HEIGHT = { sm: '0.75rem', md: '1rem', lg: '1.25rem' };
const maxHeight = computed(() =>
    props.autoResize && props.maxRows ? `calc(${props.maxRows} * 1lh + ${EXTRA_HEIGHT[size.value]} + 2px)` : undefined,
);

const limit = computed(() => props.maxLength ?? (Number(attrs.maxlength) || null));
const hasCounter = computed(() => props.counter || props.maxLength !== undefined);
// Con límite se cuenta como `maxlength`, donde un emoji son dos.
const count = computed(() => (limit.value ? text.value.length : [...text.value].length));
const counterText = computed(() =>
    limit.value ? replaceText(config.messages.vue.characters, { count: count.value, max: limit.value }) : String(count.value),
);

defineExpose({ focus: () => textarea.value?.focus(), select: () => textarea.value?.select(), flush, textarea });
</script>

<template>
    <KoreField :label :hint="hasCounter ? undefined : hint" :error-message :field-id :required :data-kore-motion="motion">
        <!-- Para crecer no se mide nada: una copia invisible del texto ocupa la misma
             celda y le da el alto. Vale también en el HTML del servidor, dentro de un
             modal cerrado y al cambiar el ancho, y la página no salta al medir. -->
        <div :class="autoResize && 'grid grid-cols-1'">
            <textarea
                v-bind="$attrs"
                v-dom-value
                :id="fieldId"
                ref="textarea"
                :value="text"
                :name
                :rows="rows ?? config.form.textarea.rows"
                :maxlength="limit ?? undefined"
                :disabled
                :readonly
                :required
                :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                :aria-describedby="describedBy"
                class="block w-full kore-control"
                :class="[
                    CONTROL_SIZE[size],
                    autoResize ? 'col-start-1 row-start-1 resize-none' : 'resize-y',
                    autoResize && !maxRows && 'overflow-hidden',
                ]"
                :style="maxHeight && { maxHeight }"
                @input="onInput"
                @compositionend="onInput"
                @change="onChange"
            />
            <div
                v-if="autoResize"
                aria-hidden="true"
                data-kore-mirror
                class="col-start-1 row-start-1 invisible min-w-0 overflow-hidden whitespace-pre-wrap wrap-break-word border border-transparent"
                :class="[CONTROL_SIZE[size], $attrs.class]"
                :style="maxHeight && { maxHeight }"
            >{{ text }}&#8203;</div>
        </div>

        <div v-if="hasCounter" class="mt-1 flex items-start justify-between gap-3">
            <p v-if="hint && !hasError" :id="`${fieldId}-hint`" class="text-sm text-kore-muted-fg">{{ hint }}</p>
            <span v-else />
            <span data-kore-counter class="shrink-0 text-xs text-kore-muted-fg tabular-nums">{{ counterText }}</span>
        </div>
    </KoreField>
</template>
