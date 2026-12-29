<script setup lang="ts" generic="O extends KoreSelectList = never[], K extends string = 'value'">
import { computed, useAttrs, useTemplateRef, watch, type PropType, type Ref } from 'vue';
import { CHECKBOX_GROUP, repaint, sameValue, toggleValue } from '../composables/choice';
import { useChoiceGroup, type KoreChoiceGroupProps } from '../composables/choice-group';
import type { KoreSelectItem, KoreSelectList, KoreSelectModel } from '../composables/select-options';
import { withError } from '../composables/field';
import { useRequired } from '../composables/required';
import { useKoreConfig } from '../config';
import KoreCheckbox from './KoreCheckbox.vue';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';

type Item = NoInfer<KoreSelectItem<O>>;
type Model = NoInfer<KoreSelectModel<KoreSelectItem<O>, K, true>>;

const props = withDefaults(
    defineProps<
        KoreChoiceGroupProps & {
            /** Los mismos formatos que `KoreSelect`. Sin ellas, las opciones van en el slot. */
            options?: O;
            optionValue?: K;
            /** Máximo de marcadas: al llegar, las demás se deshabilitan. */
            max?: number;
            /** Casilla para marcar o quitar todas las de `options`. Con `max` no aparece. */
            selectAll?: boolean;
        }
    >(),
    { showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

defineSlots<{
    /** Las opciones escritas a mano, con `<KoreCheckbox :value>`. */
    default?(): unknown;
    option?(props: { option: Item; label: string; checked: boolean }): unknown;
    description?(props: { option: Item; checked: boolean }): unknown;
}>();

const typedModel = defineModel({ type: null as unknown as PropType<Model | null>, default: undefined });
const model = typedModel as unknown as Ref<unknown[] | null | undefined>;

const config = useKoreConfig();
const root = useTemplateRef('root');

// `<Form>` de Inertia reinicia las casillas una a una en el mismo instante, y el
// v-model no trae el cambio anterior hasta el siguiente repintado.
let latest = model.value ?? [];
watch(model, (value) => (latest = value ?? []), { flush: 'sync' });

function write(values: unknown[]): void {
    latest = values;
    model.value = values;
}

const has = (value: unknown): boolean => (model.value ?? []).some((v) => sameValue(v, value));
const initial = [...latest];

const attrs = useAttrs();
const guard = useRequired({
    required: () => Boolean(props.required && !props.disabled && !props.readonly),
    empty: () => !model.value?.length,
    shows: () => props.showError !== false,
    focus: () => focus(),
});
const { group, options, fieldId, size, errorMessage, describedBy, motion } = useChoiceGroup(CHECKBOX_GROUP, withError(props, () => guard.missing.value) as typeof props, {
    has,
    choose(value, checked) {
        write(toggleValue(latest, value, checked, initial));
    },
    // Lo pide cada casilla del grupo; con la primera basta.
    reset: () => (latest.length === initial.length && latest.every((v, i) => v === initial[i])) || write([...initial]),
    name: () => (props.name && !props.name.endsWith('[]') ? `${props.name}[]` : props.name),
    full: () => props.max !== undefined && (model.value ?? []).length >= props.max,
});

// Si quien recibe el v-model no acepta el cambio, `latest` se queda por delante.
group.paint.add(() => (latest = model.value ?? []));

// ── Marcar todas ────────────────────────────────────────────────────────────

const selectable = computed(() => options.value.filter((o) => !o.disabled));
const all = computed(() => selectable.value.length > 0 && selectable.value.every((o) => has(o.value)));
const some = computed(() => selectable.value.some((o) => has(o.value)));

function toggleAll(): void {
    const others = latest.filter((v) => !selectable.value.some((o) => sameValue(o.value, v)));
    write(all.value ? others : [...others, ...selectable.value.map((o) => o.value)]);
    void repaint(() => {}, group);
}

function focus(): void {
    root.value?.querySelector<HTMLInputElement>('input[type="checkbox"]:enabled:not([data-kore-required])')?.focus();
}

defineExpose({ focus });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="focus">
        <div
            :id="fieldId"
            v-bind="$attrs"
            ref="root"
            role="group"
            :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
            :aria-describedby="describedBy"
            :aria-disabled="disabled ? 'true' : undefined"
            class="relative" :class="inline ? 'flex flex-wrap gap-4' : 'grid gap-2'"
        >
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />
            <!-- Sin `value` no es una opción del grupo, y sin `name` no se envía. -->
            <KoreCheckbox
                v-if="selectAll && max === undefined && options.length"
                :label="config.messages.vue.select_all"
                :size
                :disabled
                :readonly
                :model-value="all"
                :indeterminate="some && !all"
                data-kore-select-all
                @update:model-value="toggleAll"
            />
            <slot>
                <KoreCheckbox
                    v-for="o in options"
                    :key="o.id"
                    :value="o.value"
                    :label="o.label"
                    :description="o.description"
                    :disabled="o.disabled"
                >
                    <template v-if="$slots.option" #default><slot name="option" :option="o.raw as Item" :label="o.label" :checked="has(o.value)" /></template>
                    <template v-if="$slots.description" #description><slot name="description" :option="o.raw as Item" :checked="has(o.value)" /></template>
                </KoreCheckbox>
            </slot>
        </div>
    </KoreField>
</template>
