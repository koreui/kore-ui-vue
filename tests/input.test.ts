import { Search } from '@lucide/vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h, reactive } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KoreInput, provideKoreErrors } from '../src';
import { hidratar, montar } from './helpers';

/** Una pulsación: solo `input`. `setValue` dispara además `change`, que es salir del campo. */
async function teclear(wrapper: VueWrapper, texto: string): Promise<void> {
    const input = wrapper.get('input');
    input.element.value = texto;
    await input.trigger('input');
}

afterEach(() => vi.useRealTimers());

describe('KoreInput', () => {
    it('une etiqueta, ayuda y control', () => {
        const { wrapper } = montar(KoreInput, { props: { label: 'Correo', hint: 'El del trabajo', name: 'email' } });
        const input = wrapper.get('input');

        expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
        expect(wrapper.get(`#${input.attributes('aria-describedby')}`).text()).toBe('El del trabajo');
        expect(input.attributes('aria-invalid')).toBeUndefined();
    });

    it('dos campos con el mismo nombre no comparten id', () => {
        const Pagina = () => [h(KoreInput, { name: 'email' }), h(KoreInput, { name: 'email' })];
        const ids = mount(Pagina).findAll('input').map((i) => i.attributes('id'));

        expect(new Set(ids).size).toBe(2);
    });

    it('v-model en los dos sentidos, con .trim y .number', async () => {
        const { wrapper } = montar(KoreInput, { props: { modelValue: 'a' } });
        expect(wrapper.get('input').element.value).toBe('a');
        await wrapper.get('input').setValue('b');
        expect(wrapper.emitted('update:modelValue')).toEqual([['b']]);
        await wrapper.setProps({ modelValue: 'c' });
        expect(wrapper.get('input').element.value).toBe('c');

        const numero = montar(KoreInput, { props: { modelValue: 1, modelModifiers: { number: true, trim: true } } }).wrapper;
        await numero.get('input').setValue(' 42 ');
        await numero.get('input').setValue('abc');
        await numero.get('input').setValue('');
        expect(numero.emitted('update:modelValue')).toEqual([[42], ['abc'], ['']]);
    });

    it('el error sustituye a la ayuda, marca el campo y se anuncia', () => {
        const { wrapper } = montar(KoreInput, { props: { hint: 'Ayuda', error: ['Obligatorio', 'Otro'] } });
        const input = wrapper.get('input');

        expect(input.attributes('aria-invalid')).toBe('true');
        expect(wrapper.get('[role="alert"]').text()).toBe('Obligatorio');
        expect(wrapper.get('[role="alert"]').attributes('id')).toBe(input.attributes('aria-describedby'));
        expect(wrapper.text()).not.toContain('Ayuda');
    });

    it('toma el error por nombre de provideKoreErrors y lo sigue', async () => {
        const errors = reactive<Record<string, string>>({ email: 'Ya existe' });
        const Formulario = defineComponent(() => {
            provideKoreErrors(() => errors);
            return () => [h(KoreInput, { name: 'email' }), h(KoreInput, { name: 'nombre' }), h(KoreInput, { name: 'email', showError: false })];
        });
        const wrapper = mount(Formulario);

        expect(wrapper.findAll('[role="alert"]').map((e) => e.text())).toEqual(['Ya existe']);
        delete errors.email;
        await wrapper.vm.$nextTick();
        expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    });

    it('una lista muestra el error de su elemento, sin confundir nombres parecidos', () => {
        const con = (errors: Record<string, string>, name: string) =>
            mount(defineComponent(() => {
                provideKoreErrors(errors);
                return () => h(KoreInput, { name });
            })).find('[role="alert"]');

        expect(con({ 'etiquetas.1': 'No existe' }, 'etiquetas').text()).toBe('No existe');
        expect(con({ 'etiquetas.1': 'Elemento', etiquetas: 'Lista' }, 'etiquetas').text()).toBe('Lista');
        expect(con({ 'etiquetas.1.nombre': 'x', 'etiquetas2': 'y', 'mis.etiquetas.1': 'z' }, 'etiquetas').exists()).toBe(false);
    });

    it('limpiar vacía, devuelve el foco y no aparece si no hay qué limpiar', async () => {
        const { wrapper } = montar(KoreInput, { props: { modelValue: 'algo', clearable: true } });
        const boton = wrapper.get('button');

        expect(boton.attributes('aria-label')).toBe('Limpiar');
        await boton.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([['']]);
        expect(document.activeElement).toBe(wrapper.get('input').element);
        await wrapper.setProps({ modelValue: '' });
        expect(boton.isVisible()).toBe(false);
        await wrapper.setProps({ modelValue: 'x', readonly: true });
        expect(boton.isVisible()).toBe(false);
    });

    it('con prefijo el borde y el error los lleva el grupo', () => {
        const { wrapper } = montar(KoreInput, { props: { prefix: 'https://', error: 'Mal' } });

        expect(wrapper.get('.kore-control').classes()).toContain('kore-invalid');
        expect(wrapper.get('input').classes()).not.toContain('kore-control');
    });

    it('los atributos van al input y no a la raíz', () => {
        const { wrapper } = montar(KoreInput, { props: { placeholder: 'x', class: 'mia', 'data-a': '1' } });

        expect(wrapper.get('input').attributes()).toMatchObject({ placeholder: 'x', 'data-a': '1' });
        expect(wrapper.get('input').classes()).toContain('mia');
        expect(wrapper.element.classList.contains('mia')).toBe(false);
    });

    it('con debounce espera a que se deje de teclear, y manda una sola vez', async () => {
        vi.useFakeTimers();
        const { wrapper } = montar(KoreInput, { props: { modelValue: '', debounce: 300 } });

        await teclear(wrapper, 'a');
        vi.advanceTimersByTime(200);
        await teclear(wrapper, 'ab');
        vi.advanceTimersByTime(299);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.get('input').element.value).toBe('ab');
        vi.advanceTimersByTime(1);
        expect(wrapper.emitted('update:modelValue')).toEqual([['ab']]);
    });

    it('con debounce, Intro no espera: el formulario se envía con lo escrito', async () => {
        vi.useFakeTimers();
        const { wrapper } = montar(KoreInput, { props: { modelValue: '', debounce: 300 } });

        await teclear(wrapper, 'a');
        await wrapper.get('input').trigger('keydown', { key: 'Enter' });
        vi.runAllTimers();
        expect(wrapper.emitted('update:modelValue')).toEqual([['a']]);
    });

    it('un cambio de fuera gana a lo que estuviera esperando', async () => {
        vi.useFakeTimers();
        const { wrapper } = montar(KoreInput, { props: { modelValue: 'x', debounce: 300 } });

        await teclear(wrapper, 'a');
        await wrapper.setProps({ modelValue: '' });
        vi.runAllTimers();
        expect(wrapper.get('input').element.value).toBe('');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('con .trim y .number no reescribe lo que se está tecleando, solo al salir', async () => {
        const { wrapper } = montar(KoreInput, {
            props: {
                modelValue: '',
                modelModifiers: { trim: true, number: true },
                'onUpdate:modelValue': (v: unknown) => wrapper.setProps({ modelValue: v }),
            },
        });
        const input = wrapper.get('input');

        for (const texto of ['1', '1.', '1.0', ' 1.0']) {
            await teclear(wrapper, texto);
            expect(input.element.value).toBe(texto);
            expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([1]);
        }
        await input.trigger('change');
        expect(input.element.value).toBe('1');
    });

    it('cuenta caracteres; con máximo, como los cuenta `maxlength`', async () => {
        const { wrapper } = montar(KoreInput, { props: { modelValue: 'a👍', counter: true, maxlength: 10 } });

        expect(wrapper.get('[data-kore-counter] .sr-only').text()).toBe('3 de 10 caracteres');
        expect(montar(KoreInput, { props: { modelValue: 'ab👍', counter: true } }).wrapper.get('[data-kore-counter]').text()).toBe('3');
    });

    it('cargando muestra el giro en lugar del icono y lo anuncia', () => {
        const { wrapper } = montar(KoreInput, { props: { loading: true, iconRight: Search } });

        expect(wrapper.findAll('svg')).toHaveLength(1);
        expect(wrapper.get('input').attributes('aria-busy')).toBe('true');
    });

    it('acepta prefijo y sufijo por slot', () => {
        const { wrapper } = montar(KoreInput, { slots: { suffix: () => h('button', { id: 'mio' }, 'Copiar') } });

        expect(wrapper.find('.kore-control #mio').exists()).toBe(true);
        expect(wrapper.get('input').classes()).not.toContain('kore-control');
    });

    it('suma su descripción a la del consumidor, y respeta su aria-invalid', async () => {
        const { wrapper } = montar(KoreInput, { props: { id: 'c', 'aria-describedby': 'mia', 'aria-invalid': 'true' } });
        expect(wrapper.get('input').attributes()).toMatchObject({ 'aria-describedby': 'mia', 'aria-invalid': 'true' });

        await wrapper.setProps({ error: 'Mal' });
        expect(wrapper.get('input').attributes('aria-describedby')).toBe('mia c-error');
    });

    it('a medio componer (japonés, chino) no actualiza el v-model hasta terminar', async () => {
        const { wrapper } = montar(KoreInput, { props: { modelValue: '' } });
        const campo = wrapper.get('input');
        campo.element.value = 'に';
        campo.element.dispatchEvent(new InputEvent('input', { isComposing: true }));
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();

        campo.element.value = '日';
        await campo.trigger('compositionend');
        expect(wrapper.emitted('update:modelValue')).toEqual([['日']]);
    });

    it('se hidrata sin diferencias, con id estable', async () => {
        const { html } = await hidratar(KoreInput, { label: 'Buscar', icon: Search, clearable: true, modelValue: 'x' });

        expect(html).toContain('value="x"');
    });
});
