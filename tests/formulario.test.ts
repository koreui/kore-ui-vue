/**
 * Los campos dentro de un `<form>` que se reinicia por fuera de Vue: con el botón
 * del navegador o con el `reset()` de `<Form>` de Inertia, que escribe en el DOM.
 */
import { Form } from '@inertiajs/vue3';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type VNode } from 'vue';
import {
    createKoreUi, KoreCheckbox, KoreCheckboxGroup, KoreDatepicker, KoreInput, KoreNumber, KorePassword, KoreRadio, KoreRadioGroup, KoreSelect, KoreTextarea, KoreToggle,
} from '../src';

const opciones = [1, 2, 3].map((value) => ({ value, label: `Opción ${value}` }));
const espera = () => new Promise((resolve) => setTimeout(resolve, 10));
let wrapper: VueWrapper;

const pintar = (render: () => VNode) =>
    (wrapper = mount(defineComponent({ render }), { attachTo: document.body, global: { plugins: [createKoreUi()] } }));

afterEach(() => wrapper.unmount());

describe('reset del navegador', () => {
    it('devuelve el input y el select nativo a su valor inicial, también en el v-model', async () => {
        const texto = ref<any>('ini');
        const elegida = ref<any>(2);
        pintar(() =>
            h('form', [
                h(KoreInput, { name: 'i', modelValue: texto.value, 'onUpdate:modelValue': (v: any) => (texto.value = v) }),
                h(KoreSelect as any, { native: true, name: 's', options: opciones, modelValue: elegida.value, 'onUpdate:modelValue': (v: any) => (elegida.value = v) }),
            ]),
        );
        await wrapper.get('input').setValue('abc');
        await wrapper.get('select').setValue('3');
        expect([texto.value, elegida.value]).toEqual(['abc', 3]);

        (wrapper.element as HTMLFormElement).reset();
        await espera();
        expect([texto.value, elegida.value]).toEqual(['ini', 2]);
        expect(wrapper.get('input').element.value).toBe('ini');
        expect(wrapper.get('select').element.value).toBe('2');
    });

    it('cancelado, no toca nada', async () => {
        pintar(() => h('form', { onReset: (e: Event) => e.preventDefault() }, [h(KoreInput, { modelValue: 'ini' })]));
        await wrapper.get('input').setValue('abc');
        (wrapper.element as HTMLFormElement).reset();
        await espera();
        expect(wrapper.get('input').element.value).toBe('abc');
    });
});

describe('<Form> de Inertia', () => {
    function conForm(campos: () => VNode[]) {
        let form: any;
        pintar(() => h(Form as any, { action: '/x', method: 'post' }, { default: (slot: any) => ((form = slot), campos()) }));
        return () => form;
    }

    it('tras reset(), un repintado no recupera lo que se había escrito', async () => {
        const error = ref<string>();
        const form = conForm(() => [h(KoreInput, { name: 'n', modelValue: 'ini', counter: true, error: error.value })]);
        await espera();
        await wrapper.get('input').setValue('tecleado');
        form().reset();
        await espera();
        expect(wrapper.get('[data-kore-counter]').text()).toBe('3');
        error.value = 'x';
        await espera();
        expect(wrapper.get('input').element.value).toBe('ini');
        expect(form().getData()).toEqual({ n: 'ini' });
    });

    it('tras reset(campo), que no avisa, tampoco', async () => {
        const apagado = ref(false);
        const error = ref<string>();
        const form = conForm(() => [
            h(KoreInput, { name: 'n', modelValue: 'ini', disabled: apagado.value }),
            h(KoreSelect as any, { native: true, name: 's', options: opciones, modelValue: 1, error: error.value }),
        ]);
        await espera();
        await wrapper.get('input').setValue('tecleado');
        await wrapper.get('select').setValue('3');
        form().reset('n', 's');
        apagado.value = true;
        error.value = 'x';
        await espera();
        expect(wrapper.get('input').element.value).toBe('ini');
        expect(wrapper.get('select').element.value).toBe('1');
    });
});

/** Cada campo con su valor inicial y uno distinto. */
const campos: [string, any, object, any, any][] = [
    ['textarea', KoreTextarea, {}, 'ini', 'otro'],
    ['password', KorePassword, {}, 'ini', 'otro'],
    ['number', KoreNumber, { step: 0.5 }, 12.5, 7],
    ['number en moneda', KoreNumber, { mode: 'currency' }, 1234.5, null],
    ['checkbox marcada', KoreCheckbox, {}, true, false],
    ['checkbox sin marcar', KoreCheckbox, {}, false, true],
    ['toggle', KoreToggle, {}, true, false],
    ['radios', KoreRadioGroup, { options: ['a', 'b', 'c'] }, 'b', 'a'],
    ['radios sin elegir', KoreRadioGroup, { options: ['a', 'b', 'c'] }, null, 'c'],
    ['casillas', KoreCheckboxGroup, { options: ['a', 'b', 'c'] }, ['a', 'b'], ['c']],
    ['casillas vacías', KoreCheckboxGroup, { options: ['a', 'b', 'c'] }, [], ['a', 'c']],
];

/** Lo que se ve: el texto o las casillas marcadas. */
const visto = () =>
    wrapper.findAll<HTMLInputElement>('input:not([type=hidden]), textarea').map(({ element: e }) => (['checkbox', 'radio'].includes(e.type) ? e.checked : e.value));

describe.each(campos)('reinicio de %s', (_, componente, props, inicial, otro) => {
    const conValor = (valor: any) => h(componente, { ...props, name: 'x', modelValue: valor.value, 'onUpdate:modelValue': (v: any) => (valor.value = v) });

    it('el del navegador devuelve valor y aspecto, haya cambiado o no', async () => {
        const valor = ref<any>(inicial);
        pintar(() => h('form', [conValor(valor)]));
        const antes = visto();
        (wrapper.element as HTMLFormElement).reset();
        await espera();
        expect([valor.value, visto()]).toEqual([inicial, antes]);

        valor.value = otro;
        await espera();
        expect(visto()).not.toEqual(antes);
        (wrapper.element as HTMLFormElement).reset();
        await espera();
        expect([valor.value, visto()]).toEqual([inicial, antes]);
    });

    it('el de <Form> de Inertia, también', async () => {
        const valor = ref<any>(inicial);
        let form: any;
        pintar(() => h(Form as any, { action: '/x', method: 'post' }, { default: (slot: any) => ((form = slot), [conValor(valor)]) }));
        await espera();
        const antes = visto();
        valor.value = otro;
        await espera();
        form.reset();
        await espera();
        // Sin nada marcado, un radio no distingue `null` de «sin elegir».
        expect([Array.isArray(valor.value) ? [...valor.value].sort() : valor.value, visto()]).toEqual([inicial, antes]);
    });
});

it('radios sueltos: el reinicio vuelve al inicial', async () => {
    const valor = ref<any>('b');
    pintar(() => h('form', ['a', 'b'].map((v) => h(KoreRadio as any, { name: 'r', value: v, modelValue: valor.value, 'onUpdate:modelValue': (n: any) => (valor.value = n) }))));
    wrapper.get<HTMLInputElement>('input').element.click();
    await espera();
    expect(valor.value).toBe('a');
    (wrapper.element as HTMLFormElement).reset();
    await espera();
    expect([valor.value, visto()]).toEqual(['b', [false, true]]);
});

describe.each<[string, any, Record<string, unknown>, unknown[]]>([
    ['KoreSelect múltiple', KoreSelect, { multiple: true, options: opciones }, [1, 2]],
    ['KoreDatepicker de rango', KoreDatepicker, { mode: 'range' }, ['2026-03-05', '2026-03-09']],
])('lista vaciada: %s', (_, componente, props, inicial) => {
    const lista = (valor: { value: any }) =>
        h(componente, { ...props, name: 'l', clearable: true, modelValue: valor.value, 'onUpdate:modelValue': (v: any) => (valor.value = v) });
    const vaciar = async () => {
        await wrapper.get('[aria-label="Limpiar"]').trigger('click');
        await espera();
    };

    it('el reset() de Inertia la recupera, y mientras hay cambios', async () => {
        const valor = ref<any>(inicial);
        let form: any;
        pintar(() => h(Form as any, { action: '/x', method: 'post' }, { default: (slot: any) => ((form = slot), [lista(valor)]) }));
        await espera();
        expect(form.isDirty).toBe(false);
        await vaciar();
        expect([valor.value ?? [], form.isDirty, form.getData()]).toEqual([[], true, {}]);
        form.reset();
        await espera();
        expect([valor.value, form.isDirty, form.getData()]).toEqual([inicial, false, { l: inicial.map(String) }]);
    });

    it('un reset del navegador cancelado no la toca', async () => {
        const valor = ref<any>(inicial);
        pintar(() => h('form', { onReset: (e: Event) => e.preventDefault() }, [lista(valor)]));
        await vaciar();
        (wrapper.element as HTMLFormElement).reset();
        await espera();
        expect(valor.value ?? []).toEqual([]);
    });
});
