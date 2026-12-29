/** Lo que no necesita un navegador de verdad: jsdom no edita texto. Escribir se prueba en `demo-vue-rust`. */
import { Form } from '@inertiajs/vue3';
import { mount } from '@vue/test-utils';
import { renderToString } from '@vue/server-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { createKoreUi, KoreEditor, KoreProse, KoreUploadError } from '../src';
import { hidratar } from './helpers';

afterEach(() => (document.body.innerHTML = ''));
const fin = async () => { for (let i = 0; i < 5; i++) await nextTick(); };

function montar(inicial: unknown, props: Record<string, unknown> = {}, opciones: Record<string, unknown> = {}) {
    const valor = ref<any>(inicial);
    const emitidos: unknown[] = [];
    const w = mount(
        defineComponent(() => () => h(KoreEditor as any, { label: 'Cuerpo', modelValue: valor.value, 'onUpdate:modelValue': (v: unknown) => (emitidos.push(v), (valor.value = v)), ...props })),
        { attachTo: document.body, global: { plugins: [createKoreUi(opciones)] } },
    );
    const area = () => w.get<HTMLElement>('[role="textbox"]');
    /** Lo que deja el navegador al escribir. */
    const escribir = async (html: string) => {
        area().element.innerHTML = html;
        await area().trigger('input');
        await fin();
    };
    return { w, valor, emitidos, area, escribir, boton: (t: string) => w.find<HTMLButtonElement>(`[data-tool="${t}"]`) };
}

describe('v-model', () => {
    it('montar no emite, aunque el valor venga escrito de otra forma', async () => {
        const { emitidos, area } = montar('<p style="x">Hola <b>tú</b></p>');
        await fin();
        expect(area().element.innerHTML).toBe('<p>Hola <strong>tú</strong></p>');
        expect(emitidos).toEqual([]);
    });

    it('guarda HTML limpio, y vacío es una cadena vacía, o null si empezó en null', async () => {
        const a = montar('');
        await a.escribir('<p>a <b>b</b></p>');
        expect(a.valor.value).toBe('<p>a <strong>b</strong></p>');
        await a.escribir('<p><br></p>');
        expect(a.valor.value).toBe('');
        const b = montar(null);
        await b.escribir('<p>x</p>');
        await b.escribir('<p><br></p>');
        expect(b.valor.value).toBeNull();
    });

    it('en markdown guarda markdown, sin subrayado ni alineación', async () => {
        const { valor, escribir, boton, area } = montar('## T', { format: 'markdown' });
        expect(area().element.innerHTML).toBe('<h2>T</h2>');
        expect(boton('underline').exists()).toBe(false);
        expect(boton('center').exists()).toBe(false);
        await escribir('<h2>T</h2><p>a <b>b</b> <u>c</u></p>');
        expect(valor.value).toBe('## T\n\na **b** c');
    });

    it('un valor de fuera se pinta saneado y borra el historial', async () => {
        const { valor, area, escribir, boton } = montar('<p>a</p>');
        await escribir('<p>ab</p>');
        expect(boton('undo').element.disabled).toBe(false);
        valor.value = '<p onclick="x">otro</p><script>1</script>';
        await fin();
        expect(area().element.innerHTML).toBe('<p>otro</p>');
        expect(boton('undo').element.disabled).toBe(true);
    });

    it('con espera, salir del campo no pierde lo escrito', async () => {
        const { valor, area, escribir } = montar('', { debounce: 10_000 });
        await escribir('<p>a</p>');
        expect(valor.value).toBe('');
        await area().trigger('blur');
        expect(valor.value).toBe('<p>a</p>');
    });

    it('formats limita también lo que llega y los botones', async () => {
        const { valor, escribir, boton } = montar('', { formats: ['bold'] });
        expect(boton('h2').exists()).toBe(false);
        expect(boton('bold').exists()).toBe(true);
        await escribir('<h2>a <b>b</b> <i>c</i></h2>');
        expect(valor.value).toBe('<p>a <strong>b</strong> c</p>');
    });

    it('una lista de formats nueva en cada pintado, con lo mismo, no borra el historial', async () => {
        const valor = ref('');
        const w = mount(
            defineComponent(() => () => h(KoreEditor as any, { label: 'C', formats: ['bold'], toolbar: ['undo'], modelValue: valor.value, 'onUpdate:modelValue': (v: string) => (valor.value = v) })),
            { attachTo: document.body, global: { plugins: [createKoreUi()] } },
        );
        const area = w.get<HTMLElement>('[role="textbox"]');
        area.element.innerHTML = '<p>a</p>';
        await area.trigger('input');
        await fin();
        expect(valor.value).toBe('<p>a</p>');
        expect(w.get<HTMLButtonElement>('[data-tool="undo"]').element.disabled).toBe(false);
    });
});

describe('barra', () => {
    it('una sola parada del tabulador, flechas, y sin separadores sueltos', async () => {
        const { w } = montar('', { toolbar: ['|', 'bold', '|', '|', 'image', '|', 'italic', '|'] });
        await fin();
        const barra = w.get('[role="toolbar"]');
        expect(barra.findAll('[data-tool]').map((b) => b.attributes('data-tool'))).toEqual(['bold', 'italic']);
        expect(barra.findAll('span[aria-hidden="true"]')).toHaveLength(1);
        const [a, b] = barra.findAll<HTMLButtonElement>('button');
        expect([a!.element.tabIndex, b!.element.tabIndex]).toEqual([0, -1]);
        a!.element.focus();
        await a!.trigger('keydown', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(b!.element);
        expect(b!.element.tabIndex).toBe(0);
    });

    it('la configuración da la barra de fábrica', () => {
        const { w } = montar('', {}, { form: { editor: { toolbar: ['h2'] } } });
        expect(w.findAll('[data-tool]').map((b) => b.attributes('data-tool'))).toEqual(['h2']);
    });

    it('solo lectura y deshabilitado no tienen barra ni se escriben', () => {
        for (const props of [{ readonly: true }, { disabled: true }]) {
            const { w, area } = montar('<p>a</p>', props);
            expect(w.find('[role="toolbar"]').exists()).toBe(false);
            expect(area().attributes('contenteditable')).toBe('false');
        }
    });
});

describe('accesibilidad', () => {
    it('etiqueta, ayuda, error y obligatorio llegan al área', () => {
        const { w, area } = montar('', { hint: 'Ayuda', error: 'Falta', required: true, placeholder: 'Escribe' });
        const nombre = document.getElementById(area().attributes('aria-labelledby')!);
        expect(nombre?.textContent).toContain('Cuerpo');
        expect(area().attributes()).toMatchObject({ 'aria-multiline': 'true', 'aria-invalid': 'true', 'aria-required': 'true', 'aria-placeholder': 'Escribe' });
        const ids = area().attributes('aria-describedby')!.split(' ');
        expect(ids.map((id) => document.getElementById(id)?.textContent).join(' ')).toContain('Falta');
        expect(w.find('[data-kore-placeholder]').exists()).toBe(true);
    });
});

describe('imágenes', () => {
    const png = (n = 'a.png', bytes = 3) => new File([new Uint8Array(bytes)], n, { type: 'image/png' });
    const elegir = async (w: ReturnType<typeof montar>['w'], ...files: File[]) => {
        const input = w.get<HTMLInputElement>('input[type="file"]');
        Object.defineProperty(input.element, 'files', { value: files, configurable: true });
        Object.defineProperty(input.element, 'value', { value: '', writable: true, configurable: true });
        await input.trigger('change');
        await fin();
    };

    it('el botón existe solo con upload, y lo subido acaba en el texto', async () => {
        expect(montar('').boton('image').exists()).toBe(false);
        const upload = vi.fn(async () => ({ url: '/i.png', alt: 'Una "foto"' }));
        const { w, valor, boton } = montar('<p>a</p>', { upload });
        expect(boton('image').exists()).toBe(true);
        await elegir(w, png());
        expect(upload).toHaveBeenCalledOnce();
        expect(valor.value).toContain('src="/i.png"');
        expect(valor.value).toContain('alt="Una &quot;foto&quot;"');
    });

    it('tipo, tamaño y fallo del servidor avisan y no tocan el texto', async () => {
        const failed = vi.fn();
        const upload = vi.fn(async () => Promise.reject(new KoreUploadError('Disco lleno', 507)));
        const { w, valor } = montar('<p>a</p>', { upload, maxSize: 0.001, onFailed: failed });
        await elegir(w, new File(['x'], 'a.txt', { type: 'text/plain' }));
        expect(w.get('[role="alert"]').text()).not.toBe('');
        await elegir(w, png('grande.png', 5000));
        expect(w.get('[role="alert"]').text()).toContain('supera');
        expect(upload).not.toHaveBeenCalled();
        await elegir(w, png());
        expect(w.get('[role="alert"]').text()).toBe('Disco lleno');
        expect(failed).toHaveBeenCalledTimes(3);
        expect(valor.value).toBe('<p>a</p>');
    });

    it('las que llegan mientras sube otra esperan su turno y quedan en orden', async () => {
        const listas: ((url: string) => void)[] = [];
        const upload = vi.fn(() => new Promise<string>((r) => listas.push(r)));
        const { w, valor } = montar('<p>a</p>', { upload });
        await elegir(w, png('uno.png'));
        await elegir(w, png('dos.png'));
        expect(upload).toHaveBeenCalledTimes(1);
        listas[0]!('/1.png');
        await fin();
        expect(upload).toHaveBeenCalledTimes(2);
        listas[1]!('/2.png');
        await fin();
        expect(valor.value).toMatch(/^<p>a<img src="\/1\.png" alt="uno"[^>]*><img src="\/2\.png" alt="dos"[^>]*><\/p>$/);
    });

    it('si el campo se bloquea a mitad, avisa de cada imagen que no va a ponerse', async () => {
        const failed = vi.fn();
        const solo = ref(false);
        const w = mount(defineComponent(() => () => h(KoreEditor as any, { label: 'C', readonly: solo.value, upload: () => new Promise(() => {}), onFailed: failed })), {
            attachTo: document.body, global: { plugins: [createKoreUi()] },
        });
        await elegir(w as never, png('uno.png'), png('dos.png'));
        solo.value = true;
        await fin();
        expect(failed.mock.calls.map(([f]) => f.name)).toEqual(['uno.png', 'dos.png']);
    });

    it('cancelar o desmontar corta la subida', async () => {
        let señal!: AbortSignal;
        const upload = vi.fn((_: File, c: { signal: AbortSignal }) => ((señal = c.signal), new Promise<string>(() => {})));
        const { w } = montar('', { upload });
        await elegir(w, png());
        expect(w.get('[role="status"]').isVisible()).toBe(true);
        w.unmount();
        expect(señal.aborted).toBe(true);
    });
});

describe('formularios y servidor', () => {
    it('dentro de <Form> de Inertia: isDirty y reinicio', async () => {
        let form: any;
        const w = mount(
            defineComponent(() => () => h(Form as any, { action: '/x', method: 'post' }, { default: (f: any) => ((form = f), h(KoreEditor as any, { name: 'cuerpo', label: 'Cuerpo', modelValue: undefined })) })),
            { attachTo: document.body, global: { plugins: [createKoreUi()] } },
        );
        await fin();
        const area = w.get<HTMLElement>('[role="textbox"]');
        area.element.innerHTML = '<p>a</p>';
        await area.trigger('input');
        await fin();
        expect(w.get<HTMLInputElement>('input[name="cuerpo"]').element.value).toBe('<p>a</p>');
        expect(form.isDirty).toBe(true);
        form.reset();
        await fin();
        expect(area.element.textContent).toBe('');
        expect(form.isDirty).toBe(false);
    });

    it('se pinta en el servidor saneado y se hidrata sin avisos', async () => {
        const { html } = await hidratar(() => h('div', [
            h(KoreEditor as any, { name: 'c', label: 'C', modelValue: '<p onclick="x">Hola <b>tú</b></p>' }),
            h(KoreProse as any, { markdown: '**a**' }),
        ]));
        expect(html).toContain('<p>Hola <strong>tú</strong></p>');
        expect(html).toContain('<p><strong>a</strong></p>');
        expect(html).not.toMatch(/<p onclick/);
    });
});

describe('KoreProse', () => {
    const pintar = (props: Record<string, unknown>) => renderToString(createSSRApp(() => h(KoreProse as any, props)).use(createKoreUi()));
    it('sanea el HTML y pinta markdown, con el elemento que se pida', async () => {
        expect(await pintar({ html: '<p>a<img src=x onerror=alert(1)></p><script>1</script>' })).not.toMatch(/onerror|script/);
        expect(await pintar({ markdown: '## T', as: 'article' })).toMatch(/^<article[^>]*kore-prose[^>]*><h2>T<\/h2><\/article>$/);
        expect(await pintar({ html: null })).toMatch(/><\/div>$/);
    });
});
