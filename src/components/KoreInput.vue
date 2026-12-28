<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, onScopeDispose, shallowRef, useAttrs, useTemplateRef, watch } from 'vue';
import { useDomValue } from '../composables/dom-value';
import { CONTROL_ICON_SIZE, CONTROL_SIZE, useField, type KoreFieldProps } from '../composables/field';
import { useKoreConfig, type KoreIconSource } from '../config';
import { replaceText } from '../utils/text';
import KoreField from './KoreField.vue';
import KoreIcon from './KoreIcon.vue';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            type?: string;
            icon?: KoreIconSource;
            iconRight?: KoreIconSource;
            prefix?: string;
            suffix?: string;
            clearable?: boolean;
            /** Giro a la derecha: una comprobación en curso, por ejemplo. */
            loading?: boolean;
            /** Contador de caracteres. Con `maxlength`, «12 de 80». */
            counter?: boolean;
            /** Milisegundos sin teclear antes de actualizar el v-model. Intro y salir del campo no esperan. */
            debounce?: number;
        }
    >(),
    { type: 'text', showError: true, animated: true },
);

// Los atributos (placeholder, autocomplete, class…) van al <input>, como en Blade.
defineOptions({ inheritAttrs: false });

const [model, modifiers] = defineModel<string | number | null, 'trim' | 'number'>();

const slots = defineSlots<{ prefix?(): unknown; suffix?(): unknown }>();
const emit = defineEmits<{ clear: [] }>();

const config = useKoreConfig();
const attrs = useAttrs();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const input = useTemplateRef('input');

const PADDING_LEFT = { sm: 'pl-8', md: 'pl-10', lg: 'pl-11' };
const PADDING_RIGHT = { sm: 'pr-8', md: 'pr-10', lg: 'pr-11' };
const ADDON = { sm: 'px-2 text-xs', md: 'px-3 text-sm', lg: 'px-3.5 text-base' };

// Lo que se ve. Con `debounce` va por delante del v-model.
const text = shallowRef(String(model.value ?? ''));
let timer: ReturnType<typeof setTimeout> | undefined;

function normalize(value: string): string | number {
    const limpio = modifiers.trim ? value.trim() : value;
    if (!modifiers.number || limpio === '') return limpio;
    const numero = Number(limpio);
    return Number.isNaN(numero) ? limpio : numero;
}

watch(model, (value) => {
    // El eco de lo que se acaba de teclear: reescribirlo convertiría «1.0» en «1»
    // a media palabra y movería el cursor.
    if (timer === undefined && value === normalize(text.value)) return;
    clearTimeout(timer);
    timer = undefined;
    text.value = String(value ?? '');
});

function onInput(event: Event): void {
    text.value = (event.target as HTMLInputElement).value;
    // Con un teclado japonés o chino, el texto a medio componer no es un valor.
    if ((event as InputEvent).isComposing) return;
    clearTimeout(timer);
    if (props.debounce) timer = setTimeout(commit, props.debounce);
    else commit();
}

function commit(): void {
    clearTimeout(timer);
    timer = undefined;
    model.value = normalize(text.value);
}

/** Envía ya lo que estuviera esperando. */
function flush(): void {
    if (timer !== undefined) commit();
}

/** Al salir del campo sí se muestra el valor ya normalizado. */
function onChange(): void {
    flush();
    text.value = String(normalize(text.value));
}

onScopeDispose(() => clearTimeout(timer));

const initial = model.value;
const vDomValue = useDomValue<HTMLInputElement>({
    state: () => text.value,
    read: (el) => el.value,
    adopt(el) {
        text.value = el.value;
        commit();
    },
    restore() {
        clearTimeout(timer);
        timer = undefined;
        text.value = String(initial ?? '');
        model.value = initial;
    },
});

const maxlength = computed(() => Number(attrs.maxlength) || null);
const count = computed(() => [...text.value].length);
const counterText = computed(() =>
    maxlength.value
        ? replaceText(config.messages.vue.characters, { count: count.value, max: maxlength.value })
        : String(count.value),
);

// Con prefijo o sufijo, el campo es el GRUPO: él lleva borde, sombra y halo de
// foco, y el <input> de dentro va desnudo.
const grouped = computed(() => Boolean(props.prefix || props.suffix || slots.prefix || slots.suffix));
const hasRight = computed(() => Boolean(props.iconRight || props.clearable || props.loading));
const canClear = computed(
    () => props.clearable && !props.disabled && !props.readonly && text.value !== '',
);

function clear(): void {
    text.value = '';
    commit();
    emit('clear');
    input.value?.focus();
}

defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select(), flush, input });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :data-kore-motion="motion">
        <div
            :class="grouped && ['flex items-stretch overflow-hidden kore-control', hasError && 'kore-invalid']"
            :data-disabled="grouped && disabled ? '' : undefined"
        >
            <span v-if="prefix || $slots.prefix" :class="ADDON[size]" class="flex items-center shrink-0 bg-kore-muted/60 text-kore-muted-fg border-r border-kore-input select-none whitespace-nowrap"><slot name="prefix">{{ prefix }}</slot></span>

            <div class="relative" :class="grouped && 'flex-1 min-w-0'">
                <div v-if="icon" class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <KoreIcon :name="icon" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg" />
                </div>

                <input
                    v-bind="$attrs"
                    v-dom-value
                    :id="fieldId"
                    ref="input"
                    :value="text"
                    :type
                    :name
                    :disabled
                    :readonly
                    :required
                    :aria-busy="loading ? 'true' : ($attrs['aria-busy'] as 'true' | undefined)"
                    :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                    :aria-describedby="describedBy"
                    class="block w-full"
                    :class="[
                        grouped
                            ? 'bg-transparent text-kore-fg placeholder:text-kore-muted-fg border-0 outline-none disabled:cursor-not-allowed'
                            : 'kore-control',
                        CONTROL_SIZE[size],
                        icon && PADDING_LEFT[size],
                        hasRight && PADDING_RIGHT[size],
                    ]"
                    @input="onInput"
                    @compositionend="onInput"
                    @change="onChange"
                    @keydown.enter="flush"
                />

                <div v-if="hasRight" class="absolute inset-y-0 right-0 flex items-center pr-3 gap-1">
                    <button
                        v-if="clearable"
                        v-show="canClear"
                        type="button"
                        :aria-label="config.messages.form.clear"
                        class="text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus rounded-kore-sm"
                        @click="clear"
                    >
                        <X :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
                    </button>
                    <KoreSpinner v-if="loading" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg" />
                    <KoreIcon v-else-if="iconRight" :name="iconRight" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg pointer-events-none" />
                </div>
            </div>

            <span v-if="suffix || $slots.suffix" :class="ADDON[size]" class="flex items-center shrink-0 bg-kore-muted/60 text-kore-muted-fg border-l border-kore-input select-none whitespace-nowrap"><slot name="suffix">{{ suffix }}</slot></span>
        </div>

        <p v-if="counter" data-kore-counter class="mt-1 text-right text-xs text-kore-muted-fg tabular-nums">{{ counterText }}</p>
    </KoreField>
</template>
