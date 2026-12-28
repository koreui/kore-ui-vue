/**
 * Los campos dentro de un `<form>` que se reinicia por fuera de Vue: con el botón
 * del navegador o con el `reset()` de `<Form>` de Inertia, que escribe en el DOM.
 */
import { Form } from '@inertiajs/vue3';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type VNode } from 'vue';
import { createKoreUi, KoreInput, KoreSelect } from '../src';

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
