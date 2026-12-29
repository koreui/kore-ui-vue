<script setup lang="ts">
import { Star } from '@lucide/vue';
import { computed, nextTick, shallowRef, useAttrs, useTemplateRef } from 'vue';
import { useField, withError, type KoreFieldProps } from '../composables/field';
import { useRequired } from '../composables/required';
import { useSelectForm } from '../composables/select-form';
import { useKoreConfig, type KoreIconSource } from '../config';
import { localeTag, replaceText } from '../utils/text';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            stars?: number;
            allowHalf?: boolean;
            /** Pulsar la nota que ya hay la quita. */
            clearable?: boolean;
            /** Otro dibujo en lugar de la estrella. */
            icon?: KoreIconSource;
            /** Qué significa cada nota: `['Mala', 'Regular', 'Buena']`. Se ve al lado. */
            labels?: readonly string[];
        }
    >(),
    { clearable: undefined, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

/** Detrás de las estrellas: «(128 opiniones)», por ejemplo. */
defineSlots<{ default?(props: { value: number; label: string }): unknown }>();

const model = defineModel<number | string | null>();

const { messages, form } = useKoreConfig();
const attrs = useAttrs();
/** `required`: el control no lo valida el navegador. */
const guard = useRequired({
    required: () => Boolean(props.required && !locked.value),
    empty: () => !value.value,
    shows: () => props.showError !== false,
    focus: () => focus(),
});
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(withError(props, () => guard.missing.value));
const root = useTemplateRef('root');
const total = computed(() => props.stars ?? form.rating.stars);
const canClear = computed(() => props.clearable ?? form.rating.clearable);

const STAR = { sm: 'size-4', md: 'size-5', lg: 'size-7' };
const GAP = { sm: 'gap-0.5', md: 'gap-1', lg: 'gap-1.5' };

const value = computed(() => Number(model.value) || 0);
const preview = shallowRef<number | null>(null);
const shown = computed(() => preview.value ?? value.value);
const step = computed(() => (props.allowHalf ? 0.5 : 1));
const locked = computed(() => Boolean(props.disabled || props.readonly));

const initial = model.value;
/** Al quitar la nota se devuelve el mismo vacío que había, `null` o `0`. */
const empty = initial === null || initial === undefined ? null : 0;

/** De 0 a 1, cuánto se rellena una estrella. Una media de 4,3 se ve como 4,3. */
const fillOf = (star: number): number => Math.min(1, Math.max(0, shown.value - star + 1));

const number = computed(() => new Intl.NumberFormat(localeTag(form.number.locale), { maximumFractionDigits: 1 }));
const labelOf = (score: number): string => (score > 0 ? (props.labels?.[Math.ceil(score) - 1] ?? '') : '');

function nameOf(score: number): string {
    const name = replaceText(messages.form.rating_stars, { n: number.value.format(score), total: total.value });
    return [name, labelOf(score)].filter(Boolean).join(', ');
}

/** Las notas que caben en una estrella: su mitad y su entero, o solo su entero. */
const scoresIn = (star: number): number[] => (props.allowHalf ? [star - 0.5, star] : [star]);

/** El botón al que se llega con el tabulador. */
const current = computed(() => (value.value > 0 ? Math.min(total.value, Math.ceil(value.value / step.value) * step.value) : step.value));

function rate(score: number): void {
    if (locked.value) return;
    preview.value = null;
    model.value = score === value.value ? (canClear.value ? empty : score) : score;
}

function onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const digit = /^[1-9]$/.test(event.key) ? Number(event.key) : 0;
    const isRtl = root.value !== null && getComputedStyle(root.value).direction === 'rtl';
    let score: number;
    if (event.key === (isRtl ? 'ArrowLeft' : 'ArrowRight') || event.key === 'ArrowUp') score = value.value + step.value;
    else if (event.key === (isRtl ? 'ArrowRight' : 'ArrowLeft') || event.key === 'ArrowDown') score = value.value - step.value;
    else if (event.key === 'Home') score = step.value;
    else if (event.key === 'End') score = total.value;
    else if (digit && digit <= total.value) score = digit;
    else if (['Backspace', 'Delete', '0'].includes(event.key) && canClear.value) score = 0;
    else return;
    event.preventDefault();
    if (score > 0) score = Math.min(total.value, Math.max(step.value, Math.round(score / step.value) * step.value));
    // Con las flechas no se baja de la primera nota: quitarla es otra tecla.
    else if (event.key.startsWith('Arrow')) return;
    if (score !== value.value) model.value = score || empty;
    void nextTick(focus);
}

function focus(): void {
    root.value?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
}

useSelectForm({
    root,
    values: () => (props.name ? [value.value ? String(model.value) : ''] : []),
    multiple: () => false,
    onWrite: ([written]) => (model.value = written ? Number(written) : empty),
    onReset: () => (model.value = initial),
});

defineExpose({ focus });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="focus">
        <div v-bind="$attrs" ref="root" class="relative flex flex-wrap items-center gap-x-2 gap-y-1">
            <input v-if="name" type="hidden" :name :value="value ? model : ''" :disabled :form="(attrs.form as string | undefined)" />

            <RequiredInput :guard :form="(attrs.form as string | undefined)" />
            <div
                :id="fieldId"
                :role="readonly ? 'img' : 'radiogroup'"
                :aria-labelledby="label && !readonly ? `${fieldId}-label` : undefined"
                :aria-label="readonly ? `${label ?? messages.form.rating}: ${nameOf(value)}` : label ? undefined : messages.form.rating"
                :aria-describedby="describedBy"
                :aria-invalid="!readonly && hasError ? 'true' : undefined"
                :aria-required="!readonly && required ? 'true' : undefined"
                :aria-disabled="disabled ? 'true' : undefined"
                class="inline-flex flex-wrap items-center"
                :class="[GAP[size], disabled && 'cursor-not-allowed opacity-50']"
                @pointerleave="preview = null"
            >
                <!-- La zona que se pulsa mide 24px como poco, sea como sea la estrella. -->
                <span
                    v-for="star in total"
                    :key="star"
                    class="relative inline-flex min-h-6 min-w-6 items-center justify-center"
                    :class="!locked && 'pointer-coarse:min-h-9 pointer-coarse:min-w-9'"
                >
                    <span class="relative inline-flex" aria-hidden="true">
                        <KoreIcon :name="icon ?? Star" :class="STAR[size]" class="text-kore-muted-fg/50" />
                        <span
                            v-if="fillOf(star)"
                            data-kore-star
                            class="absolute inset-0"
                            :class="fillOf(star) < 1 && '[clip-path:inset(0_var(--kore-cut)_0_0)] rtl:[clip-path:inset(0_0_0_var(--kore-cut))]'"
                            :style="{ '--kore-cut': `${(1 - fillOf(star)) * 100}%` }"
                        >
                            <KoreIcon :name="icon ?? Star" :class="STAR[size]" class="fill-kore-warning text-kore-warning-text" />
                        </span>
                    </span>

                    <template v-if="!readonly">
                        <button
                            v-for="(score, half) in scoresIn(star)"
                            :key="score"
                            type="button"
                            role="radio"
                            :aria-label="nameOf(score)"
                            :aria-checked="score === value"
                            :tabindex="score === current ? 0 : -1"
                            :disabled
                            class="absolute inset-y-0 rounded-kore-sm kore-focus touch-manipulation enabled:cursor-pointer"
                            :class="allowHalf ? ['w-1/2', half ? 'end-0' : 'start-0'] : 'inset-x-0'"
                            @click="rate(score)"
                            @pointerenter="$event.pointerType === 'mouse' && !disabled && (preview = score)"
                            @keydown="onKeydown"
                        />
                    </template>
                </span>
            </div>

            <span v-if="labels?.length" class="text-sm text-kore-muted-fg" aria-hidden="true">{{ labelOf(shown) }}</span>
            <slot :value :label="labelOf(value)" />
        </div>
    </KoreField>
</template>
