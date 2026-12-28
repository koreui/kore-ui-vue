import { defineComponent, h, nextTick, reactive, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { KoreSelect, provideKoreErrors } from '../src';
import { hidratar, montar } from './helpers';

const PAISES = [
    { value: 'es', label: 'España', nota: 'Madrid', foto: '/es.png' },
    { value: 'fr', label: 'Francia', nota: 'París' },
    { value: 'pt', label: 'Portugal', nota: 'Lisboa' },
];

const montados: VueWrapper[] = [];

/** Como `montar`, con el v-model conectado y desmontando al acabar. */
function crear(props: Record<string, unknown> = {}, kore = {}) {
    const { wrapper } = montar(KoreSelect, {
        props: {
            options: PAISES,
            label: 'País',
            'onUpdate:modelValue': (v: unknown) => wrapper.setProps({ modelValue: v }),
            ...props,
        },
        kore,
    });
    montados.push(wrapper);
    return wrapper;
}

const disparador = (w: VueWrapper) => w.get('[role="combobox"]');
const panel = () => document.querySelector<HTMLElement>('[data-kore-layer]');
const abierto = () => panel() !== null && panel()!.style.display !== 'none';
const opciones = () => Array.from(document.querySelectorAll<HTMLElement>('[data-kore-layer] [role="option"]'));
const textos = () => opciones().map((o) => o.textContent!.trim());
const buscador = () => panel()!.querySelector<HTMLInputElement>('input[type="text"]')!;
const emitido = (w: VueWrapper) => (w.emitted('update:modelValue') ?? []).map(([v]) => v);

/** Deja pasar el render, el nextTick de la apertura y la colocación. */
async function asentar() {
    for (let i = 0; i < 4; i++) await nextTick();
}

async function abrir(w: VueWrapper) {
    await disparador(w).trigger('click');
    await asentar();
}

/** Pulsa una tecla en lo que tenga el foco, como haría una persona. */
async function tecla(key: string, mas: KeyboardEventInit = {}) {
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mas });
    document.activeElement!.dispatchEvent(evento);
    await asentar();
    return evento;
}

async function pulsar(el: HTMLElement) {
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    el.click();
    await asentar();
}

async function buscar(texto: string) {
    buscador().value = texto;
    buscador().dispatchEvent(new Event('input', { bubbles: true }));
    await asentar();
}

/** La opción que el control con el foco anuncia como activa. */
function activa() {
    const id = document.activeElement!.getAttribute('aria-activedescendant');
    if (!id) return null;
    const el = document.getElementById(id);
    expect(el, 'aria-activedescendant apunta a un elemento que no existe').not.toBeNull();
    return el!.textContent!.trim();
}

beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    // jsdom no maqueta: sin esto el panel cree que su ancla ha dejado de pintarse.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});

afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('KoreSelect · panel', () => {
    it('no monta el panel hasta la primera apertura, y luego lo conserva oculto', async () => {
        const w = crear({ placeholder: 'Elige uno' });
        expect(panel()).toBeNull();
        expect(disparador(w).text()).toBe('Elige uno');

        await abrir(w);
        expect(abierto()).toBe(true);
        expect(panel()!.parentElement).toBe(document.body);
        expect(textos()).toEqual(['España', 'Francia', 'Portugal']);

        await abrir(w);
        expect(abierto()).toBe(false);
        expect(panel()).not.toBeNull();
    });

    it('elegir emite el valor, enseña la etiqueta, cierra y devuelve el foco', async () => {
        const w = crear();
        await abrir(w);
        await pulsar(opciones()[1]!);

        expect(emitido(w)).toEqual(['fr']);
        expect(disparador(w).text()).toBe('Francia');
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(disparador(w).element);
    });

    it('un clic fuera cierra sin llevarse el foco, y uno dentro no', async () => {
        const w = crear({ searchable: true });
        const fuera = document.createElement('button');
        fuera.addEventListener('mousedown', (e) => e.stopPropagation());
        document.body.append(fuera);
        await abrir(w);

        buscador().dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        await asentar();
        expect(abierto()).toBe(true);

        fuera.focus();
        await pulsar(fuera);
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(fuera);
        fuera.remove();
    });

    it('sin opciones lo dice, y lo anuncia', async () => {
        const w = crear({ options: [] });
        await abrir(w);

        expect(panel()!.querySelector('[role="status"]')!.textContent!.trim()).toBe('Sin resultados');
        expect(opciones()).toHaveLength(0);
    });

    it('al desmontarse abierto no deja nada en el documento', async () => {
        const w = crear();
        await abrir(w);
        w.unmount();
        montados.length = 0;

        expect(panel()).toBeNull();
        expect((await tecla('Escape')).defaultPrevented).toBe(false);
    });

    it('se cierra si se bloquea con el panel abierto', async () => {
        const w = crear();
        await abrir(w);
        await w.setProps({ disabled: true });

        expect(abierto()).toBe(false);
    });

    it('animated=false marca el campo y su panel', async () => {
        const w = crear({ animated: false });
        await abrir(w);

        expect(w.attributes('data-kore-motion')).toBe('off');
        expect(panel()!.dataset.koreMotion).toBe('off');
    });

    it('en inglés, los textos salen de la configuración', async () => {
        const w = crear({ options: [], searchable: true, modelValue: 'x', clearable: true }, { locale: 'en' });
        await abrir(w);

        expect(panel()!.textContent).not.toContain('Sin resultados');
        expect(buscador().getAttribute('aria-label')).toBe('Search');
        expect(w.find('button[aria-label="Clear"]').exists()).toBe(true);
    });
});

describe('KoreSelect · opciones y valor', () => {
    it('conserva el tipo del valor', async () => {
        const w = crear({ options: [{ id: 1, nombre: 'Uno' }, { id: 2, nombre: 'Dos' }], optionValue: 'id', optionLabel: 'nombre' });
        await abrir(w);
        await pulsar(opciones()[1]!);
        expect(emitido(w)).toEqual([2]);

        const si = crear({ options: [{ value: true, label: 'Sí' }, { value: false, label: 'No' }], modelValue: false });
        expect(disparador(si).text()).toBe('No');
        await abrir(si);
        await pulsar(opciones().find((o) => o.textContent!.includes('Sí'))!);
        expect(emitido(si)).toEqual([true]);
    });

    it('un valor que llega como cadena encuentra su opción numérica', () => {
        const w = crear({ options: [{ value: 7, label: 'Siete' }], modelValue: '7' });

        expect(disparador(w).text()).toBe('Siete');
    });

    it('acepta una lista de valores y un objeto valor → etiqueta', async () => {
        const lista = crear({ options: ['rojo', 'verde'] });
        await abrir(lista);
        await pulsar(opciones()[1]!);
        expect(emitido(lista)).toEqual(['verde']);
        lista.unmount();
        montados.length = 0;

        const objeto = crear({ options: { mx: 'México', us: 'EE. UU.' } });
        await abrir(objeto);
        expect(textos()).toEqual(['México', 'EE. UU.']);
        await pulsar(opciones()[0]!);
        expect(emitido(objeto)).toEqual(['mx']);
    });

    it('sin v-model no se queda en false, y funciona por su cuenta', async () => {
        const { wrapper } = montar(KoreSelect, { props: { options: PAISES, placeholder: 'Elige' } });
        montados.push(wrapper);
        expect(disparador(wrapper).text()).toBe('Elige');
        await abrir(wrapper);
        await pulsar(opciones()[0]!);

        expect(disparador(wrapper).text()).toBe('España');
    });

    it('enseña descripción e imagen, y la imagen no se lee', async () => {
        const w = crear({ optionDescription: 'nota', optionImage: 'foto' });
        await abrir(w);

        expect(opciones()[0]!.textContent).toContain('Madrid');
        expect(opciones()[0]!.querySelector('img')!.getAttribute('src')).toBe('/es.png');
        expect(opciones()[0]!.querySelector('img')!.getAttribute('alt')).toBe('');
        expect(opciones()[1]!.querySelector('img')).toBeNull();
    });

    it('un valor que no está entre las opciones se enseña tal cual', () => {
        expect(disparador(crear({ modelValue: 'zz' })).text()).toBe('zz');
    });

    it('la cadena vacía es «sin valor» salvo que sea una opción', () => {
        expect(disparador(crear({ modelValue: '', placeholder: 'Elige' })).text()).toBe('Elige');
        expect(disparador(crear({ modelValue: '', options: { '': 'Todos' } })).text()).toBe('Todos');
    });

    it('limpiar deja null, devuelve el foco y no abre el panel', async () => {
        const w = crear({ modelValue: 'es', clearable: true });
        await w.get('button[aria-label="Limpiar"]').trigger('click');

        expect(emitido(w)).toEqual([null]);
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(disparador(w).element);
        expect(w.find('button[aria-label="Limpiar"]').exists()).toBe(false);
    });

    it('sigue al v-model y a las opciones con el panel abierto, y el resaltado sigue a su opción', async () => {
        const w = crear({ modelValue: 'fr' });
        await abrir(w);
        expect(activa()).toBe('Francia');

        await w.setProps({ options: [{ value: 'be', label: 'Bélgica' }, ...PAISES] });
        await asentar();
        expect(textos()).toEqual(['Bélgica', 'España', 'Francia', 'Portugal']);
        expect(activa()).toBe('Francia');

        await w.setProps({ modelValue: 'be' });
        expect(disparador(w).text()).toBe('Bélgica');
        expect(opciones()[0]!.getAttribute('aria-selected')).toBe('true');

        await w.setProps({ options: [{ value: 'be', label: 'Belgique' }] });
        await asentar();
        expect(disparador(w).text()).toBe('Belgique');
        expect(activa()).toBeNull();
    });

    it('se entera de un push en una lista reactiva', async () => {
        const lista = ref([...PAISES]);
        const { wrapper } = montar(defineComponent(() => () => h(KoreSelect, { options: lista.value })));
        montados.push(wrapper);
        await abrir(wrapper);
        lista.value.push({ value: 'it', label: 'Italia', nota: 'Roma' });
        await asentar();

        expect(textos()).toContain('Italia');
    });
});

describe('KoreSelect · búsqueda local', () => {
    it('lleva el foco al buscador, filtra por etiqueta y olvida lo escrito al cerrar', async () => {
        const w = crear({ searchable: true });
        await abrir(w);
        expect(document.activeElement).toBe(buscador());

        await buscar('PORT');
        expect(textos()).toEqual(['Portugal']);
        await buscar('zzz');
        expect(panel()!.textContent).toContain('Sin resultados');

        await tecla('Escape');
        await abrir(w);
        expect(buscador().value).toBe('');
        expect(textos()).toHaveLength(3);
    });
});

describe('KoreSelect · múltiple', () => {
    it('acumula sin cerrar, quita al repetir y no muta el array recibido', async () => {
        const inicial = ['es'];
        const w = crear({ multiple: true, modelValue: inicial });
        await abrir(w);
        await pulsar(opciones()[2]!);
        expect(abierto()).toBe(true);
        await pulsar(opciones()[0]!);

        expect(emitido(w)).toEqual([['es', 'pt'], ['pt']]);
        expect(inicial).toEqual(['es']);
    });

    it('cada chip se quita con su botón, que tiene nombre y no abre el panel', async () => {
        const w = crear({ multiple: true, modelValue: ['es', 'pt'] });
        await w.get('button[aria-label="Quitar: España"]').trigger('click');

        expect(emitido(w)).toEqual([['pt']]);
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(disparador(w).element);
    });

    it('ningún botón va dentro de otro', () => {
        const w = crear({ multiple: true, modelValue: ['es', 'pt'], clearable: true });
        const sencillo = crear({ modelValue: 'es', clearable: true });

        expect(w.findAll('button')).toHaveLength(4);
        expect(w.find('button button').exists() || sencillo.find('button button').exists()).toBe(false);
    });

    it('max impide elegir más, lo anuncia y deja quitar', async () => {
        const w = crear({ multiple: true, max: 2, modelValue: ['es', 'fr'] });
        await abrir(w);
        expect(opciones().map((o) => o.getAttribute('aria-disabled'))).toEqual([null, null, 'true']);

        await pulsar(opciones()[2]!);
        expect(emitido(w)).toEqual([]);
        await pulsar(opciones()[0]!);
        await pulsar(opciones()[2]!);
        expect(emitido(w)).toEqual([['fr'], ['fr', 'pt']]);
    });

    it('limpiar deja una lista vacía, y null se admite como vacía', async () => {
        const w = crear({ multiple: true, clearable: true, modelValue: ['es'] });
        await w.get('button[aria-label="Limpiar"]').trigger('click');
        expect(emitido(w)).toEqual([[]]);

        await w.setProps({ modelValue: null, placeholder: 'Ninguno' });
        expect(disparador(w).text()).toBe('Ninguno');
        await abrir(w);
        await pulsar(opciones()[0]!);
        expect(emitido(w).at(-1)).toEqual(['es']);
    });
});

describe('KoreSelect · crear', () => {
    it('ofrece crear lo que no existe, y no lo que ya está', async () => {
        const w = crear({ creatable: true });
        await abrir(w);
        await buscar('españa');
        expect(textos()).toEqual(['España']);

        await buscar(' Italia ');
        expect(textos()).toEqual(['Crear « Italia »']);
        await tecla('ArrowDown');
        expect(activa()).toContain('Crear');
        await tecla('Enter');

        expect(emitido(w)).toEqual(['Italia']);
        expect(disparador(w).text()).toBe('Italia');
        await abrir(w);
        expect(textos()).toEqual(['España', 'Francia', 'Portugal', 'Italia']);
    });

    it('en múltiple sigue abierto y limpia el texto; con el cupo lleno no ofrece crear', async () => {
        const w = crear({ creatable: true, multiple: true, max: 1 });
        await abrir(w);
        await buscar('Uno');
        await pulsar(opciones()[0]!);
        expect(emitido(w)).toEqual([['Uno']]);
        expect(abierto()).toBe(true);
        expect(buscador().value).toBe('');

        await buscar('Dos');
        expect(opciones()).toHaveLength(0);
    });

    it('no repite la creada cuando el servidor ya la devuelve', async () => {
        const w = crear({ creatable: true });
        await abrir(w);
        await buscar('Italia');
        await pulsar(opciones()[0]!);
        await w.setProps({ options: [...PAISES, { value: 'Italia', label: 'Italia' }] });
        await abrir(w);

        expect(textos().filter((t) => t === 'Italia')).toHaveLength(1);
    });
});

describe('KoreSelect · teclado', () => {
    it.each(['Enter', ' ', 'ArrowDown', 'ArrowUp'])('«%s» abre desde el disparador', async (key) => {
        const w = crear();
        (disparador(w).element as HTMLElement).focus();
        expect((await tecla(key)).defaultPrevented).toBe(true);

        expect(abierto()).toBe(true);
        expect(emitido(w)).toEqual([]);
    });

    it('las flechas dan la vuelta, Home y End van a los extremos y Enter elige', async () => {
        const w = crear();
        (disparador(w).element as HTMLElement).focus();
        await tecla('Enter');
        expect(activa()).toBeNull();
        await tecla('ArrowDown');
        expect(activa()).toBe('España');
        await tecla('ArrowUp');
        expect(activa()).toBe('Portugal');
        await tecla('ArrowDown');
        expect(activa()).toBe('España');
        await tecla('End');
        expect(activa()).toBe('Portugal');
        await tecla('Home');
        await tecla('ArrowDown');
        await tecla('Enter');

        expect(emitido(w)).toEqual(['fr']);
        expect(abierto()).toBe(false);
    });

    it('Home y End abren en el extremo; el espacio elige', async () => {
        const w = crear();
        (disparador(w).element as HTMLElement).focus();
        await tecla('End');
        expect(activa()).toBe('Portugal');
        await tecla(' ');

        expect(emitido(w)).toEqual(['pt']);
    });

    it('al abrir, lo resaltado es lo elegido y queda a la vista', async () => {
        const w = crear({ modelValue: 'pt' });
        await abrir(w);

        expect(activa()).toBe('Portugal');
        expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts.at(-1)).toBe(opciones()[2]);
    });

    it('desde el buscador también se navega, y con texto Home, End y el espacio son suyos', async () => {
        const w = crear({ searchable: true });
        await abrir(w);
        await tecla('End');
        expect(activa()).toBe('Portugal');

        await buscar('a');
        expect((await tecla('Home')).defaultPrevented).toBe(false);
        expect((await tecla(' ')).defaultPrevented).toBe(false);
        await tecla('ArrowDown');
        await tecla('Enter');
        expect(emitido(w)).toHaveLength(1);
        expect(document.activeElement).toBe(disparador(w).element);
    });

    it('Tab cierra y sale desde el disparador', async () => {
        const w = crear({ searchable: true });
        await abrir(w);
        const evento = await tecla('Tab');

        expect(evento.defaultPrevented).toBe(false);
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(disparador(w).element);
        expect(emitido(w)).toEqual([]);
    });

    it('Escape cierra solo el select, y cerrado no se lo queda', async () => {
        const w = crear({ searchable: true });
        await abrir(w);
        expect((await tecla('Escape')).defaultPrevented).toBe(true);
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(disparador(w).element);

        expect((await tecla('Escape')).defaultPrevented).toBe(false);
    });

    it('Enter mientras se compone un carácter no elige', async () => {
        const w = crear({ searchable: true });
        await abrir(w);
        await tecla('ArrowDown');
        await tecla('Enter', { isComposing: true });

        expect(emitido(w)).toEqual([]);
    });

    it('Enter en el botón de un chip no abre el panel', async () => {
        const w = crear({ multiple: true, modelValue: ['es'] });
        (w.get('button[aria-label="Quitar: España"]').element as HTMLElement).focus();

        expect((await tecla('Enter')).defaultPrevented).toBe(false);
        expect(abierto()).toBe(false);
    });
});

describe('KoreSelect · accesibilidad y estados', () => {
    it('es un combobox con nombre, que controla la lista solo cuando existe', async () => {
        const w = crear({ hint: 'Donde vives', required: true });
        const d = disparador(w);
        const etiqueta = w.get('label');
        expect(d.attributes()).toMatchObject({
            'aria-expanded': 'false',
            'aria-haspopup': 'listbox',
            'aria-labelledby': etiqueta.attributes('id'),
            'aria-required': 'true',
        });
        expect(d.attributes('aria-controls')).toBeUndefined();
        expect(w.get(`#${d.attributes('aria-describedby')}`).text()).toBe('Donde vives');

        await abrir(w);
        const lista = document.getElementById(d.attributes('aria-controls')!)!;
        expect(d.attributes('aria-expanded')).toBe('true');
        expect(lista.getAttribute('role')).toBe('listbox');
        expect(lista.getAttribute('aria-labelledby')).toBe(etiqueta.attributes('id'));
        expect(document.querySelectorAll('[role="listbox"]')).toHaveLength(1);
        // Un listbox solo admite opciones y grupos: ni el buscador ni el aviso de vacío.
        const roles = Array.from(lista.querySelectorAll('[role]'), (e) => e.getAttribute('role'));
        expect(new Set(roles)).toEqual(new Set(['presentation', 'option']));
    });

    it('la lista múltiple lo declara', async () => {
        const w = crear({ multiple: true, modelValue: ['fr'] });
        await abrir(w);

        expect(document.querySelector('[role="listbox"]')!.getAttribute('aria-multiselectable')).toBe('true');
        expect(opciones().map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
        expect(disparador(w).text()).toBe('Francia');
    });

    it('pulsar la etiqueta enfoca sin abrir', async () => {
        const w = crear();
        await w.get('label').trigger('click');

        expect(document.activeElement).toBe(disparador(w).element);
        expect(abierto()).toBe(false);
    });

    it('aria-label va al combobox; clase, data y eventos, a la raíz', async () => {
        const w = crear({ label: undefined, 'aria-label': 'País', class: 'mia', 'data-a': '1' });

        expect(disparador(w).attributes('aria-label')).toBe('País');
        expect(disparador(w).classes()).not.toContain('mia');
        expect(w.get('.mia').attributes('data-a')).toBe('1');
        await abrir(w);
        expect(document.querySelector('[role="listbox"]')!.getAttribute('aria-label')).toBe('País');
    });

    it('el error marca el campo, por prop o por nombre', async () => {
        const errors = reactive({ tags: 'Elige alguno' });
        const { wrapper } = montar(
            defineComponent(() => {
                provideKoreErrors(() => errors);
                return () => [h(KoreSelect, { name: 'tags', multiple: true }), h(KoreSelect, { error: 'Mal' })];
            }),
        );
        montados.push(wrapper);

        expect(wrapper.findAll('[role="alert"]').map((e) => e.text())).toEqual(['Elige alguno', 'Mal']);
        for (const d of wrapper.findAll('[role="combobox"]')) {
            expect(d.attributes('aria-invalid')).toBe('true');
            expect(wrapper.find(`#${d.attributes('aria-describedby')}`).exists()).toBe(true);
        }
    });

    it.each(['disabled', 'readonly'])('%s no abre, no deja limpiar ni quitar chips', async (estado) => {
        const w = crear({ [estado]: true, multiple: true, clearable: true, modelValue: ['es'] });
        await abrir(w);
        (disparador(w).element as HTMLElement).focus();
        disparador(w).element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await asentar();

        expect(abierto()).toBe(false);
        expect(w.findAll('button')).toHaveLength(1);
        expect(disparador(w).attributes('disabled') !== undefined).toBe(estado === 'disabled');
        expect(disparador(w).attributes('aria-readonly')).toBe(estado === 'readonly' ? 'true' : undefined);
    });

    it('cada tamaño usa el relleno común de los controles', () => {
        expect(disparador(crear({ size: 'sm' })).classes()).toContain('text-xs');
        expect(disparador(crear({ size: 'lg' })).classes()).toContain('text-base');
        expect(disparador(crear({}, { form: { size: 'lg' } })).classes()).toContain('text-base');
    });
});

describe('KoreSelect · nativo', () => {
    it('es un <select> etiquetado que conserva el tipo', async () => {
        const w = crear({ native: true, options: [{ value: 1, label: 'Uno' }, { value: 2, label: 'Dos' }], placeholder: 'Elige' });
        const s = w.get('select');
        expect(w.get('label').attributes('for')).toBe(s.attributes('id'));
        expect(s.element.value).toBe('');

        await s.setValue('2');
        expect(emitido(w)).toEqual([2]);
        await s.setValue('');
        expect(emitido(w).at(-1)).toBeNull();
        await w.setProps({ modelValue: 1 });
        expect(s.element.value).toBe('1');
    });

    it('sigue a las opciones nuevas', async () => {
        const w = crear({ native: true, modelValue: 'it' });
        await w.setProps({ options: [...PAISES, { value: 'it', label: 'Italia' }] });

        expect(w.findAll('option')).toHaveLength(4);
        expect(w.get('select').element.value).toBe('it');
    });

    it('agrupa y admite varias', async () => {
        const w = crear({
            grouped: true,
            native: true,
            options: { Norte: { mty: 'Monterrey' }, Centro: [{ value: 'gdl', label: 'Guadalajara' }] },
        });
        expect(w.findAll('optgroup').map((g) => g.attributes('label'))).toEqual(['Norte', 'Centro']);
        await w.get('select').setValue('gdl');
        expect(emitido(w)).toEqual(['gdl']);

        const varias = crear({ native: true, multiple: true, modelValue: ['es'] });
        await varias.get('select').setValue(['es', 'pt']);
        expect(emitido(varias)).toEqual([['es', 'pt']]);
    });

    it('de solo lectura bloquea ratón y teclado, pero no el tabulador', () => {
        const s = crear({ native: true, readonly: true }).get('select').element;
        const lanzar = (e: Event) => !s.dispatchEvent(e);

        expect(lanzar(new MouseEvent('mousedown', { cancelable: true }))).toBe(true);
        expect(lanzar(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }))).toBe(true);
        expect(lanzar(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }))).toBe(false);
        expect(s.disabled).toBe(false);
    });
});

describe('KoreSelect · una opción de valor null', () => {
    const conNinguno = [{ value: null, label: 'Sin asignar' }, { value: 1, label: 'Ana' }];

    it('es no tener valor: sale elegida con null, y elegirla da null', async () => {
        const w = crear({ options: conNinguno, modelValue: null, placeholder: 'Elige', clearable: true });
        expect(w.get('[role=combobox]').text()).toBe('Sin asignar');
        expect(w.find('[aria-label="Limpiar"]').exists()).toBe(false);

        await w.setProps({ modelValue: 1 });
        await abrir(w);
        await pulsar(document.querySelector<HTMLElement>('[role=option]')!);
        expect(emitido(w).at(-1)).toBeNull();
    });

    it('en nativo también', async () => {
        const w = crear({ options: conNinguno, modelValue: 1, native: true });
        await w.get('select').setValue('');
        expect(emitido(w)).toEqual([null]);
    });

    it('en múltiple las quita todas', async () => {
        const w = crear({ options: conNinguno, modelValue: [1], multiple: true });
        await abrir(w);
        await pulsar(document.querySelector<HTMLElement>('[role=option]')!);
        expect(emitido(w).at(-1)).toEqual([]);
    });

    it('avisa si optionValue está mal escrito', () => {
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
        crear({ options: [{ id: 1, label: 'Ana' }], optionValue: 'idd' });
        expect(aviso.mock.calls.flat().join()).toContain('«idd»');
    });
});

it('KoreSelect suma su descripción a la del consumidor', () => {
    const w = crear({ id: 's', error: 'Mal', 'aria-describedby': 'mia' });
    expect(w.get('[role=combobox]').attributes('aria-describedby')).toBe('mia s-error');
});

describe('KoreSelect · SSR', () => {
    it.each([
        ['sencillo', { modelValue: 'es', clearable: true, name: 'pais' }, 'España'],
        ['vacío', { placeholder: 'Elige' }, 'Elige'],
        ['múltiple con chips', { modelValue: ['es', 'pt'], multiple: true, clearable: true, name: 'p' }, 'name="p[]"'],
        ['buscable', { searchable: true, async: '/x' }, 'aria-expanded="false"'],
        ['nativo', { native: true, modelValue: 'fr', placeholder: 'Elige' }, 'value="fr" selected'],
        ['agrupado', { grouped: true, native: true, options: { A: { x: 'X' } }, modelValue: 'x' }, 'value="x" selected'],
    ])('%s se hidrata sin avisos', async (_, props, esperado) => {
        const { html, teleports } = await hidratar(KoreSelect, { options: PAISES, label: 'País', ...props });

        expect(html).toContain(esperado);
        expect(teleports).toEqual({});
    });
});
