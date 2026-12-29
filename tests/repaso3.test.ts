/** Fallos del tercer repaso: lo que solo pasa en Safari y en Firefox. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, onMounted } from 'vue';
import { createKoreUi, KoreButton, KoreCard, KoreDataTable, KoreDropdown, KoreChart, KoreChartLine, KoreChartStream, KoreChartTooltip, KoreDatepicker, KoreNavbar, KoreProgress, KoreRepeater, KoreSelect, KoreShell, KoreSpotlight, KoreStepper, KoreStepperItem, KoreTagInput, KoreTree, KoreUpload, useSpotlight } from '../src';
import { createFocusTrap } from '../src/utils/focus-trap';
import { focusedOrPressed } from '../src/utils/pointer-mode';
import { montar } from './helpers';

const el = (id: string) => document.getElementById(id)!;
const tab = (shiftKey = false) => {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(event);
    return event.defaultPrevented;
};

describe('tabulador en Safari', () => {
    beforeEach(() => {
        Object.defineProperty(HTMLElement.prototype, 'offsetParent', { configurable: true, get(this: HTMLElement) { return this.parentNode; } });
        document.body.innerHTML = '<div id="panel" tabindex="-1"><input id="campo"><input id="hora" type="time"><button id="no">No</button><button id="si">Sí</button></div>';
    });
    afterEach(() => vi.restoreAllMocks());

    it('dentro de una ventana pasa también por los botones, que él se salta', () => {
        vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Apple Computer, Inc.');
        const trap = createFocusTrap(el('panel'));
        trap.activate();
        el('no').focus();
        expect([tab(), document.activeElement!.id]).toEqual([true, 'si']);
        expect([tab(true), document.activeElement!.id]).toEqual([true, 'no']);
        // En una hora, el tabulador va de las horas a los minutos.
        el('hora').focus();
        expect([tab(), document.activeElement!.id]).toEqual([false, 'hora']);
        // Un editor que se queda la tecla para sangrar.
        el('campo').focus();
        el('campo').addEventListener('keydown', (event) => event.preventDefault());
        tab();
        expect(document.activeElement!.id).toBe('campo');
        trap.deactivate(false);
    });

    it('los demás navegadores dan el paso ellos', () => {
        vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Google Inc.');
        const trap = createFocusTrap(el('panel'));
        trap.activate();
        el('no').focus();
        expect([tab(), document.activeElement!.id]).toEqual([false, 'no']);
        trap.deactivate(false);
    });

    it('el foco vuelve al botón pulsado aunque el navegador no se lo diera', () => {
        createKoreUi().install({ provide: () => {}, onUnmount: () => {} } as never);
        document.body.insertAdjacentHTML('beforeend', '<button id="abrir"><i id="icono"></i></button>');
        el('icono').dispatchEvent(new Event('pointerdown', { bubbles: true }));
        (document.activeElement as HTMLElement).blur();
        expect(focusedOrPressed()).toBe(el('abrir'));
        const trap = createFocusTrap(el('panel'));
        trap.activate();
        el('campo').focus();
        trap.deactivate();
        expect(document.activeElement).toBe(el('abrir'));
    });
});

describe('fallos que trajeron los arreglos del segundo repaso', () => {
    const m = (c: any, props: Record<string, unknown> = {}, slots: Record<string, any> = {}) => montar(c, { props, slots }).wrapper;
    afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

    it('una columna de moneda en `KoreRepeater` lleva los decimales de su moneda', () => {
        const w = m(KoreRepeater, { modelValue: [{ p: 1250.5 }], fields: [{ key: 'p', type: 'number', props: { mode: 'currency', currency: 'EUR' } }] });
        expect(w.get<HTMLInputElement>('input[inputmode]').element.value).toMatch(/50\D*$/);
    });

    describe('una fecha escrita que no vale', () => {
        const escribir = async (props: Record<string, unknown> = {}) => {
            const w = m(KoreDatepicker, { manualInput: true, modelValue: '1990-03-05', ...props });
            const input = w.get<HTMLInputElement>('input:not([type=hidden])');
            input.element.focus();
            await input.setValue('99/99');
            return { w, input };
        };

        it('no deja enviar el formulario con el valor de antes', async () => {
            const { input } = await escribir();
            input.element.blur();
            await nextTick();
            expect(input.element.checkValidity()).toBe(false);
            await input.trigger('focus');
            await input.setValue('06/03/1990');
            expect(input.element.checkValidity()).toBe(true);
        });

        it('con el ratón apretado, el aviso espera a que se suelte', async () => {
            const { w, input } = await escribir();
            document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
            input.element.blur();
            await nextTick();
            expect(w.find('[aria-invalid=true]').exists()).toBe(false);
            document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
            expect(input.element.checkValidity()).toBe(false);
            await nextTick();
            expect(w.find('[aria-invalid=true]').exists()).toBe(true);
        });

        it('sin sitio para el error, vuelve el valor de antes; y al bloquear el campo, también', async () => {
            const uno = await escribir({ showError: false });
            uno.input.element.blur();
            await nextTick();
            await nextTick();
            expect(uno.input.element.value).toContain('1990');
            const dos = await escribir();
            dos.input.element.blur();
            await nextTick();
            await dos.w.setProps({ disabled: true });
            expect(dos.w.find('[aria-invalid=true]').exists()).toBe(false);
        });
    });

    const dato = [{ x: 'a', n: 1000 }, { x: 'b', n: 2500 }];
    it('gráficos con la misma función: manda el intervalo más corto', async () => {
        vi.useFakeTimers();
        const load = vi.fn();
        const uno = (every: string) => m(KoreChart, { data: dato, x: 'x' }, { default: () => [h(KoreChartLine, { y: 'n' }), h(KoreChartStream, { every, load })] });
        const [lento, rapido] = [uno('60s'), uno('1s')];
        await vi.advanceTimersByTimeAsync(5050);
        expect(load).toHaveBeenCalledTimes(5);
        lento.unmount();
        rapido.unmount();
    });

    it('con todas las series apagadas, el eje es el de siempre y no hay nada que señalar', async () => {
        const w = m(KoreChart, { data: dato, x: 'x', hidden: ['n'] }, { default: () => [h(KoreChartLine, { y: 'n' }), h(KoreChartTooltip)] });
        const ejes = () => w.get('.kore-chart-gutter-y').text();
        const apagado = ejes();
        await w.get('.kore-chart-plot').trigger('keydown', { key: 'ArrowRight' });
        expect(document.querySelector('.kore-chart-tooltip')).toBeNull();
        await w.setProps({ hidden: [] });
        expect(apagado).toBe(ejes());
    });

    it('los botones de un pie van en fila, sin tocar su margen', () => {
        const w = m(KoreCard, {}, { default: 'x', footer: () => [h(KoreButton, { label: 'A', class: 'ml-4' }), h(KoreButton, { label: 'B' })] });
        const pie = w.findAll('button')[0]!.element.parentElement!;
        expect(pie.className).toContain('gap-2');
        expect(pie.className).not.toContain(' [&>:is(button,a)');
    });

    it('Retroceso en un `KoreSelect` múltiple con texto escrito no quita lo elegido', async () => {
        const cambia = vi.fn();
        const w = m(KoreSelect, { multiple: true, searchable: true, modelValue: ['a'], options: ['a', 'b'], 'onUpdate:modelValue': cambia });
        await w.get('[role=combobox]').trigger('click');
        await nextTick();
        const busca = document.querySelector<HTMLInputElement>('input[type=search], input[role=combobox], input[type=text]')!;
        busca.value = 'b';
        busca.dispatchEvent(new Event('input', { bubbles: true }));
        await nextTick();
        busca.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
        expect(cambia).not.toHaveBeenCalled();
    });

    it('`KoreTree` dice en la consola por qué no pudo cargar, si nadie lo recoge', async () => {
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const props = { nodes: [{ key: 1, label: 'Raíz' }], expanded: [1], loadChildren: () => Promise.reject(new Error('sin red')) };
        m(KoreTree, props);
        await vi.waitFor(() => expect(consola).toHaveBeenCalledTimes(1));
        const loadError = vi.fn();
        m(KoreTree, { ...props, onLoadError: loadError });
        await vi.waitFor(() => expect(loadError).toHaveBeenCalled());
        expect(consola).toHaveBeenCalledTimes(1);
    });
});

describe('uso real y accesibilidad', () => {
    const m = (c: any, props: Record<string, unknown> = {}, slots: Record<string, any> = {}) => montar(c, { props, slots }).wrapper;
    afterEach(() => { document.body.innerHTML = ''; localStorage.clear(); });

    describe('un número en una celda se escribe como se lee', () => {
        const editar = async (texto: string, antes: unknown = 1250.5) => {
            const saveCell = vi.fn();
            const w = m(KoreDataTable, { rows: [{ id: 1, n: antes }], columns: [{ key: 'n', label: 'N', type: 'number', editable: true }], saveCell });
            await w.get('[data-edit]').trigger('click');
            const campo = w.get<HTMLInputElement>('td input');
            const abierto = campo.element.value;
            await campo.setValue(texto);
            await campo.trigger('keydown', { key: 'Enter' });
            return { abierto, guardado: saveCell.mock.calls[0]?.[2], w };
        };

        it.each([['77,5', 77.5], ['77.5', 77.5], ['1.234,50', 1234.5], ['1,234.50', 1234.5], ['-3', -3], ['1.5e3', 1500], ['', null]])('«%s»', async (texto, valor) => {
            const { abierto, guardado } = await editar(texto);
            expect([abierto, guardado]).toEqual(['1250,5', valor]);
        });

        it('lo que no es un número no se guarda, y lo dice', async () => {
            for (const texto of ['1-2', '12 34 a 5', 'doce']) {
                const { guardado, w } = await editar(texto);
                expect([guardado, w.find('td [role=alert]').exists()]).toEqual([undefined, true]);
                w.unmount();
            }
        });

        it('sin tocarlo no se guarda, aunque venga como texto del servidor', async () => {
            const { abierto, guardado } = await editar('1250,5', '1250.50');
            expect([abierto, guardado]).toEqual(['1250,5', undefined]);
        });
    });

    it('la tabla escribe el año entero, no inventa fechas y llama a cada casilla por su fila', () => {
        const w = m(KoreDataTable, { rows: [{ id: 1, f: '1926-03-05', b: '' }, { id: 2, f: '2026-02-30', b: true }], columns: [{ key: 'f', type: 'date' }, { key: 'b', type: 'boolean' }, { key: 'x', type: 'actions', label: '', actions: [{ label: 'Ver' }] }], selectable: true });
        const [una, otra] = w.findAll('tbody tr');
        expect([una!.text(), otra!.text()]).toEqual([expect.stringContaining('05/03/1926'), expect.stringContaining('2026-02-30')]);
        expect(una!.get('input[type=checkbox]').attributes('aria-label')).toBe('Seleccionar fila: 05/03/1926');
        expect(una!.html()).not.toContain('aria-label="Sí"');
        expect(una!.get('button[aria-haspopup]').attributes('aria-label')).toBe('Acciones');
    });

    it('`KoreSpotlight` y `KoreUpload` no enlazan direcciones que ejecuten código', async () => {
        vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement; });
        Element.prototype.scrollIntoView = vi.fn();
        m(defineComponent({ setup: () => (onMounted(useSpotlight().open), () => h(KoreSpotlight, { showResultsWithoutInput: true, items: [{ name: 'Mala', href: 'java\nscript:alert(1)' }, { name: 'Buena', href: '/b' }] })) }));
        await vi.waitFor(() => expect(document.querySelectorAll('[role=option]')).toHaveLength(2));
        expect([...document.querySelectorAll('[role=option]')].map((el) => el.getAttribute('href'))).toEqual([null, '/b']);
        const w = m(KoreUpload, { existing: [{ name: 'a.pdf', url: 'javascript:alert(1)' }] });
        expect(w.find('li a').exists()).toBe(false);
    });

    it('al pasar de paso, el foco va al contenido nuevo', async () => {
        const w = m(KoreStepper, {}, {
            default: () => ['a', 'b'].map((id) => h(KoreStepperItem, { id, label: id }, () => h('input', { name: id }))),
            navigation: ({ next }: any) => h('button', { id: 'sig', onClick: next }, 'Siguiente'),
        });
        w.get<HTMLElement>('#sig').element.focus();
        await w.get('#sig').trigger('click');
        await vi.waitFor(() => expect((document.activeElement as HTMLElement).querySelector('[name=b]')).toBeTruthy());
    });

    it('la barra de progreso se llama como se le diga, y «Cargando» solo si no se sabe cuánto falta', () => {
        const nombre = (props: Record<string, unknown>) => m(KoreProgress, props).get('[role=progressbar]').attributes('aria-label');
        expect([nombre({ value: 5, 'aria-label': 'Avance' }), nombre({ value: 5, label: 'Subida' }), nombre({ value: 5 }), nombre({})]).toEqual(['Avance', 'Subida', 'Progreso', 'Cargando']);
        expect(m(KoreProgress, { value: 5, class: 'mt-4', 'aria-label': 'x' }).attributes()).toEqual({ class: 'mt-4 w-full' });
    });

    it('un aviso que se va no vuelve a leer lo que se añadió antes', async () => {
        const w = m(KoreTagInput, { modelValue: [], 'onUpdate:modelValue': (v: string[]) => w.setProps({ modelValue: v }) });
        const campo = w.get('input[type=text]');
        const intro = async (texto: string) => { await campo.setValue(texto); await campo.trigger('keydown', { key: 'Enter' }); await nextTick(); };
        await intro('uno');
        expect(w.get('[role=status]').text()).toContain('uno');
        await intro('uno');
        await campo.setValue('');
        expect(w.get('[role=status]').text()).toBe('');
    });

    it('al quitar un archivo ya subido, el foco pasa al siguiente', async () => {
        const w: any = m(KoreUpload, { existing: [{ name: 'a' }, { name: 'b' }], removeExisting: (f: any) => w.setProps({ existing: w.props('existing').filter((x: any) => x.name !== f.name) }) });
        const quitar = () => w.findAll('[data-remove-existing]');
        quitar()[0].element.focus();
        await quitar()[0].trigger('click');
        await vi.waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toContain('b'));
    });

    it('un botón de menú sin barra no promete nada, y avisa', async () => {
        const consola = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const w = m(KoreShell, {}, { navbar: () => h(KoreNavbar, { toggleFor: 'otra' }), default: 'x' });
        await vi.waitFor(() => expect(consola).toHaveBeenCalledWith(expect.stringContaining('«otra»')));
        expect(w.get('header button, .kore-navbar button').attributes()).not.toHaveProperty('aria-controls');
        consola.mockRestore();
    });

    it('nombres: la rama del árbol sin «Cerrar», y el menú, como su botón', async () => {
        const arbol = m(KoreTree, { nodes: [{ key: 1, label: 'src', children: [{ key: 2, label: 'a' }] }], expanded: [1] });
        const rama = arbol.get('[role=treeitem]');
        expect(document.getElementById(rama.attributes('aria-labelledby')!)!.textContent!.trim()).toBe('src');
        const menu = m(KoreDropdown, {}, { trigger: () => h('button', { 'aria-label': 'Opciones de Ana' }) });
        await menu.get('button').trigger('click');
        await vi.waitFor(() => expect(document.querySelector('[role=menu]')?.getAttribute('aria-label')).toBe('Opciones de Ana'));
    });

    it('con «Seleccionar todo», cientos de elegidas no hacen un campo sin fin', () => {
        const options = Array.from({ length: 120 }, (_, i) => `o${i}`);
        const chips = (props: Record<string, unknown>) => m(KoreSelect, { multiple: true, modelValue: options, options, ...props }).findAll('[data-kore-chip]').length;
        expect([chips({ selectAll: true }), chips({}), chips({ selectAll: true, maxChips: 3 })]).toEqual([20, 120, 3]);
    });
});

it('en Safari, lo pulsado dentro de una ventana recibe el foco al volver; tras una tecla, ya no cuenta', () => {
    document.body.innerHTML = '<div id="v" tabindex="-1"><button id="b">b</button></div>';
    const [v, b] = [document.getElementById('v')!, document.getElementById('b')!];
    b.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    v.focus();
    expect(focusedOrPressed()).toBe(b);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    expect(focusedOrPressed()).toBe(v);
});
