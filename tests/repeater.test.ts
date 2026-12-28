import { Form } from '@inertiajs/vue3';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive, ref } from 'vue';
import { createKoreUi, KoreInput, KoreRepeater, KoreTagInput, provideKoreErrors } from '../src';
import { hidratar } from './helpers';

afterEach(() => (document.body.innerHTML = ''));

const CAMPOS = [
    { key: 'producto', label: 'Producto' },
    { key: 'cantidad', label: 'Cantidad', type: 'number', default: 1 },
    { key: 'iva', label: 'IVA', type: 'select', options: { 21: 'General', 10: 'Reducido' }, props: { native: true } },
    { key: 'regalo', label: 'Regalo', type: 'checkbox' },
] as const;
const fila = (producto: string, resto = {}) => ({ producto, cantidad: 1, iva: null, regalo: false, ...resto });

function montar(inicial: unknown, props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}, acepta = (_: unknown) => true) {
    const valor = ref<any>(inicial);
    const emitidos: unknown[] = [];
    const w = mount(
        defineComponent({
            render: () =>
                h(KoreRepeater as any, {
                    ref: 'r', name: 'lineas', label: 'Conceptos', fields: CAMPOS,
                    modelValue: valor.value,
                    'onUpdate:modelValue': (v: unknown) => { emitidos.push(v); if (acepta(v)) valor.value = v; },
                    ...props,
                }, slots as any),
        }),
        { attachTo: document.body, global: { plugins: [createKoreUi()] } },
    );
    const textos = () => w.findAll<HTMLInputElement>('input[name$=".producto"]').map((i) => i.element.value);
    return { w, valor, emitidos, textos, filas: () => w.findAll('[role="listitem"]'), api: () => w.vm.$refs.r as any };
}
const boton = (w: any, texto: string) => w.findAll('button').find((b: any) => b.text() === texto || b.attributes('aria-label')?.startsWith(texto))!;
const fin = async () => { for (let i = 0; i < 4; i++) await nextTick(); };

describe('filas', () => {
    it('añade con los valores de fábrica de cada tipo y lleva el foco a la fila', async () => {
        const { w, valor } = montar([]);
        expect(w.text()).toContain('Sin filas');
        await boton(w, 'Añadir').trigger('click');
        await fin();
        expect(valor.value).toEqual([fila('')]);
        expect(document.activeElement?.getAttribute('name')).toBe('lineas.0.producto');
    });

    it('escribir no toca el array ni las filas de quien lo usa', async () => {
        const original = [fila('Licencia')];
        const { w, valor, emitidos } = montar(original);
        await w.get('input[name="lineas.0.producto"]').setValue('Soporte');
        await fin();
        expect(original).toEqual([fila('Licencia')]);
        expect(valor.value).toEqual([fila('Soporte')]);
        expect(emitidos).toHaveLength(1);
    });

    it('no emite al montar si no hay nada que completar, tampoco con null', async () => {
        for (const inicial of [null, undefined, [], [fila('a')]]) {
            const { emitidos } = montar(inicial);
            await fin();
            expect(emitidos).toEqual([]);
        }
    });

    it('min rellena, no deja bajar y vuelve a rellenar si llega vacío', async () => {
        const { w, valor, filas } = montar([], { min: 2 });
        await fin();
        expect(valor.value).toHaveLength(2);
        expect(boton(w, 'Eliminar fila').attributes('disabled')).toBeDefined();
        valor.value = [];
        await fin();
        expect(filas()).toHaveLength(2);
        expect(valor.value).toHaveLength(2);
    });

    it('un padre que rechaza el mínimo no entra en bucle', async () => {
        const { emitidos, filas } = montar([], { min: 1 }, {}, () => false);
        await fin();
        expect(filas()).toHaveLength(1);
        expect(emitidos.length).toBeLessThan(3);
    });

    it('un padre que rechaza un cambio devuelve la fila a lo que era', async () => {
        const { w, textos } = montar([fila('a')], {}, {}, () => false);
        await w.get('input[name="lineas.0.producto"]').setValue('b');
        await fin();
        expect(textos()).toEqual(['a']);
        await boton(w, 'Eliminar fila').trigger('click');
        await fin();
        expect(textos()).toEqual(['a']);
    });

    it('max quita el botón de añadir y apaga el de copiar', async () => {
        const { w, valor } = montar([fila('a')], { max: 2, duplicable: true });
        await boton(w, 'Duplicar fila').trigger('click');
        await fin();
        expect(valor.value.map((f: any) => f.producto)).toEqual(['a', 'a']);
        expect(boton(w, 'Añadir')).toBeUndefined();
        expect(boton(w, 'Duplicar fila').attributes('disabled')).toBeDefined();
    });

    it('defaultRows solo si llega vacío', async () => {
        const a = montar([], { defaultRows: [fila('x')] });
        await fin();
        expect(a.valor.value).toEqual([fila('x')]);
        const b = montar([fila('y')], { defaultRows: [fila('x')] });
        await fin();
        expect(b.valor.value).toEqual([fila('y')]);
    });

    it('newRow manda sobre fields y no se comparte entre filas', async () => {
        const nueva = { producto: 'n', etiquetas: [] as string[] };
        const { w, valor } = montar([], { newRow: nueva, fields: undefined }, { row: ({ row }: any) => h('b', { onClick: () => row.etiquetas.push('z') }, row.producto) });
        await boton(w, 'Añadir').trigger('click');
        await boton(w, 'Añadir').trigger('click');
        await fin();
        await w.findAll('b')[0]!.trigger('click');
        await fin();
        expect(valor.value.map((f: any) => f.etiquetas)).toEqual([['z'], []]);
        expect(nueva.etiquetas).toEqual([]);
    });
});

describe('identidad de las filas', () => {
    it('al quitar una, las demás conservan su elemento, y el foco pasa a la siguiente', async () => {
        const { w, filas, textos } = montar([fila('a'), fila('b'), fila('c')]);
        const tercera = filas()[2]!.element;
        const quitar = w.findAll<HTMLElement>('[data-kore-remove]')[1]!;
        quitar.element.focus();
        await quitar.trigger('click');
        await fin();
        expect(textos()).toEqual(['a', 'c']);
        expect(filas()[1]!.element).toBe(tercera);
        expect(document.activeElement).toBe(w.findAll('[data-kore-remove]')[1]!.element);
        expect(w.get('p[role="status"]').text()).toBe('Fila eliminada');
    });

    it('el servidor devuelve otra lista: las iguales siguen siendo las mismas', async () => {
        const { filas, valor, textos } = montar([fila('a'), fila('b')]);
        const b = filas()[1]!.element;
        valor.value = [fila('b'), fila('nueva')];
        await fin();
        expect(textos()).toEqual(['b', 'nueva']);
        expect(filas()[0]!.element).toBe(b);
    });

    it('cambios hechos dentro del array de quien lo usa', async () => {
        const datos = reactive({ lineas: [fila('a')] });
        const w = mount(defineComponent({ render: () => h(KoreRepeater as any, { name: 'l', fields: CAMPOS, modelValue: datos.lineas, 'onUpdate:modelValue': (v: any) => (datos.lineas = v) }) }), { global: { plugins: [createKoreUi()] } });
        datos.lineas[0]!.producto = 'z';
        datos.lineas.push(fila('y'));
        await fin();
        expect(w.findAll<HTMLInputElement>('input[name$=".producto"]').map((i) => i.element.value)).toEqual(['z', 'y']);
    });
});

describe('reordenar', () => {
    it('con las flechas, Inicio y Fin, sin perder el foco y anunciándolo', async () => {
        const { w, textos, valor } = montar([fila('a'), fila('b'), fila('c')], { reorderable: true });
        const asa = (i: number) => w.findAll<HTMLElement>('[data-kore-grip]')[i]!;
        asa(0).element.focus();
        await asa(0).trigger('keydown', { key: 'ArrowDown' });
        await fin();
        expect(textos()).toEqual(['b', 'a', 'c']);
        expect(document.activeElement).toBe(asa(1).element);
        expect(w.get('p[role="status"]').text()).toBe('Movida a la posición 2 de 3');
        await asa(1).trigger('keydown', { key: 'End' });
        await fin();
        expect(valor.value.map((f: any) => f.producto)).toEqual(['b', 'c', 'a']);
        await asa(2).trigger('keydown', { key: 'ArrowDown' });
        await fin();
        expect(textos()).toEqual(['b', 'c', 'a']);
    });

    describe('arrastrando', () => {
        /** jsdom no coloca nada: 40px por fila y 10 de separación. */
        const medir = (w: any) =>
            w.findAll('[role="listitem"]').forEach((f: any, i: number) => (f.element.getBoundingClientRect = () => ({ top: i * 50, height: 40 }) as DOMRect));
        const puntero = (tipo: string, y: number) => window.dispatchEvent(Object.assign(new MouseEvent(tipo, { clientY: y, bubbles: true }), { pointerId: 1 }));

        async function agarrar() {
            const m = montar([fila('a'), fila('b'), fila('c')], { reorderable: true });
            medir(m.w);
            const asa = m.w.findAll('[data-kore-grip]')[0]!.element;
            asa.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { clientY: 20, bubbles: true, button: 0 }), { pointerId: 1 }));
            return m;
        }

        it('el orden cambia al soltar, y mientras tanto las demás dejan el hueco', async () => {
            const { textos, filas } = await agarrar();
            puntero('pointermove', 75);
            await nextTick();
            expect(textos()).toEqual(['a', 'b', 'c']);
            expect(filas()[0]!.attributes('style')).toContain('translateY(55px)');
            expect(filas()[1]!.attributes('style')).toContain('translateY(-50px)');
            puntero('pointerup', 75);
            await fin();
            expect(textos()).toEqual(['b', 'a', 'c']);
            expect(filas()[1]!.attributes('style')).toBeUndefined();
        });

        it('Escape lo deja como estaba y no llega a quien lo contiene', async () => {
            const { textos } = await agarrar();
            const fuera = vi.fn();
            document.addEventListener('keydown', fuera);
            puntero('pointermove', 140);
            document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            puntero('pointerup', 140);
            await fin();
            document.removeEventListener('keydown', fuera);
            expect(textos()).toEqual(['a', 'b', 'c']);
            expect(fuera).not.toHaveBeenCalled();
        });

        it('si cambian las filas a mitad, se cancela; y no deja oyentes al desmontar', async () => {
            const { valor, textos, w } = await agarrar();
            puntero('pointermove', 140);
            valor.value = [fila('z')];
            await fin();
            puntero('pointerup', 140);
            await fin();
            expect(textos()).toEqual(['z']);
            const quita = vi.spyOn(window, 'removeEventListener');
            medir(w);
            w.get('[data-kore-grip]').element.dispatchEvent(Object.assign(new MouseEvent('pointerdown', { clientY: 20, bubbles: true }), { pointerId: 1 }));
            w.unmount();
            expect(quita.mock.calls.map(([tipo]) => tipo)).toEqual(expect.arrayContaining(['pointermove', 'pointerup', 'scroll', 'keydown']));
            quita.mockRestore();
        });
    });
});

describe('formulario', () => {
    it('cada campo encuentra su error, y la lista el suyo', () => {
        const w = mount(
            defineComponent({
                setup() {
                    provideKoreErrors({ 'lineas.1.producto': 'Falta el producto', lineas: 'Mínimo tres' });
                    return () => h(KoreRepeater as any, { name: 'lineas', label: 'L', fields: CAMPOS, modelValue: [fila('a'), fila('')] });
                },
            }),
            { global: { plugins: [createKoreUi()] } },
        );
        const filas = w.findAll('[role="listitem"]');
        expect(filas[0]!.find('[role="alert"]').exists()).toBe(false);
        expect(filas[1]!.get('[role="alert"]').text()).toBe('Falta el producto');
        expect(w.get(`#${w.get('fieldset').attributes('aria-describedby')}`).text()).toBe('Mínimo tres');
    });

    it('deshabilitado o de solo lectura no se añade, ni se quita, ni se mueve', () => {
        for (const estado of ['disabled', 'readonly']) {
            const { w } = montar([fila('a'), fila('b')], { [estado]: true, reorderable: true, duplicable: true });
            expect(w.findAll('button')).toHaveLength(0);
            expect(w.get('input[name="lineas.0.producto"]').attributes(estado)).toBeDefined();
        }
    });

    it('dentro de <Form> de Inertia: lo que se envía, isDirty y los dos reinicios', async () => {
        const valor = ref<any>([{ producto: 'a' }]);
        let form: any;
        const w = mount(
            defineComponent({
                render: () =>
                    h(Form as any, { action: '/x', method: 'post' }, {
                        default: (s: any) => {
                            form = s;
                            return h(KoreRepeater as any, { name: 'lineas', fields: CAMPOS.slice(0, 1), modelValue: valor.value, 'onUpdate:modelValue': (v: any) => (valor.value = v) });
                        },
                    }),
            }),
            { attachTo: document.body, global: { plugins: [createKoreUi()] } },
        );
        const datos = () => new FormData(w.get('form').element as HTMLFormElement);
        for (const reiniciar of [() => form.reset(), () => form.reset('lineas'), () => (w.get('form').element as HTMLFormElement).reset()]) {
            await boton(w, 'Añadir').trigger('click');
            await fin();
            expect(form.isDirty).toBe(true);
            await w.get('input[name="lineas.1.producto"]').setValue('b');
            await w.get('input[name="lineas.0.producto"]').setValue('cambiada');
            await fin();
            expect([...datos().entries()]).toEqual([['lineas.0.producto', 'cambiada'], ['lineas.1.producto', 'b']]);
            reiniciar();
            await new Promise((r) => setTimeout(r, 5));
            await fin();
            expect(valor.value.map((f: any) => f.producto)).toEqual(['a']);
            expect([...datos().entries()]).toEqual([['lineas.0.producto', 'a']]);
        }
    });
});

describe('slots y métodos', () => {
    it('row con cualquier componente, enlazado con v-model', async () => {
        const { w, valor } = montar([{ nombre: 'Ana', roles: ['a'] }], { fields: undefined }, {
            row: ({ row, name }: any) => [
                h(KoreInput, { name: name('nombre'), modelValue: row.nombre, 'onUpdate:modelValue': (v: any) => (row.nombre = v) }),
                h(KoreTagInput, { name: name('roles'), modelValue: row.roles, 'onUpdate:modelValue': (v: any) => (row.roles = v) }),
            ],
        });
        await w.get('input[name="lineas.0.nombre"]').setValue('Eva');
        await fin();
        expect(valor.value).toEqual([{ nombre: 'Eva', roles: ['a'] }]);
        expect(w.findAll('input[name="lineas.0.roles[]"]:not([data-kore-sentinel])')).toHaveLength(1);
    });

    it('un repeater dentro de otro', async () => {
        const { w, valor } = montar([{ sub: [{ x: '1' }] }], { fields: undefined }, {
            row: ({ row, name }: any) => h(KoreRepeater as any, { name: name('sub'), addLabel: 'Otra', fields: [{ key: 'x' }], modelValue: row.sub, 'onUpdate:modelValue': (v: any) => (row.sub = v) }),
        });
        await boton(w, 'Otra').trigger('click');
        await fin();
        await w.get('input[name="lineas.0.sub.1.x"]').setValue('2');
        await fin();
        expect(valor.value).toEqual([{ sub: [{ x: '1' }, { x: '2' }] }]);
    });

    it('add, insert, move y remove desde fuera', async () => {
        const { api, textos } = montar([fila('a')]);
        await api().add({ producto: 'c' });
        await api().insert(1, { producto: 'b' });
        await api().move(2, 0);
        expect(textos()).toEqual(['c', 'a', 'b']);
        await api().remove(1);
        expect(textos()).toEqual(['c', 'b']);
    });

    it('un File de una fila llega entero', async () => {
        const archivo = new File(['x'], 'a.txt');
        const { valor, api } = montar([], { fields: undefined, newRow: { doc: archivo } }, { row: () => h('i') });
        await api().add();
        await fin();
        expect(valor.value[0].doc).toBe(archivo);
    });
});

it('SSR', async () => {
    const { html } = await hidratar(KoreRepeater as any, { name: 'l', label: 'Conceptos', fields: CAMPOS, modelValue: [fila('a')], min: 2, reorderable: true });
    expect(html.match(/role="listitem"/g)).toHaveLength(2);
});
