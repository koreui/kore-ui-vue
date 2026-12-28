/** Lo común a `KoreRadioGroup` y `KoreCheckboxGroup`. */
import { computed, provide, type ComputedRef, type InjectionKey } from 'vue';
import type { ChoiceGroup, KoreChoiceVariant } from './choice';
import { useField, type KoreFieldProps, type KoreFieldState } from './field';
import { normalizeOptions, type KoreSelectList, type SelectOption } from './select-options';

export interface KoreChoiceGroupProps extends KoreFieldProps {
    optionLabel?: string;
    optionDescription?: string;
    optionDisabled?: string;
    /** En línea en vez de en columna. */
    inline?: boolean;
    /** `card`: cada opción es una tarjeta que se pulsa entera. */
    variant?: KoreChoiceVariant;
}

export function useChoiceGroup(
    key: InjectionKey<ChoiceGroup>,
    props: KoreChoiceGroupProps & { options?: KoreSelectList; optionValue?: string },
    value: Pick<ChoiceGroup, 'has' | 'choose' | 'reset'> & {
        name: () => string | undefined;
        full?: () => boolean;
        /** `required` del navegador en cada control: en casillas exigiría marcarlas todas. */
        nativeRequired?: boolean;
    },
): KoreFieldState & { options: ComputedRef<SelectOption[]>; group: ChoiceGroup } {
    const field = useField(props);
    const group: ChoiceGroup = {
        has: value.has,
        choose: value.choose,
        reset: value.reset,
        full: computed(() => value.full?.() ?? false),
        name: computed(value.name),
        size: field.size,
        variant: computed(() => props.variant ?? 'plain'),
        disabled: computed(() => Boolean(props.disabled)),
        readonly: computed(() => Boolean(props.readonly)),
        required: computed(() => Boolean(value.nativeRequired && props.required)),
        invalid: field.hasError,
        paint: new Set(),
    };
    provide(key, group);

    return {
        ...field,
        group,
        options: computed(() =>
            normalizeOptions(props.options, {
                optionLabel: props.optionLabel ?? 'label',
                optionValue: props.optionValue ?? 'value',
                optionDescription: props.optionDescription ?? 'description',
                optionDisabled: props.optionDisabled ?? 'disabled',
            }),
        ),
    };
}
