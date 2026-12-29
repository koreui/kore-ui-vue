<script setup lang="ts">
import { Check, ChevronDown } from '@lucide/vue';
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { fieldPropsOf, useField, type KoreFieldProps } from '../composables/field';
import { useKoreConfig } from '../config';
import { isLight, parseHex } from '../utils/color';
import PickerField from './date/PickerField.vue';

/** Con `label`, es lo que se lee en el campo y lo que oye un lector de pantalla. */
export type KoreSwatch = string | { value: string; label: string };

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            placeholder?: string;
            clearable?: boolean;
            colors?: readonly KoreSwatch[];
            columns?: number;
            /** Permite un color fuera de la paleta. */
            allowCustom?: boolean;
            /** La paleta, siempre a la vista. */
            inline?: boolean;
        }
    >(),
    // `undefined` y no el `false` de Vue: así se aplica el de la configuración.
    { clearable: true, allowCustom: undefined, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

/** El de la paleta, tal como se ha escrito en ella; uno propio, como `#rrggbb`. */
const model = defineModel<string | null>();

const PALETTE = [
    '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#10b981', '#14b8a6',
    '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
    '#f43f5e', '#78716c', '#737373', '#000000', '#ffffff', '#94a3b8', '#64748b', '#475569',
];

const { messages, form } = useKoreConfig();
const { size } = useField(props);
const field = useTemplateRef('field');
const grid = useTemplateRef('grid');
const customId = useId();

const locked = computed(() => Boolean(props.disabled || props.readonly));
const columns = computed(() => props.columns ?? form.colorPicker.columns);
const custom = computed(() => props.allowCustom ?? form.colorPicker.allowCustom);
const swatches = computed(() =>
    (props.colors ?? PALETTE).map((color) => {
        const { value, label } = typeof color === 'string' ? { value: color, label: color } : color;
        return { value, label, active: same(value, model.value), light: isLight(value) };
    }),
);
const selected = computed(() => swatches.value.findIndex((swatch) => swatch.active));

function same(a: string, b: unknown): boolean {
    return a === b || (parseHex(a) !== null && parseHex(a) === parseHex(b));
}

const initial = model.value;
/** Al limpiar se devuelve el mismo vacío que había: si no, `isDirty` daría el formulario por tocado. */
const empty = initial === '' ? '' : null;

function pick(value: string): void {
    if (locked.value) return;
    model.value = value;
    if (!props.inline) field.value?.hide(true);
}

// ── Un color propio ─────────────────────────────────────────────────────────

const draft = shallowRef('');
const rejected = shallowRef(false);
const draftHex = computed(() => parseHex(draft.value));

function resetDraft(): void {
    draft.value = model.value ?? '';
    rejected.value = false;
}
watch(model, resetDraft, { immediate: true });

function onDraft(event: Event): void {
    draft.value = (event.target as HTMLInputElement).value;
    rejected.value = false;
}

function applyDraft(): void {
    if (draftHex.value) pick(draftHex.value);
    else rejected.value = true;
}

// ── Teclado ─────────────────────────────────────────────────────────────────

const cursor = shallowRef(0);
const tabStop = computed(() => Math.min(cursor.value, swatches.value.length - 1));
watch(selected, (at) => (cursor.value = Math.max(at, 0)), { immediate: true });

function focusSwatch(at: number): void {
    cursor.value = at;
    void nextTick(() => grid.value?.querySelectorAll<HTMLElement>('button')[at]?.focus());
}

function onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const last = swatches.value.length - 1;
    const forward = getComputedStyle(event.currentTarget as Element).direction === 'rtl' ? -1 : 1;
    const steps: Record<string, number> = { ArrowLeft: -forward, ArrowRight: forward, ArrowUp: -columns.value, ArrowDown: columns.value, Home: -last, End: last };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = tabStop.value + step;
    // Arriba y abajo no cambian de columna al llegar al borde.
    if (event.key === 'Home' || event.key === 'End') focusSwatch(Math.min(Math.max(next, 0), last));
    else if (next >= 0 && next <= last) focusSwatch(next);
}

const MAX_WIDTH = { sm: 'max-w-6', md: 'max-w-7', lg: 'max-w-9' };
const COLUMN = { sm: '1.5rem', md: '1.75rem', lg: '2.25rem' };

defineExpose({
    focus: () => (props.inline ? focusSwatch(tabStop.value) : field.value?.focus()),
    open: () => field.value?.show(),
    close: () => field.value?.hide(),
});
</script>

<template>
    <PickerField
        v-bind="{ ...$attrs, ...fieldPropsOf(props) }"
        ref="field"
        :placeholder="placeholder ?? messages.form.pick_color"
        :clearable
        :inline
        :text="swatches[selected]?.label ?? model ?? ''"
        :values="[model ?? '']"
        :icon="locked ? undefined : ChevronDown"
        icon-turns
        wide
        :panel-label="messages.form.pick_color"
        @clear="model = empty"
        @written="model = $event[0] || empty"
        @reset="model = initial"
        @enter="focusSwatch(Math.max(selected, 0))"
        @hidden="resetDraft"
    >
        <template #leading>
            <span
                data-kore-color
                class="size-5 shrink-0 rounded-kore-sm border border-kore-border"
                :class="!model && 'bg-kore-muted'"
                :style="{ backgroundColor: model || undefined }"
                aria-hidden="true"
            />
        </template>

        <template #panel>
            <div
                ref="grid"
                role="group"
                :aria-label="messages.form.pick_color"
                class="grid gap-1.5"
                :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, minWidth: inline ? undefined : `min(100%, calc(${columns} * (${COLUMN[size]} + 0.375rem) - 0.375rem))` }"
                @keydown="onKeydown"
            >
                <button
                    v-for="(swatch, i) in swatches"
                    :key="swatch.value"
                    type="button"
                    :tabindex="i === tabStop ? 0 : -1"
                    :disabled
                    :title="swatch.label"
                    :aria-label="swatch.label"
                    :aria-pressed="swatch.active"
                    :aria-disabled="readonly || undefined"
                    class="forced-color-adjust-none flex aspect-square w-full items-center justify-center rounded-kore-sm border border-kore-border/50 kore-transition kore-focus"
                    :class="[MAX_WIDTH[size], !locked && 'hover:scale-110', readonly && 'cursor-default']"
                    :style="{ backgroundColor: swatch.value, color: swatch.light ? '#000' : '#fff' }"
                    @focus="cursor = i"
                    @click="pick(swatch.value)"
                >
                    <Check v-if="swatch.active" class="size-3.5" aria-hidden="true" />
                </button>
            </div>

            <div v-if="custom" class="mt-3 flex items-center gap-2 border-t border-kore-border pt-3">
                <!-- El selector del sistema, que además trae cuentagotas. -->
                <input
                    type="color"
                    :value="draftHex ?? '#000000'"
                    :disabled="locked"
                    :title="messages.vue.full_palette"
                    :aria-label="messages.vue.full_palette"
                    class="size-8 shrink-0 cursor-pointer rounded-kore-sm border border-kore-border bg-transparent p-0.5 kore-focus disabled:cursor-not-allowed"
                    :class="!draftHex && '[&::-moz-color-swatch]:opacity-0 [&::-webkit-color-swatch]:opacity-0'"
                    @input="onDraft"
                    @change="applyDraft"
                />
                <input
                    :id="customId"
                    type="text"
                    maxlength="7"
                    autocomplete="off"
                    spellcheck="false"
                    placeholder="#000000"
                    :value="draft"
                    :disabled
                    :readonly
                    :aria-label="messages.form.custom_color"
                    :aria-invalid="rejected || undefined"
                    class="w-0 min-w-24 flex-1 rounded-kore-sm px-2 py-1 text-sm kore-control pointer-coarse:text-base"
                    @input="onDraft"
                    @keydown.enter.prevent="applyDraft"
                />
                <button
                    type="button"
                    :disabled="locked"
                    class="rounded-kore-sm border border-transparent bg-kore-primary px-2.5 py-1 text-sm font-medium text-kore-primary-fg shadow-kore-solid kore-transition kore-focus hover:bg-kore-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                    @click="applyDraft"
                >
                    {{ messages.form.apply }}
                </button>
            </div>

            <button
                v-if="inline && clearable && model && !locked"
                type="button"
                class="mt-2 rounded-kore-sm text-xs text-kore-muted-fg underline-offset-2 kore-transition kore-focus hover:text-kore-fg hover:underline"
                @click="model = empty"
            >
                {{ messages.form.clear }}
            </button>
        </template>
    </PickerField>
</template>
