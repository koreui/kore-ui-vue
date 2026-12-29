/** Lo que salió al poner cada página de la demo original junto a la de Vue. */
import { Star } from '@lucide/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import {
    KoreAlert, KoreBreadcrumbs, KoreCard, KoreChart, KoreChartFunnel, KoreChartLine, KoreCheckbox, KoreColorPicker, KoreDataTable, KoreDatepicker, KoreDescriptions, KoreIcon, KoreInput, KoreInputOtp, KoreKbd, KoreKeyValue, KoreModal, KoreNumber, KoreProse,
    KoreRating, KoreRepeater, KoreResult, KoreSelect, KoreSidebar, KoreSpotlight, KoreTab, KoreTabItem, KoreTagInput, KoreTextarea, KoreThemeSwitch, KoreToaster, KoreTooltip, KoreTransfer, KoreUpload, type KoreOptions,
} from '../src';
import { createChartFormat } from '../src/charts/format';
import { montar } from './helpers';

afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });
const valor = (w: { props(): object }) => (w.props() as { modelValue: unknown }).modelValue;
const q = (s: string) => document.body.querySelector<HTMLElement>(s)!;
const m = (c: any, props: Record<string, unknown> = {}, slots: Record<string, any> = {}, kore: KoreOptions = {}) => montar(c, { props, slots, kore }).wrapper;

describe('presentación', () => {
    it('una clase de tamaño manda sobre el del icono, también si es menor', () => {
        const clases = (props: Record<string, unknown>) => m(KoreIcon, { name: Star, ...props }).classes();
        expect(clases({ class: 'size-3 shrink-0' })).not.toContain('size-4');
        expect(clases({ class: ['h-3', 'w-3'] })).not.toContain('size-4');
        expect(clases({ class: 'shrink-0' })).toContain('size-4');
        expect(clases({ class: 'size-3', size: 'lg' })).toContain('size-5');
    });

    it('prose, kbd y result tienen su ajuste, aparte de ui.size', () => {
        expect(m(KoreProse, { html: 'a' }).classes()).toContain('text-base');
        const kore: KoreOptions = { ui: { size: 'lg', prose: { size: 'sm' }, kbd: { size: 'sm' }, result: { status: 'success' } } };
        expect(m(KoreProse, { html: 'a' }, {}, kore).classes()).toContain('text-sm');
        expect(m(KoreKbd, {}, { default: () => 'K' }, kore).classes()).toContain('text-[10px]');
        expect(m(KoreResult, {}, {}, kore).html()).toContain('lucide-circle-check');
        expect(m(KoreResult, { status: 404 }, {}, kore).html()).toContain('lucide-search-x');
    });
});

describe('formularios', () => {
    it('una casilla con `indeterminate` fijo enseña lo que se acaba de pulsar', async () => {
        const w = m(KoreCheckbox, { indeterminate: true, label: 'Todo', modelValue: false, 'onUpdate:modelValue': (v: boolean) => w.setProps({ modelValue: v }) });
        const el = w.get('input').element as HTMLInputElement;
        expect(el.indeterminate).toBe(true);
        el.click();
        await nextTick(); await nextTick();
        expect([el.checked, el.indeterminate]).toEqual([true, false]);
        await w.setProps({ indeterminate: false });
        await w.setProps({ indeterminate: true });
        expect(el.indeterminate).toBe(true);
    });

    it('si quien la usa rechaza el cambio, el guion se queda', async () => {
        const w = m(KoreCheckbox, { indeterminate: true, modelValue: false, 'onUpdate:modelValue': () => {} });
        const el = w.get('input').element as HTMLInputElement;
        el.click();
        await nextTick(); await nextTick();
        expect([el.checked, el.indeterminate]).toEqual([false, true]);
    });

    it('pulsar la descripción marca la casilla, menos en sus enlaces', async () => {
        const w = m(KoreCheckbox, { label: 'Acepto' }, { description: () => [h('span', { class: 'txt' }, 'Lee '), h('a', { href: '#x' }, 'esto')] });
        const el = w.get('input').element as HTMLInputElement;
        await w.get('a').trigger('click');
        expect(el.checked).toBe(false);
        await w.get('.txt').trigger('click');
        expect(el.checked).toBe(true);
    });

    it('pulsar el prefijo enfoca el campo', async () => {
        const w = m(KoreInput, { prefix: 'https://' });
        await w.findAll('span').find((s) => s.text() === 'https://')!.trigger('mousedown');
        expect(document.activeElement).toBe(w.get('input').element);
    });

    it('el textarea que crece cuenta también con el marcador de posición', () => {
        expect(m(KoreTextarea, { autoResize: true, placeholder: 'Un texto largo' }).get('[data-kore-mirror]').text()).toContain('Un texto largo');
    });

    it('el número con botones ocupa lo justo, salvo con `block`', () => {
        const w = m(KoreNumber, { min: 0, max: 10000 });
        expect(w.get('.kore-control').classes()).toContain('inline-flex');
        expect(w.get('[role=spinbutton]').attributes('size')).toBe('5');
        expect(m(KoreNumber, { block: true }).get('.kore-control').classes()).toContain('flex');
        expect(m(KoreNumber, { min: 0 }).get('[role=spinbutton]').attributes('size')).toBeUndefined();
    });

    it('la casilla activa del código lleva el halo de su estado', async () => {
        const de = async (props: Record<string, unknown>) => {
            const w = m(KoreInputOtp, { length: 4, ...props });
            await w.get('input').trigger('focus');
            await nextTick();
            return w.get('[data-kore-digit]').classes().join(' ');
        };
        expect(await de({})).toContain('--kore-ring-halo)');
        expect(await de({ error: 'No vale' })).toContain('--kore-ring-halo-destructive)');
    });

    it('escribir varias etiquetas seguidas no pierde el foco ni lo tecleado', async () => {
        const w = m(KoreTagInput, { clearable: true, modelValue: [], 'onUpdate:modelValue': (v: string[]) => w.setProps({ modelValue: v }) });
        const input = w.get('input[type=text]');
        const movido = vi.spyOn(w.get('[data-kore-box]').element, 'insertBefore');
        (input.element as HTMLInputElement).focus();
        await input.setValue('uno,');
        expect(movido.mock.calls.some(([nodo]) => nodo === input.element)).toBe(false);
        await input.setValue('dos,');
        expect([valor(w), document.activeElement === input.element]).toEqual([['uno', 'dos'], true]);
    });

    it('en los meses, el calendario mide lo mismo que en los días; empotrado, llena su caja', async () => {
        const empotrado = m(KoreDatepicker, { inline: true });
        expect(empotrado.get('table').element.parentElement!.className).toContain('flex-1');
        empotrado.unmount();
        const w = m(KoreDatepicker, { modelValue: '2026-12-15' });
        await w.get('[role=combobox]').trigger('click');
        await nextTick();
        const panel = () => q('table').parentElement!.className;
        expect(panel().split(' ')).not.toContain('w-[252px]');
        q('table').parentElement!.querySelector('button')!.click();
        await nextTick();
        expect(panel().split(' ')).toContain('w-[252px]');
    });

    it('la flecha del color gira y el campo sigue activo con el panel abierto', async () => {
        const w = m(KoreColorPicker);
        await w.get('[role=combobox]').trigger('click');
        await nextTick();
        expect(w.get('[role=combobox]').classes().join(' ')).toContain('--kore-ring-halo');
        expect(w.html()).toContain('rotate-180');
    });

    it('la subida marca los guardados y dice los límites dentro de la zona sin repetirlos en voz alta', () => {
        expect(m(KoreUpload, { static: true, existing: [{ name: 'a.pdf' }] }).html()).toContain('lucide-circle-check');
        const w = m(KoreUpload, { maxSize: 5 });
        expect(w.get('[data-kore-dropzone] [aria-hidden=true].text-xs').text()).toContain('5');
        expect(w.get('[id$=-limits]').classes()).toEqual(['sr-only']);
    });

    it('los campos del repetidor llevan su etiqueta de marcador', () => {
        const w = m(KoreRepeater, { modelValue: [{ a: '', b: null }], fields: [{ key: 'a', label: 'Nombre' }, { key: 'b', label: 'Rol', type: 'select', options: ['x'] }] });
        expect(w.get('input[type=text]').attributes('placeholder')).toBe('Nombre');
        expect(w.text()).toContain('—');
    });

    it('valoración y pares tienen su ajuste', () => {
        const kore: KoreOptions = { form: { rating: { stars: 3 }, keyValue: { addable: false } } };
        expect(m(KoreRating, {}, {}, kore).findAll('svg').length).toBeLessThan(m(KoreRating).findAll('svg').length);
        expect(m(KoreKeyValue, {}, {}, kore).find('[data-kore-add]').exists()).toBe(false);
        expect(m(KoreKeyValue, { addable: true }, {}, kore).find('[data-kore-add]').exists()).toBe(true);
    });
});

describe('select', () => {
    const options = ['Alpine', 'Árbol', 'Laravel', 'Livewire'];
    const con = (props: Record<string, unknown>) => {
        const w = m(KoreSelect, { options, modelValue: null, 'onUpdate:modelValue': (v: unknown) => w.setProps({ modelValue: v }), ...props } as never);
        return w;
    };

    it('cerrado, escribir una letra elige; abierto, solo lleva hasta ella', async () => {
        const w = con({});
        const boton = w.get('[role=combobox]');
        await boton.trigger('keydown', { key: 'l' });
        expect(valor(w)).toBe('Laravel');
        await boton.trigger('keydown', { key: 'l' });
        expect(valor(w)).toBe('Livewire');
        await boton.trigger('click');
        await nextTick();
        await boton.trigger('keydown', { key: 'l' });
        await nextTick();
        expect(valor(w)).toBe('Livewire');
        expect(q('[role=option].bg-kore-accent').textContent).toContain('Laravel');
    });

    it('con el teclado bloqueado, con varios o con Ctrl, una letra no cambia nada', async () => {
        for (const [props, tecla] of [[{ readonly: true }, {}], [{ multiple: true, modelValue: [] }, {}], [{}, { ctrlKey: true }]] as const) {
            const w = con(props);
            const antes = valor(w);
            await w.get('[role=combobox]').trigger('keydown', { key: 'l', ...tecla });
            expect(valor(w)).toEqual(antes);
        }
    });

    it('el aviso del máximo está siempre debajo de la lista: llegar a él no la mueve', async () => {
        const w = con({ multiple: true, max: 2, modelValue: ['Alpine'] });
        await w.get('[role=combobox]').trigger('click');
        await nextTick();
        const visibles = () => [...document.querySelectorAll('p')].filter((p) => p.textContent === 'Máximo 2').map((p) => p.className.includes('sr-only'));
        expect(visibles()).toEqual([false]);
        await w.setProps({ modelValue: ['Alpine', 'Laravel'] });
        expect(visibles()).toEqual([true, false]);
        const [dicho, visto] = [...document.querySelectorAll('p')].filter((p) => p.textContent === 'Máximo 2');
        const lista = q('[role=listbox]');
        expect([lista.compareDocumentPosition(dicho!), lista.compareDocumentPosition(visto!)]).toEqual([Node.DOCUMENT_POSITION_PRECEDING, Node.DOCUMENT_POSITION_FOLLOWING]);
    });
});

describe('contenedores y navegación', () => {
    it('una tarjeta con solo título deja aire debajo, y plegable se pulsa en toda la cabecera', () => {
        expect(m(KoreCard, { title: 'Factura', padding: true }).get('.items-start').classes()).toContain('pb-6');
        expect(m(KoreCard, { title: 'Factura', padding: true }, { default: () => 'x' }).get('.items-start').classes()).not.toContain('pb-6');
        const w = m(KoreCard, { title: 'Avanzado', collapsible: true }, { default: () => 'x' });
        expect(w.get('button').classes()).toContain('after:absolute');
        expect(w.get('.items-start').classes()).toContain('relative');
    });

    it('las acciones del aviso van separadas', () => {
        expect(m(KoreAlert, { title: 'a' }, { action: () => [h('button', 'a'), h('button', 'b')] }).get('button').element.parentElement!.className).toContain('gap-2');
    });

    it('icono y ficha tienen su tamaño aparte de ui.size', () => {
        expect(m(KoreIcon, { name: Star }, {}, { ui: { size: 'lg', icon: { size: 'sm' } } }).classes()).toContain('size-3.5');
        const items = [{ label: 'a', value: 'b' }];
        expect(m(KoreDescriptions, { items }, {}, { ui: { size: 'lg' } }).get('dd').classes()).toContain('text-sm');
        expect(m(KoreDescriptions, { items }, {}, { ui: { descriptions: { size: 'lg' } } }).get('dd').classes()).toContain('text-base');
    });

    it('con el dedo, el tooltip sale al mantenerlo y no pulsa lo de dentro', async () => {
        vi.useFakeTimers();
        const pulsado = vi.fn();
        const w = m(KoreTooltip, { text: 'Más' }, { default: () => h('button', { onClick: pulsado }, 'x') });
        const b = w.get('button');
        const dedo = (tipo: string, x = 0) => b.element.dispatchEvent(Object.assign(new MouseEvent(tipo, { bubbles: true, clientX: x }), { pointerType: 'touch' }));
        const seVe = () => Boolean(q('.kore-fade') && q('.kore-fade').style.display !== 'none');

        dedo('pointerdown'); dedo('pointerup');
        await b.trigger('click');
        await vi.advanceTimersByTimeAsync(600);
        expect([pulsado.mock.calls.length, seVe()]).toEqual([1, false]);

        dedo('pointerdown'); dedo('pointermove', 40);
        await vi.advanceTimersByTimeAsync(600);
        expect(seVe()).toBe(false);

        dedo('pointerdown');
        await vi.advanceTimersByTimeAsync(600);
        expect(seVe()).toBe(true);
        dedo('pointerup');
        await b.trigger('click');
        expect(pulsado).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1600);
        expect(seVe()).toBe(false);
        w.unmount();
    });

    it('kbd plano pinta la combinación en una sola tecla', () => {
        const w = m(KoreKbd, { keys: 'mod+k', variant: 'flat' });
        expect(w.findAll('kbd')).toHaveLength(1);
        expect(w.classes()).not.toContain('bg-kore-muted');
    });

    it('la búsqueda se vacía con su botón, y su marcador sale de la configuración', async () => {
        const { wrapper, kore } = montar(KoreSpotlight, { props: { items: [{ name: 'Pedidos' }] }, kore: { spotlight: { placeholder: 'Busca aquí' } } });
        await nextTick();
        kore.spotlight.open();
        await nextTick(); await nextTick();
        const input = q('[role=dialog] input') as HTMLInputElement;
        expect(input.placeholder).toBe('Busca aquí');
        input.value = 'ped';
        input.dispatchEvent(new Event('input'));
        await nextTick();
        q('[role=dialog] button[aria-label="Limpiar"]').click();
        await nextTick();
        expect([input.value, document.activeElement === input]).toEqual(['', true]);
        wrapper.unmount();
    });

    it('el lado de la barra sale de la configuración', () => {
        expect(m(KoreSidebar, {}, {}, { shell: { sidebar: { placement: 'right' } } }).html()).toContain('data-placement="right"');
    });

    it('el interruptor de tema pinta su sol y su luna, y el menú marca el elegido', async () => {
        expect(m(KoreThemeSwitch, { variant: 'toggle' }).html()).toContain('text-kore-warning');
        const w = m(KoreThemeSwitch, { variant: 'dropdown', size: 'sm' });
        await w.get('button').trigger('click');
        await nextTick();
        const elegida = q('[role=menuitemradio][aria-checked=true]');
        expect([elegida.className.includes('bg-kore-accent font-medium'), elegida.innerHTML.includes('text-xs')]).toEqual([true, true]);
    });

    it('sin coincidencias, el traspaso dice que no hay resultados', async () => {
        const w = m(KoreTransfer, { items: ['a'], modelValue: [] } as never);
        expect(w.text()).toContain('Sin elementos');
        await w.get('input[type=search]').setValue('zzz');
        expect(w.text()).toContain('Sin resultados');
    });
});

describe('tablas', () => {
    const rows = [{ id: 1, name: 'Ana', ok: true, mail: 'ana@x.es' }, { id: 2, name: 'Beto', ok: false, mail: 'b@x.es' }];
    const columns = [{ key: 'name', label: 'Nombre' }, { key: 'ok', label: 'Activo', type: 'boolean' }, { key: 'mail', label: 'Correo', copyable: true }];

    it('la fila elegida lleva su fondo en una clase entera', () => {
        const fila = m(KoreDataTable, { columns, rows, selectable: true, selected: [1] } as never).get('tbody tr').classes();
        expect(fila).toContain('[--kore-row:color-mix(in_oklab,var(--kore-primary)_8%,var(--kore-surface))]');
        expect(fila).toContain('hover:[--kore-row:color-mix(in_oklab,var(--kore-primary)_12%,var(--kore-surface))]');
    });

    it('sí/no va centrado, y el botón de copiar en la línea de su texto', () => {
        const w = m(KoreDataTable, { columns, rows } as never);
        const celdas = w.get('tbody tr').findAll('td');
        expect(celdas[1]!.classes()).toContain('text-center');
        expect(celdas[2]!.get('button').element.closest('.items-center.gap-1')!.textContent).toContain('ana@x.es');
    });

    it('exportHidden manda también las columnas ocultas', async () => {
        for (const [exportHidden, claves] of [[false, ['name', 'ok']], [true, ['name', 'ok', 'mail']]] as const) {
            const exporter = vi.fn();
            const w = m(KoreDataTable, { columns, rows, hidden: ['mail'], exporter, exportHidden } as never);
            await w.findAll('button').find((b) => b.text().startsWith('Exportar'))!.trigger('click');
            expect(exporter.mock.calls[0]![1].columns).toEqual(claves);
        }
    });

    it('los filtros: lupa en el texto, sin botones en el número y raya en el rango', () => {
        const filters = [{ key: 'q', type: 'text', label: 'Texto' }, { key: 'n', type: 'number', label: 'Edad' }, { key: 'r', type: 'number-range', label: 'Rango' }];
        const w = m(KoreDataTable, { columns, rows, filters, filterLayout: 'inline', searchable: false } as never);
        const html = w.html();
        expect([html.includes('lucide-search'), html.includes('lucide-plus'), html.includes('—')]).toEqual([true, false, true]);
        expect(w.findAll('[role=group] [placeholder]').map((i) => i.attributes('placeholder'))).toEqual(['Desde', 'Hasta']);
    });
});

describe('celdas que se pulsan', () => {
    it('sí o no lleva un círculo solo si se puede cambiar', () => {
        const tabla = (editable: boolean) => m(KoreDataTable, { columns: [{ key: 'a', type: 'boolean', editable }], rows: [{ id: 1, a: true }, { id: 2, a: false }] } as never).html();
        expect([tabla(true).includes('lucide-circle-check'), tabla(true).includes('lucide-circle-x')]).toEqual([true, true]);
        expect(tabla(false)).not.toContain('lucide-circle');
    });
});

describe('gráficos', () => {
    it('los miles llevan su punto también por debajo de diez mil', () => {
        expect(createChartFormat('number', 'es', 'EUR').value(7000)).toBe('7.000');
        expect(createChartFormat('currency', 'es', 'EUR').value(7000).replace(/\s/g, ' ')).toBe('7.000 €');
    });

    it('un gráfico vacío con `max-gap` no se queja en la consola', () => {
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
        m(KoreChart, { data: [], x: 't' } as never, { default: () => h(KoreChartLine, { y: 'v', maxGap: '5m' }) });
        expect(aviso).not.toHaveBeenCalled();
        aviso.mockRestore();
    });

    it('la caída del embudo lleva el signo menos', () => {
        const w = m(KoreChart, { data: [{ n: 'a', v: 10 }, { n: 'b', v: 4 }], x: 'n' } as never, { default: () => h(KoreChartFunnel, { y: 'v' }) });
        expect(w.get('.kore-chart-funnel-drop').text()).toMatch(/^−60/);
    });
});

describe('ventanas y avisos', () => {
    const enfocable = () => vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement; });
    const espera = (ms = 60) => new Promise((r) => setTimeout(r, ms));
    const abiertos: { unmount(): void }[] = [];
    afterEach(() => { abiertos.splice(0).forEach((w) => w.unmount()); vi.restoreAllMocks(); });
    const abrir = (c: any, props: Record<string, unknown> = {}, slots: Record<string, any> = {}, kore: KoreOptions = {}) => {
        const r = montar(c, { props, slots, kore });
        abiertos.push(r.wrapper);
        return r;
    };

    it.each([[2000, 'dialog'], [100, 'fin']])('con el primer control a %i px, el foco va a %s', async (top, destino) => {
        window.scrollTo = vi.fn() as never;
        enfocable();
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) { return { top: this.id === 'fin' ? top : 0 } as DOMRect; });
        abrir(KoreModal, { open: true, title: 'Largo' }, { default: () => h('button', { id: 'fin' }, 'Cerrar') });
        await espera();
        const activo = document.activeElement!;
        expect(activo.id === 'fin' ? 'fin' : activo.getAttribute('role')).toBe(destino);
    });

    it('el segundo clic de un doble clic no cierra la ventana', async () => {
        window.scrollTo = vi.fn() as never;
        const { wrapper } = abrir(KoreModal, { open: true });
        await espera();
        const velo = q('[role=dialog]').parentElement!.parentElement!;
        const clic = (detail: number) => {
            for (const tipo of ['pointerdown', 'click']) velo.dispatchEvent(new MouseEvent(tipo, { bubbles: true, composed: true, detail }));
            return nextTick();
        };
        await clic(2);
        expect(wrapper.emitted('close')).toBeUndefined();
        await clic(1);
        expect(wrapper.emitted('close')).toEqual([['backdrop']]);
    });

    it('`flush` quita el relleno, `fullscreen` ignora `size` y el tamaño sale de la configuración', async () => {
        window.scrollTo = vi.fn() as never;
        const { wrapper } = abrir(KoreModal, { open: true, flush: true, type: 'fullscreen', size: 'sm' }, { default: () => 'x', footer: () => 'y' });
        await espera();
        expect(q('[role=dialog]').innerHTML).not.toMatch(/\bpx-6\b/);
        expect(q('[role=dialog]').className).toContain('max-w-full');
        wrapper.unmount();
        abrir(KoreModal, { open: true }, {}, { overlay: { size: 'sm' } });
        await espera();
        expect(q('[role=dialog]').className).toContain('sm:max-w-sm');
    });

    it('F8 lleva el foco al aviso y lo devuelve; al cerrarlo, también', async () => {
        enfocable();
        const { kore } = abrir(KoreToaster);
        const campo = document.body.appendChild(document.createElement('input'));
        await espera(130);
        const onClose = vi.fn();
        kore.toast.success('a', { timeout: 0, onClose });
        await espera();
        campo.focus();
        const f8 = () => campo.ownerDocument.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'F8', bubbles: true, cancelable: true }));
        f8();
        expect(document.activeElement).toBe(q('[data-toast-close]'));
        f8();
        expect(document.activeElement).toBe(campo);
        f8();
        q('[data-toast-close]').click();
        await nextTick();
        expect(document.activeElement).toBe(campo);
        expect(onClose).toHaveBeenCalledWith('button');
    });

    it('`onClose` dice por qué: tiempo, botón de acción o código', async () => {
        vi.useFakeTimers();
        const { kore } = abrir(KoreToaster);
        await vi.advanceTimersByTimeAsync(150);
        const onClose = vi.fn();
        kore.toast.success('a', { timeout: 1, onClose });
        await vi.advanceTimersByTimeAsync(1500);
        kore.toast.success('b', { onClose, action: { label: 'Ya', onClick: () => {} } });
        await vi.advanceTimersByTimeAsync(50);
        q('[data-toast-body] button').click();
        kore.toast.dismiss(kore.toast.success('c', { onClose }));
        expect(onClose.mock.calls.flat()).toEqual(['timeout', 'action', 'api']);
    });
});

describe('segundo repaso: interfaz', () => {
    it('un enlace de las migas enseña el foco', () => {
        const w = m(KoreBreadcrumbs, { items: [{ label: 'Inicio', href: '/' }, { label: 'Aquí' }] });
        expect(w.get('a').classes()).toContain('kore-focus');
        expect(w.get('a').classes()).not.toContain('outline-none');
    });

    it('al cerrar la última pestaña sale `empty` y el foco pasa a `actions`', async () => {
        vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement; });
        const w = montar(KoreTab, { slots: { default: () => h(KoreTabItem, { id: 'a', label: 'A', closeable: true }, () => 'x'), actions: () => h('button', { id: 'nueva' }, '+'), empty: () => 'Nada abierto' } as never }).wrapper;
        expect(w.text()).not.toContain('Nada abierto');
        w.get<HTMLElement>('[role=tab]').element.focus();
        await w.get('[role=tab]').trigger('keydown', { key: 'Delete' });
        await nextTick(); await nextTick();
        expect(w.text()).toContain('Nada abierto');
        expect(document.activeElement?.id).toBe('nueva');
        w.unmount();
        vi.restoreAllMocks();
    });

    it('cerrar un aviso con el teclado devuelve el foco a donde estaba', async () => {
        const antes = document.body.appendChild(document.createElement('button'));
        const w = montar(KoreAlert, { props: { title: 'a', closeable: true } }).wrapper;
        antes.focus();
        w.get<HTMLElement>('button').element.focus();
        await w.get('button').trigger('click');
        expect(document.activeElement).toBe(antes);
        w.unmount();
    });

    it('un dato booleano se escribe con palabras, y uno que falta sigue vacío', () => {
        const w = m(KoreDescriptions, { emptyText: '—', items: [{ label: 'a', value: true }, { label: 'b', value: false }, { label: 'c' }] });
        expect(w.findAll('dd').map((d) => d.text())).toEqual(['Sí', 'No', '—']);
    });
});
