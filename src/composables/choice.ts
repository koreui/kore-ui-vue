/** Lo que comparten la casilla, el radio y el interruptor, sueltos o dentro de un grupo. */
import { computed, inject, nextTick, toRaw, useSlots, type ComputedRef, type InjectionKey } from 'vue';
import type { KoreSize } from '../config';
import { useField, type KoreFieldProps, type KoreFieldState } from './field';
import { useLiveSlots } from './live-slots';
import { keyOf, type KoreSelectValue } from './select-options';

export type KoreChoiceVariant = 'plain' | 'card';

export interface KoreChoiceProps extends Omit<KoreFieldProps, 'hint'> {
    /** Texto secundario bajo la etiqueta. */
    description?: string;
    labelPosition?: 'left' | 'right';
}

/** Lo que un grupo da a sus opciones, las pinte él o vayan en su slot. */
export interface ChoiceGroup {
    has: (value: unknown) => boolean;
    choose: (value: unknown, checked: boolean) => void;
    /** Vuelve al valor que había al montar. */
    reset: () => unknown;
    /** Ya no se puede añadir: el grupo está en su máximo. */
    full: ComputedRef<boolean>;
    name: ComputedRef<string | undefined>;
    size: ComputedRef<KoreSize>;
    variant: ComputedRef<KoreChoiceVariant>;
    disabled: ComputedRef<boolean>;
    readonly: ComputedRef<boolean>;
    required: ComputedRef<boolean>;
    invalid: ComputedRef<boolean>;
    /** Una por control montado: vuelve a poner en el DOM lo que dice el valor. */
    paint: Set<() => void>;
}

export const RADIO_GROUP: InjectionKey<ChoiceGroup> = Symbol('kore-radio-group');
export const CHECKBOX_GROUP: InjectionKey<ChoiceGroup> = Symbol('kore-checkbox-group');

/** Como en el select, `1` y `'1'` son el mismo valor. Los objetos, solo si son el mismo. */
export function sameValue(a: unknown, b: unknown): boolean {
    if (isObject(a) || isObject(b)) return toRaw(a) === toRaw(b);
    return keyOf((a ?? null) as KoreSelectValue | null) === keyOf((b ?? null) as KoreSelectValue | null);
}

/** Marcado o no, con lo que guarde el v-model. Un servidor puede mandar `'0'` o `'false'`, y son que no. */
export function isOn(value: unknown, trueValue: unknown, falseValue: unknown): boolean {
    if (trueValue !== undefined) return sameValue(value, trueValue);
    if (falseValue !== undefined && sameValue(value, falseValue)) return false;
    return Boolean(value) && value !== '0' && value !== 'false';
}

/**
 * Añade o quita un valor. Si vuelven a estar los del principio, en su mismo orden:
 * desmarcar y volver a marcar no es un cambio, y `isDirty` compara el orden.
 */
export function toggleValue(list: readonly unknown[], value: unknown, on: boolean, initial: readonly unknown[]): unknown[] {
    const others = list.filter((v) => !sameValue(v, value));
    const next = on ? [...others, value] : others;
    const same = next.length === initial.length && initial.every((v) => next.some((n) => sameValue(n, v)));
    return same ? [...initial] : next;
}

const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;

export interface ChoiceState extends KoreFieldState {
    group: ChoiceGroup | null;
    disabled: ComputedRef<boolean>;
    readonly: ComputedRef<boolean>;
    invalid: ComputedRef<boolean>;
    /** Para `@click`: HTML no tiene `readonly` en estos controles, y uno deshabilitado no se envía. */
    block: (event: Event) => void;
}

export function useChoice(props: KoreChoiceProps, groupKey?: InjectionKey<ChoiceGroup>): ChoiceState {
    const has = useLiveSlots(useSlots());
    const group = groupKey ? inject(groupKey, null) : null;
    const field = useField(props, () =>
        props.description || has.description ? [`${field.fieldId.value}-description`] : [],
    );
    const readonly = computed(() => Boolean(props.readonly || group?.readonly.value));

    return {
        ...field,
        group,
        size: computed(() => props.size ?? group?.size.value ?? field.size.value),
        disabled: computed(() => Boolean(props.disabled || group?.disabled.value)),
        readonly,
        invalid: computed(() => field.hasError.value || Boolean(group?.invalid.value)),
        block(event) {
            if (readonly.value) event.preventDefault();
        },
    };
}

/**
 * Tras un cambio, el DOM ya enseña lo pulsado. Si quien recibe el v-model no lo
 * acepta, Vue no ve nada que repintar: hay que devolverlo a mano.
 */
export async function repaint(paint: () => void, group: ChoiceGroup | null): Promise<void> {
    await nextTick();
    if (group) group.paint.forEach((each) => each());
    else paint();
}

export const CHOICE_MARK: Record<KoreSize, string> = { sm: 'size-3.5', md: 'size-4', lg: 'size-5' };
