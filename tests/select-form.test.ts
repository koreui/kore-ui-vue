import { Form } from '@inertiajs/vue3';
import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createKoreUi, KoreSelect } from '../src';
import { useLayer } from '../src/composables/layers';

/** El valor de un select dentro de un formulario, y el select dentro de otra capa. */
let w: VueWrapper;
const OPCIONES = [{ value: 1, label: 'Uno' }, { value: 2, label: 'Dos' }, { value: 3, label: 'Tres' }];

function montar(render: () => unknown) {
    w = mount(defineComponent(() => render as never), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
}

const datos = () => Array.from(new FormData(document.querySelector('form')!).entries());
const chips = () => w.findAll('[data-kore-chip]').map((c) => c.text());
const asentar = () => new Promise((r) => setTimeout(r, 5));

async function elegir(etiqueta: string) {
    const combobox = w.get('[role="combobox"]');
    if (combobox.attributes('aria-expanded') === 'false') await combobox.trigger('click');
    await asentar();
    Array.from(document.querySelectorAll<HTMLElement>('[data-kore-layer] [role="option"]'))
        .find((o) => o.textContent!.trim() === etiqueta)!
        .click();
    await asentar();
}

beforeEach(() => {
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => w.unmount());

describe('KoreSelect · formulario HTML', () => {
    it('el valor viaja con su nombre; en múltiple, uno por valor', async () => {
        montar(() =>
            h('form', [
                h(KoreSelect, { name: 'pais', options: OPCIONES, modelValue: 2 }),
                h(KoreSelect, { name: 'tags', options: OPCIONES, multiple: true, modelValue: [1, 3] }),
                h(KoreSelect, { name: 'ids[]', options: OPCIONES, multiple: true, modelValue: [2] }),
                h(KoreSelect, { name: 'vacio', options: OPCIONES }),
                h(KoreSelect, { name: 'nada', options: OPCIONES, multiple: true }),
                h(KoreSelect, { name: 'activo', options: [{ value: true, label: 'Sí' }], modelValue: true }),
                h(KoreSelect, { options: OPCIONES, modelValue: 1 }),
            ]),
        );

        expect(datos()).toEqual([
            ['pais', '2'], ['tags[]', '1'], ['tags[]', '3'], ['ids[]', '2'], ['vacio', ''], ['activo', '1'],
        ]);
    });

    it('deshabilitado no viaja; de solo lectura, sí', () => {
        montar(() =>
            h('form', [
                h(KoreSelect, { name: 'a', options: OPCIONES, modelValue: 1, disabled: true }),
                h(KoreSelect, { name: 'b', options: OPCIONES, modelValue: 1, readonly: true }),
            ]),
        );

        expect(datos()).toEqual([['b', '1']]);
    });

    it('un reset del formulario vuelve al valor inicial', async () => {
        montar(() =>
            h('form', [
                h(KoreSelect, { name: 'pais', options: OPCIONES, modelValue: 2 }),
                h(KoreSelect, { name: 'n', native: true, options: OPCIONES }),
            ]),
        );
        await elegir('Tres');
        expect(datos()[0]).toEqual(['pais', '3']);
        document.querySelector('form')!.reset();
        await asentar();

        expect(datos()[0]).toEqual(['pais', '2']);
        expect(w.get('[role="combobox"]').text()).toBe('Dos');
    });
});

describe('KoreSelect · <Form> de Inertia', () => {
    type Ranura = { isDirty: boolean; reset: (...campos: string[]) => void; getData: () => Record<string, unknown> };
    let form: Ranura;

    function conForm(props: Record<string, unknown>) {
        montar(() =>
            h(Form, { action: '/x', method: 'post' }, {
                default: (ranura: Ranura) => {
                    form = ranura;
                    return [h(KoreSelect, { name: 'campo', options: OPCIONES, ...props }), h('i', String(ranura.isDirty))];
                },
            }),
        );
    }

    it('ve el cambio, y al reiniciar el select vuelve con su tipo', async () => {
        const cambios: unknown[] = [];
        conForm({ modelValue: 1, 'onUpdate:modelValue': (v: unknown) => cambios.push(v) });
        // Con escucha y prop, manda el padre: se comprueba aparte sin escucha.
        await elegir('Dos');
        expect(cambios).toEqual([2]);
        w.unmount();

        conForm({ modelValue: 1 });
        await elegir('Dos');
        expect(form.getData()).toEqual({ campo: '2' });
        expect(w.get('i').text()).toBe('true');

        form.reset();
        await asentar();
        expect(w.get('[role="combobox"]').text()).toBe('Uno');
        expect(form.getData()).toEqual({ campo: '1' });
        expect(w.get('i').text()).toBe('false');
    });

    it('reiniciar solo ese campo también llega, aunque Inertia no lance evento', async () => {
        conForm({ modelValue: 1 });
        await elegir('Tres');
        form.reset('campo');
        await asentar();

        expect(w.get('[role="combobox"]').text()).toBe('Uno');
    });

    it.each([
        ['de menos a más', [1, 2], ['Uno', 'Dos']],
        ['de más a menos', [], []],
    ])('múltiple: reinicia %s', async (_, inicial, esperado) => {
        conForm({ multiple: true, modelValue: inicial });
        for (const etiqueta of esperado.slice(0, 1)) await elegir(etiqueta);
        await elegir('Tres');
        expect(chips()).toContain('Tres');
        expect(form.getData()).toEqual({ campo: chips().map((c) => String(OPCIONES.find((o) => o.label === c)!.value)) });

        // El campo se llama `campo[]`: para Inertia, como cualquier input repetido.
        form.reset('campo[]');
        await asentar();
        expect(chips()).toEqual(esperado);
        expect(form.getData()).toEqual(esperado.length ? { campo: ['1', '2'] } : {});

        await elegir('Tres');
        form.reset();
        await asentar();
        expect(chips()).toEqual(esperado);
    });
});

describe('KoreSelect · dentro de otra capa', () => {
    it('el primer Escape cierra el select y el segundo, la capa de fuera', async () => {
        const fuera = ref(true);
        const Modal = defineComponent(() => {
            const capa = useLayer(() => {
                fuera.value = false;
                capa.close();
            });
            capa.open();
            return () => h('div', { 'data-kore-layer': '' }, [h(KoreSelect, { options: OPCIONES })]);
        });
        montar(() => h(Modal));
        await w.get('[role="combobox"]').trigger('click');
        await asentar();
        const escape = () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

        escape();
        await asentar();
        expect(w.get('[role="combobox"]').attributes('aria-expanded')).toBe('false');
        expect(fuera.value).toBe(true);
        escape();
        expect(fuera.value).toBe(false);
    });
});

describe('KoreSelect · diez mil opciones', () => {
    const MUCHAS = Array.from({ length: 10_000 }, (_, i) => ({ value: i, label: `Opción ${String(i).padStart(5, '0')}` }));
    const lista = () => document.querySelector<HTMLElement>('[role="listbox"]')!.parentElement!;
    const pintadas = () => Array.from(lista().querySelectorAll('[role="option"]'));
    const tecla = async (key: string) => {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        await asentar();
    };
    const activa = () => document.getElementById(document.activeElement!.getAttribute('aria-activedescendant') ?? '-')?.textContent;

    it('pinta solo un tramo, y dice cuántas hay', async () => {
        montar(() => h(KoreSelect, { options: MUCHAS, modelValue: 5000 }));
        await w.get('[role="combobox"]').trigger('click');
        await asentar();

        expect(pintadas().length).toBeLessThan(100);
        expect(pintadas()[0]!.getAttribute('aria-setsize')).toBe('10000');
        expect(activa()).toBe('Opción 05000');
        const elegida = pintadas().find((o) => o.getAttribute('aria-selected') === 'true')!;
        expect(elegida.getAttribute('aria-posinset')).toBe('5001');
    });

    it('teclado, desplazamiento y filtro llegan a cualquier opción', async () => {
        montar(() => h(KoreSelect, { options: MUCHAS, searchable: true }));
        await w.get('[role="combobox"]').trigger('click');
        await asentar();
        await tecla('ArrowUp');
        expect(activa()).toBe('Opción 09999');
        await tecla('ArrowDown');
        expect(activa()).toBe('Opción 00000');

        lista().scrollTop = 32 * 3000;
        lista().dispatchEvent(new Event('scroll'));
        await asentar();
        expect(pintadas().map((o) => o.textContent)).toContain('Opción 03000');
        // La activa ya no está pintada: no se apunta a un id que no existe.
        expect(document.activeElement!.getAttribute('aria-activedescendant')).toBeNull();

        const buscador = document.querySelector<HTMLInputElement>('[data-kore-layer] input')!;
        buscador.value = '07777';
        buscador.dispatchEvent(new Event('input'));
        await asentar();
        expect(pintadas().map((o) => o.textContent)).toEqual(['Opción 07777']);
    });
});
