import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { KoreCheckbox, KoreCheckboxGroup, KoreRadio, KoreRadioGroup, KoreToggle } from '../src';
import { hidratar, montar } from './helpers';

const espera = () => new Promise((resolve) => setTimeout(resolve));
const planes = [
    { value: 'gratis', label: 'Gratis', description: '0 €/mes' },
    { value: 'pro', label: 'Pro' },
    { value: 'empresa', label: 'Empresa', disabled: true },
];

/** Con el v-model atado de verdad: `aceptar` decide si el padre guarda el cambio. */
function atar(componente: any, inicial: unknown, props: object = {}, slots: object = {}, aceptar: (v: any) => boolean = () => true) {
    const valor = ref<any>(inicial);
    const Padre = defineComponent({
        render: () => h('form', [h(componente, { ...props, modelValue: valor.value, 'onUpdate:modelValue': (v: any) => aceptar(v) && (valor.value = v) }, slots)]),
    });
    const { wrapper } = montar(Padre);
    const marcadas = () => wrapper.findAll<HTMLInputElement>('input').map((i) => i.element.checked);
    return { valor, wrapper, marcadas, pulsar: async (i: number) => (wrapper.findAll<HTMLInputElement>('input')[i]!.element.click(), await espera()) };
}

describe.each([['KoreCheckbox', KoreCheckbox], ['KoreToggle', KoreToggle]] as [string, any][])('%s', (_, Componente) => {
    it('une etiqueta, descripción y error, sin que uno tape al otro', () => {
        const { wrapper } = montar(Componente, { props: { label: 'Avisos', description: 'Cada semana', error: 'Falta' } });
        const input = wrapper.get('input');
        const etiqueta = wrapper.findAll('label').find((l) => l.text() === 'Avisos')!;
        expect(etiqueta.attributes('for')).toBe(input.attributes('id'));
        expect(input.attributes('aria-describedby')!.split(' ').map((id) => wrapper.get(`#${id}`).text())).toEqual(['Cada semana', 'Falta']);
        expect(input.attributes('aria-invalid')).toBe('true');
    });

    it('guarda true y false, o los valores que se le digan', async () => {
        const a = atar(Componente, false);
        await a.pulsar(0);
        expect(a.valor.value).toBe(true);
        await a.pulsar(0);
        expect(a.valor.value).toBe(false);

        const b = atar(Componente, 'no', { trueValue: 'si', falseValue: 'no' });
        expect(b.marcadas()).toEqual([false]);
        await b.pulsar(0);
        expect([b.valor.value, b.marcadas()]).toEqual(['si', [true]]);
    });

    it('un v-model vacío es «sin marcar», y `1` del servidor, marcada', () => {
        expect([undefined, null, '', 0, false, 1, true].map((v) => atar(Componente, v).marcadas()[0])).toEqual([false, false, false, false, false, true, true]);
    });

    it('si el padre no acepta el cambio, sigue como estaba', async () => {
        const a = atar(Componente, false, {}, {}, () => false);
        await a.pulsar(0);
        expect([a.valor.value, a.marcadas()]).toEqual([false, [false]]);
    });

    it('en solo lectura no cambia, pero se envía y se anuncia', async () => {
        const a = atar(Componente, true, { readonly: true, name: 'x' });
        await a.pulsar(0);
        expect([a.valor.value, a.marcadas()]).toEqual([true, [true]]);
        expect(a.wrapper.get('input').attributes('aria-readonly')).toBe('true');
        expect(new FormData(a.wrapper.element as HTMLFormElement).get('x')).toBe('1');
    });

    it('la etiqueta puede llevar un enlace', () => {
        const { wrapper } = montar(Componente, { slots: { default: () => ['Acepto las ', h('a', { href: '/x' }, 'condiciones')] } });
        expect(wrapper.get('label a').text()).toBe('condiciones');
    });

    it('animated apaga las transiciones, y se hidrata sin avisos', async () => {
        expect(montar(Componente, { props: { animated: false } }).wrapper.attributes('data-kore-motion')).toBe('off');
        const { html } = await hidratar(Componente, { modelValue: true, label: 'Avisos', description: 'Texto' });
        expect(html).toMatch(/<input[^>]* checked/);
    });
});

describe('KoreCheckbox', () => {
    it('con una lista añade y quita su valor, y no distingue `1` de `"1"`', async () => {
        const a = atar(KoreCheckbox, ['2', 1], { value: 2 });
        expect(a.marcadas()).toEqual([true]);
        await a.pulsar(0);
        expect(a.valor.value).toEqual([1]);
        await a.pulsar(0);
        // Los mismos que al principio, en su mismo orden: para `isDirty` no ha cambiado nada.
        expect(a.valor.value).toEqual(['2', 1]);
    });

    it('indeterminate sigue puesto aunque el clic del navegador lo quite', async () => {
        const a = atar(KoreCheckbox, false, { indeterminate: true }, {}, () => false);
        const input = a.wrapper.get<HTMLInputElement>('input').element;
        expect(input.indeterminate).toBe(true);
        await a.pulsar(0);
        expect(input.indeterminate).toBe(true);
    });
});

describe('KoreToggle', () => {
    it('es un switch sin aria-checked, y los textos de la pista no entran en su nombre', () => {
        const { wrapper } = montar(KoreToggle, { props: { onLabel: 'ON', offLabel: 'OFF', label: 'Modo' } });
        expect(wrapper.get('input').attributes('role')).toBe('switch');
        expect(wrapper.get('input').attributes('aria-checked')).toBeUndefined();
        for (const texto of ['ON', 'OFF']) expect(wrapper.findAll('[aria-hidden=true]').some((e) => e.text() === texto)).toBe(true);
    });

    it('beforeChange espera antes de cambiar y no admite otro clic mientras tanto', async () => {
        let seguir!: (v?: unknown) => void;
        const beforeChange = vi.fn(() => new Promise((r) => (seguir = r)));
        const a = atar(KoreToggle, false, { beforeChange });
        await a.pulsar(0);
        expect([a.valor.value, a.marcadas(), a.wrapper.get('input').attributes('aria-busy')]).toEqual([false, [false], 'true']);
        await a.pulsar(0);
        expect(beforeChange).toHaveBeenCalledExactlyOnceWith(true);
        seguir();
        await espera();
        expect([a.valor.value, a.marcadas(), a.wrapper.get('input').attributes('aria-busy')]).toEqual([true, [true], undefined]);
    });

    it('si beforeChange devuelve false o falla, se queda como estaba', async () => {
        const no = atar(KoreToggle, true, { beforeChange: () => false });
        await no.pulsar(0);
        expect([no.valor.value, no.marcadas()]).toEqual([true, [true]]);

        const onChangeError = vi.fn();
        const falla = atar(KoreToggle, true, { onChangeError, beforeChange: () => Promise.reject(new Error('x')) });
        await falla.pulsar(0);
        expect([falla.valor.value, falla.marcadas()]).toEqual([true, [true]]);
        expect(onChangeError).toHaveBeenCalledOnce();
        expect(falla.wrapper.get('input').attributes('aria-busy')).toBeUndefined();
    });
});

describe('KoreRadioGroup', () => {
    it('es un solo campo con nombre, ayuda y error', () => {
        const { wrapper } = montar(KoreRadioGroup, { props: { label: 'Plan', options: planes, required: true, error: 'Elige uno' } });
        const grupo = wrapper.get('[role=radiogroup]');
        expect(wrapper.get(`#${grupo.attributes('aria-labelledby')}`).text()).toContain('Plan');
        expect(wrapper.get('label').attributes('for')).toBeUndefined();
        expect(wrapper.get(`#${grupo.attributes('aria-describedby')}`).text()).toBe('Elige uno');
        expect([grupo.attributes('aria-invalid'), grupo.attributes('aria-required')]).toEqual(['true', 'true']);
        expect(wrapper.findAll('input').every((i) => i.attributes('aria-invalid') === 'true')).toBe(true);
    });

    it('elige una, conserva el tipo del valor y comparte un name aunque no se le ponga', async () => {
        const a = atar(KoreRadioGroup, null, { options: [1, 2, 3] });
        expect(new Set(a.wrapper.findAll('input').map((i) => i.attributes('name'))).size).toBe(1);
        expect(a.wrapper.get('input').attributes('name')).toBeTruthy();
        await a.pulsar(1);
        expect([a.valor.value, a.marcadas()]).toEqual([2, [false, true, false]]);
    });

    it('si el padre no acepta el cambio, vuelve a marcarse la de antes', async () => {
        const a = atar(KoreRadioGroup, 'gratis', { options: planes }, {}, () => false);
        await a.pulsar(1);
        expect(a.marcadas()).toEqual([true, false, false]);
    });

    it('admite opciones escritas a mano, que heredan tamaño y estado', async () => {
        const a = atar(KoreRadioGroup, 'b', { size: 'lg', disabled: true }, { default: () => ['a', 'b'].map((v) => h(KoreRadio as any, { value: v, label: v })) });
        expect(a.marcadas()).toEqual([false, true]);
        expect(a.wrapper.findAll<HTMLInputElement>('input').every((i) => i.element.disabled && i.classes().includes('size-5'))).toBe(true);
    });

    it('los slots reciben la opción original', () => {
        const { wrapper } = montar(KoreRadioGroup, {
            props: { options: [{ id: 7, nombre: 'Ana', extra: 'x' }], optionValue: 'id', optionLabel: 'nombre', modelValue: 7 },
            slots: { option: ((p: any) => `${p.option.extra}-${p.label}-${p.checked}`) as never },
        });
        expect(wrapper.get('label').text()).toBe('x-Ana-true');
    });

    it('se hidrata sin avisos', async () => {
        const { html } = await hidratar(KoreRadioGroup as any, { options: planes, modelValue: 'pro', label: 'Plan', variant: 'card' });
        expect(html.match(/ checked/g)).toHaveLength(1);
    });
});

describe('KoreCheckboxGroup', () => {
    const colores = ['rojo', 'verde', 'azul'];

    it('es un grupo con nombre y envía una lista', async () => {
        const a = atar(KoreCheckboxGroup, ['verde'], { label: 'Colores', name: 'colores', options: colores });
        expect(a.wrapper.get(`#${a.wrapper.get('[role=group]').attributes('aria-labelledby')}`).text()).toBe('Colores');
        await a.pulsar(0);
        expect(a.valor.value).toEqual(['verde', 'rojo']);
        expect(new FormData(a.wrapper.element as HTMLFormElement).getAll('colores[]')).toEqual(['rojo', 'verde']);
    });

    it('required no exige marcarlas todas', () => {
        const { wrapper } = montar(KoreCheckboxGroup, { props: { options: colores, required: true, label: 'Colores' } });
        expect(wrapper.findAll<HTMLInputElement>('input:not([data-kore-required])').some((i) => i.element.required)).toBe(false);
    });

    it('seleccionar todo respeta las deshabilitadas y lo que no está en la lista', async () => {
        const a = atar(KoreCheckboxGroup, ['otro'], { selectAll: true, options: planes });
        const todo = a.wrapper.get<HTMLInputElement>('[data-kore-select-all]').element;
        await a.pulsar(1);
        expect([todo.checked, todo.indeterminate]).toEqual([false, true]);
        await a.pulsar(0);
        expect(a.valor.value).toEqual(['otro', 'gratis', 'pro']);
        expect([todo.checked, todo.indeterminate]).toEqual([true, false]);
        await a.pulsar(0);
        expect(a.valor.value).toEqual(['otro']);
    });

    it('al llegar a max deshabilita las demás, y deja quitar', async () => {
        const a = atar(KoreCheckboxGroup, ['rojo'], { max: 2, options: colores });
        await a.pulsar(1);
        const apagadas = () => a.wrapper.findAll<HTMLInputElement>('input').map((i) => i.element.disabled);
        expect(apagadas()).toEqual([false, false, true]);
        await a.pulsar(0);
        expect([a.valor.value, apagadas()]).toEqual([['verde'], [false, false, false]]);
    });

    it('un cambio rechazado no se arrastra al siguiente', async () => {
        const a = atar(KoreCheckboxGroup, [], { options: colores }, {}, (v) => !v.includes('rojo'));
        await a.pulsar(0);
        await a.pulsar(1);
        expect([a.valor.value, a.marcadas()]).toEqual([['verde'], [false, true, false]]);
        await nextTick();
    });
});
