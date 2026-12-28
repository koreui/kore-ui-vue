<script setup lang="ts" generic="O extends KoreSelectList = never[], K extends string = 'value'">
import { useId, useTemplateRef, type PropType, type Ref } from 'vue';
import { RADIO_GROUP, sameValue } from '../composables/choice';
import { useChoiceGroup, type KoreChoiceGroupProps } from '../composables/choice-group';
import type { KoreSelectItem, KoreSelectList, KoreSelectModel } from '../composables/select-options';
import KoreField from './KoreField.vue';
import KoreRadio from './KoreRadio.vue';

type Item = NoInfer<KoreSelectItem<O>>;
type Model = NoInfer<KoreSelectModel<KoreSelectItem<O>, K, false>>;

const props = withDefaults(
    defineProps<
        KoreChoiceGroupProps & {
            /** Los mismos formatos que `KoreSelect`. Sin ellas, las opciones van en el slot. */
            options?: O;
            optionValue?: K;
        }
    >(),
    { showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

defineSlots<{
    /** Las opciones escritas a mano, con `<KoreRadio>`. */
    default?(): unknown;
    option?(props: { option: Item; label: string; checked: boolean }): unknown;
    description?(props: { option: Item; checked: boolean }): unknown;
}>();

const typedModel = defineModel({ type: null as unknown as PropType<Model>, default: undefined });
const model = typedModel as unknown as Ref<unknown>;

// Sin un `name` común, las flechas no pasan de una opción a otra.
const generatedName = useId();
const root = useTemplateRef('root');

const initial = model.value;
const has = (value: unknown): boolean => model.value !== undefined && sameValue(model.value, value);

const { options, fieldId, errorMessage, hasError, describedBy, motion } = useChoiceGroup(RADIO_GROUP, props, {
    has,
    choose: (value) => (model.value = value),
    reset: () => (model.value = initial),
    name: () => props.name ?? `kore-${generatedName}`,
    nativeRequired: true,
});

function focus(): void {
    const radios = [...(root.value?.querySelectorAll<HTMLInputElement>('input[type="radio"]:enabled') ?? [])];
    (radios.find((radio) => radio.checked) ?? radios[0])?.focus();
}

defineExpose({ focus });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="focus">
        <div
            :id="fieldId"
            v-bind="$attrs"
            ref="root"
            role="radiogroup"
            :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
            :aria-describedby="describedBy"
            :aria-invalid="hasError ? 'true' : undefined"
            :aria-required="required ? 'true' : undefined"
            :aria-readonly="readonly ? 'true' : undefined"
            :aria-disabled="disabled ? 'true' : undefined"
            :class="inline ? 'flex flex-wrap gap-4' : 'grid gap-2'"
        >
            <slot>
                <KoreRadio
                    v-for="o in options"
                    :key="o.id"
                    :value="o.value"
                    :label="o.label"
                    :description="o.description"
                    :disabled="o.disabled"
                >
                    <template v-if="$slots.option" #default><slot name="option" :option="o.raw as Item" :label="o.label" :checked="has(o.value)" /></template>
                    <template v-if="$slots.description" #description><slot name="description" :option="o.raw as Item" :checked="has(o.value)" /></template>
                </KoreRadio>
            </slot>
        </div>
    </KoreField>
</template>
