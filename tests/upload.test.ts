import { Form } from '@inertiajs/vue3';
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { createKoreUi, createUploader, KoreUpload, KoreUploadError, type KoreUploadContext } from '../src';
import { acceptText, formatBytes, formatRemaining, matchesAccept } from '../src/utils/upload';
import { hidratar } from './helpers';

/** jsdom no tiene DataTransfer, y su `files` no admite otra cosa que un FileList. */
class Transferencia {
    lista: File[] = [];
    items = { add: (file: File) => this.lista.push(file) };
    get files() {
        return this.lista;
    }
}

beforeEach(() => {
    vi.stubGlobal('DataTransfer', Transferencia);
    const archivos = new WeakMap<object, File[]>();
    vi.spyOn(HTMLInputElement.prototype, 'files', 'get').mockImplementation(function (this: object) {
        return (archivos.get(this) ?? []) as never;
    });
    vi.spyOn(HTMLInputElement.prototype, 'files', 'set').mockImplementation(function (this: object, lista) {
        archivos.set(this, [...(lista as never as File[])]);
    });
    URL.createObjectURL = vi.fn(() => 'blob:foto');
    URL.revokeObjectURL = vi.fn();
});
enableAutoUnmount(afterEach);
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const archivo = (nombre: string, bytes = 10, type = 'text/plain') => new File(['x'.repeat(bytes)], nombre, { type, lastModified: 1 });
const espera = () => new Promise((resolve) => setTimeout(resolve, 10));
let wrapper: VueWrapper;

function crear(inicial: any, props: Record<string, unknown> = {}, enForm: 'form' | 'inertia' = 'form') {
    const modelo = ref<any>(inicial);
    const subiendo: boolean[] = [];
    const sucesos: unknown[][] = [];
    const slot: { form?: any } = {};
    const campo = () =>
        h(KoreUpload as any, {
            label: 'Archivos',
            modelValue: modelo.value,
            'onUpdate:modelValue': (v: unknown) => (modelo.value = v),
            'onUpdate:uploading': (v: boolean) => subiendo.push(v),
            onRejected: (f: File, motivo: string) => sucesos.push(['rejected', f.name, motivo]),
            onUploaded: (v: unknown, f: File) => sucesos.push(['uploaded', v, f.name]),
            onFailed: (f: File) => sucesos.push(['failed', f.name]),
            ...props,
        });
    const raiz = enForm === 'form' ? () => h('form', [campo()]) : () => h(Form as any, { action: '/x', method: 'post' }, { default: (s: any) => ((slot.form = s), [campo()]) });
    wrapper = mount(defineComponent({ render: raiz }), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
    return { modelo, subiendo, sucesos, slot };
}

const input = () => wrapper.get<HTMLInputElement>('input[type=file]');
const filas = () => wrapper.findAll('li[data-status]').map((li) => `${li.get('p').text()}:${li.attributes('data-status')}`);
const avisos = () => wrapper.findAll('[role=alert] li').map((li) => li.text());
const boton = (nombre: string) => wrapper.findAll('button').find((b) => b.attributes('aria-label') === nombre || b.text() === nombre)!;
async function elegir(...files: File[]) {
    input().element.files = files as never;
    await input().trigger('change');
    await espera();
}
async function soltar(items: { file: File; carpeta?: boolean }[]) {
    const evento = new Event('drop', { bubbles: true, cancelable: true });
    Object.assign(evento, {
        dataTransfer: {
            types: ['Files'],
            files: items.map((i) => i.file),
            items: items.map(({ file, carpeta }) => ({ kind: 'file', getAsFile: () => file, webkitGetAsEntry: () => ({ isDirectory: Boolean(carpeta) }) })),
        },
    });
    wrapper.get('[data-kore-dropzone]').element.dispatchEvent(evento);
    await espera();
    return evento.defaultPrevented;
}

describe('utilidades', () => {
    it.each([
        [{ name: 'a.PDF', type: '' }, 'image/*,.pdf', true],
        [{ name: 'a.png', type: 'image/png' }, 'image/*', true],
        [{ name: 'a.heic', type: '' }, 'image/*', true],
        [{ name: 'a.pdf', type: 'application/pdf' }, 'application/pdf', true],
        [{ name: 'a.exe', type: '' }, 'image/*, .pdf', false],
        [{ name: 'a.exe', type: '' }, undefined, true],
    ])('%o con %s: %s', (file, accept, vale) => expect(matchesAccept(file, accept)).toBe(vale));

    it('textos', () => {
        expect(acceptText('image/*, .pdf')).toBe('image, PDF');
        expect([0, 512, 1536, 1048575, 5 * 1024 ** 2].map(formatBytes)).toEqual(['0 B', '512 B', '1.5 KB', '1.0 MB', '5.0 MB']);
        expect([5, 60, 90.2].map(formatRemaining)).toEqual(['5s', '1m', '1m 31s']);
    });
});

describe('archivos que viajan con el formulario', () => {
    it('uno: el v-model es el File y el siguiente lo sustituye', async () => {
        const { modelo } = crear(null, { name: 'foto' });
        const [a, b] = [archivo('a.txt'), archivo('b.txt')];
        await elegir(a);
        expect(modelo.value).toBe(a);
        await elegir(b);
        expect([modelo.value === b, filas()]).toEqual([true, ['b.txt:ready']]);
        await boton('Quitar archivo: b.txt').trigger('click');
        await espera();
        expect([modelo.value, filas(), input().element.files]).toEqual([null, [], []]);
        expect(document.activeElement).toBe(input().element);
    });

    it('varios: se suman, sin repetidos, y el input lleva la lista entera', async () => {
        const { modelo } = crear([], { name: 'fotos', multiple: true });
        await elegir(archivo('a.txt'));
        await elegir(archivo('a.txt'), archivo('b.txt'));
        expect(modelo.value.map((f: File) => f.name)).toEqual(['a.txt', 'b.txt']);
        expect([...input().element.files!].map((f) => f.name)).toEqual(['a.txt', 'b.txt']);
        expect(input().attributes('name')).toBe('fotos[]');
    });

    it('límites, con un aviso por motivo', async () => {
        const { modelo, sucesos } = crear([], {
            multiple: true, accept: '.txt', maxSize: 0.001, maxFiles: 2, validate: (f: File) => (f.name === 'malo.txt' ? 'Ese no' : true),
        });
        expect(wrapper.get('p[id$=-limits]').text()).toBe('Máximo 0.001 MB por archivo. TXT. Hasta 2 archivos.');
        expect(input().attributes('aria-describedby')).toContain('-limits');
        await elegir(archivo('a.exe'), archivo('grande.txt', 2000), archivo('malo.txt'), ...['1', '2', '3', '4'].map((n) => archivo(`${n}.txt`)));
        expect(modelo.value).toHaveLength(2);
        expect(sucesos).toHaveLength(5);
        expect(avisos()).toHaveLength(4);
        expect(avisos()).toContain('Ese no');
    });

    it('soltar archivos; las carpetas no entran', async () => {
        const { modelo } = crear([], { multiple: true });
        expect(await soltar([{ file: archivo('a.txt') }, { file: archivo('carpeta'), carpeta: true }])).toBe(true);
        expect(modelo.value.map((f: File) => f.name)).toEqual(['a.txt']);
    });

    it('deshabilitado no admite nada', async () => {
        const { modelo } = crear(null, { disabled: true });
        await soltar([{ file: archivo('a.txt') }]);
        expect(modelo.value).toBeNull();
    });

    it('vaciar el v-model tras enviar quita la lista', async () => {
        const { modelo } = crear([], { multiple: true });
        await elegir(archivo('a.png', 10, 'image/png'));
        expect(wrapper.get('img').attributes('src')).toBe('blob:foto');
        modelo.value = [];
        await espera();
        expect(filas()).toEqual([]);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto');
    });

    it('avance del formulario', async () => {
        crear(null, { progress: 40 });
        await elegir(archivo('a.txt'));
        expect(wrapper.get('[role=progressbar]').attributes('aria-valuenow')).toBe('40');
    });
});

describe('reinicio', () => {
    it('del navegador, salvo si se cancela', async () => {
        const { modelo } = crear(null, { name: 'foto' });
        await elegir(archivo('a.txt'));
        const cancelar = (e: Event) => e.preventDefault();
        wrapper.element.addEventListener('reset', cancelar);
        (wrapper.element as HTMLFormElement).reset();
        await espera();
        expect(filas()).toEqual(['a.txt:ready']);
        wrapper.element.removeEventListener('reset', cancelar);
        (wrapper.element as HTMLFormElement).reset();
        await espera();
        expect([modelo.value, filas()]).toEqual([null, []]);
    });

    it('de <Form> de Inertia, entero o solo ese campo, con archivo o ya subido', async () => {
        for (const upload of [undefined, async (f: File) => `ruta/${f.name}`]) {
            for (const campo of [undefined, 'foto']) {
                const { modelo, slot } = crear(null, { name: 'foto', upload }, 'inertia');
                await espera();
                await elegir(archivo('a.txt'));
                expect(filas()).toHaveLength(1);
                if (upload) expect([modelo.value, slot.form.isDirty]).toEqual(['ruta/a.txt', true]);
                slot.form.reset(...(campo ? [campo] : []));
                await espera();
                expect([modelo.value, filas()]).toEqual([null, []]);
                wrapper.unmount();
            }
        }
    });
});

describe('subida propia', () => {
    /** Subidas que se resuelven a mano. */
    function manual() {
        const curso: { file: File; contexto: KoreUploadContext; ok: (v: string) => void; mal: (e: unknown) => void }[] = [];
        const upload = (file: File, contexto: KoreUploadContext) => new Promise<string>((ok, mal) => curso.push({ file, contexto, ok, mal }));
        return { curso, upload };
    }

    it('el v-model es lo que devuelve el servidor, en un máximo de subidas a la vez', async () => {
        const { curso, upload } = manual();
        const { modelo, subiendo, sucesos } = crear([], { name: 'docs', multiple: true, upload, parallel: 2 });
        await elegir(archivo('1'), archivo('2'), archivo('3'));
        expect([curso.length, filas()]).toEqual([2, ['1:uploading', '2:uploading', '3:queued']]);
        curso[0]!.contexto.onProgress(50);
        await nextTick();
        expect(wrapper.get('[role=progressbar]').attributes('aria-valuenow')).toBe('50');
        curso[1]!.ok('id-2');
        await espera();
        expect([curso.length, modelo.value]).toEqual([3, ['id-2']]);
        curso[0]!.ok('id-1');
        curso[2]!.ok('id-3');
        await espera();
        expect(modelo.value).toEqual(['id-2', 'id-1', 'id-3']);
        expect([subiendo, sucesos.length]).toEqual([[true, false], 3]);
        expect(new FormData(wrapper.element as HTMLFormElement).getAll('docs[]')).toEqual(['id-2', 'id-1', 'id-3']);
        expect(input().attributes('name')).toBeUndefined();
        await boton('Quitar archivo: 1').trigger('click');
        expect(modelo.value).toEqual(['id-2', 'id-3']);
    });

    it('un fallo se explica y se puede repetir', async () => {
        const { curso, upload } = manual();
        const { modelo, sucesos } = crear(null, { upload });
        await elegir(archivo('a'));
        curso[0]!.mal(new KoreUploadError('Demasiado grande', 422));
        await espera();
        expect([filas(), sucesos, modelo.value]).toEqual([['a:error'], [['failed', 'a']], null]);
        expect(wrapper.get('li').text()).toContain('Demasiado grande');
        await boton('Reintentar la subida: a').trigger('click');
        curso[1]!.mal(new TypeError('interno'));
        await espera();
        expect(wrapper.get('li').text()).toContain('No se pudo subir');
        expect(wrapper.get('li').text()).not.toContain('interno');
    });

    it('reintenta solo ante un fallo de red o del servidor', async () => {
        const { curso, upload } = manual();
        crear([], { multiple: true, upload, retryable: true, maxRetries: 2, retryDelay: 5 });
        await elegir(archivo('red'), archivo('rechazado'));
        curso[0]!.mal(new KoreUploadError('', 503));
        curso[1]!.mal(new KoreUploadError('No', 422));
        await espera();
        await espera();
        expect([curso.map((c) => c.file.name), filas()]).toEqual([['red', 'rechazado', 'red'], ['red:uploading', 'rechazado:error']]);
    });

    it('quitarlo o desmontar cancela la subida', async () => {
        const { curso, upload } = manual();
        const { modelo } = crear([], { multiple: true, upload });
        await elegir(archivo('1'), archivo('2'));
        await boton('Quitar archivo: 1').trigger('click');
        curso[0]!.ok('tarde');
        await espera();
        expect([curso[0]!.contexto.signal.aborted, modelo.value]).toEqual([true, []]);
        wrapper.unmount();
        expect(curso[1]!.contexto.signal.aborted).toBe(true);
    });

    it('autoUpload apagado espera al botón', async () => {
        const { curso, upload } = manual();
        crear([], { multiple: true, upload, autoUpload: false });
        await elegir(archivo('1'), archivo('2'));
        expect([curso.length, filas()]).toEqual([0, ['1:pending', '2:pending']]);
        await boton('Subir 2 archivos').trigger('click');
        expect(curso).toHaveLength(2);
    });
});

describe('el v-model y las subidas no se separan', () => {
    /** Cada subida termina cuando el test lo dice. */
    function manual() {
        const subidas: { file: File; signal: AbortSignal; ok: (v: unknown) => void; mal: () => void }[] = [];
        const upload = (file: File, { signal }: KoreUploadContext) =>
            new Promise((ok, mal) => subidas.push({ file, signal, ok, mal: () => mal(new KoreUploadError('No', 422)) }));
        return { subidas, upload };
    }

    it('cambiar la lista en el sitio quita las filas y lo que lleva el input', async () => {
        const { modelo } = crear([], { multiple: true });
        await elegir(archivo('a'), archivo('b'));
        modelo.value.splice(0, 1);
        await espera();
        expect([filas(), [...input().element.files!].map((f) => f.name)]).toEqual([['b:ready'], ['b']]);
    });

    it('vaciado desde fuera, el input tampoco lo conserva', async () => {
        const { modelo } = crear(null);
        await elegir(archivo('a'));
        modelo.value = null;
        await espera();
        expect(input().element.files).toHaveLength(0);
    });

    it('vaciarlo cancela lo que estaba subiendo, aunque ya estuviera vacío', async () => {
        const { subidas, upload } = manual();
        const { modelo } = crear([], { multiple: true, upload });
        await elegir(archivo('a'), archivo('b'));
        modelo.value = [];
        await espera();
        expect([subidas.map((s) => s.signal.aborted), filas()]).toEqual([[true, true], []]);
    });

    it('quitar el único subido no cancela los demás', async () => {
        const { subidas, upload } = manual();
        const { modelo } = crear([], { multiple: true, upload });
        await elegir(archivo('a'), archivo('b'));
        subidas[0]!.ok('A');
        await espera();
        await boton('Quitar archivo: a').trigger('click');
        await espera();
        expect([modelo.value, subidas[1]!.signal.aborted, filas()]).toEqual([[], false, ['b:uploading']]);
    });

    it('si falla el que sustituye, sigue el anterior', async () => {
        const { subidas, upload } = manual();
        const { modelo } = crear(null, { upload });
        await elegir(archivo('a'));
        subidas[0]!.ok('A');
        await espera();
        await elegir(archivo('b'));
        expect([modelo.value, filas()]).toEqual(['A', ['a:complete', 'b:uploading']]);
        subidas[1]!.mal();
        await espera();
        expect([modelo.value, filas()]).toEqual(['A', ['a:complete', 'b:error']]);
        await elegir(archivo('c'));
        subidas[2]!.ok('C');
        await espera();
        expect([modelo.value, filas()]).toEqual(['C', ['c:complete']]);
    });

    it('dos con el mismo valor se quitan de uno en uno', async () => {
        const { modelo } = crear([], { multiple: true, upload: async () => 'hash' });
        await elegir(archivo('a'), archivo('b'));
        await boton('Quitar archivo: a').trigger('click');
        await espera();
        expect([modelo.value, filas()]).toEqual([['hash'], ['b:complete']]);
    });

    it('reintentar respeta el máximo, y elegir otra vez el que falló lo sustituye', async () => {
        const { subidas, upload } = manual();
        const { modelo } = crear([], { multiple: true, maxFiles: 2, upload });
        await elegir(archivo('a'));
        subidas[0]!.mal();
        await espera();
        await elegir(archivo('a'));
        expect(filas()).toEqual(['a:uploading']);
        subidas[1]!.mal();
        await espera();
        await elegir(archivo('b'), archivo('c'));
        subidas[2]!.ok('B');
        subidas[3]!.ok('C');
        await espera();
        await boton('Reintentar la subida: a').trigger('click');
        expect([modelo.value, filas()[0], avisos()]).toEqual([['B', 'C'], 'a:error', [expect.stringContaining('el máximo es 2')]]);
    });

    it('uploading: false llega con el valor puesto, y también si se desmonta', async () => {
        const { subidas, upload } = manual();
        const { subiendo } = crear(null, { upload });
        await elegir(archivo('a'));
        wrapper.unmount();
        expect([subiendo, subidas[0]!.signal.aborted]).toEqual([[true, false], true]);
        const vistos: unknown[] = [];
        const { modelo } = crear(null, { upload: async () => 'id', 'onUpdate:uploading': (v: boolean) => vistos.push([v, modelo.value]) });
        await elegir(archivo('a'));
        expect(vistos).toEqual([[true, null], [false, 'id']]);
    });

    it('al volver de readonly, el input nuevo lleva los archivos', async () => {
        const bloqueado = ref(false);
        const modelo = ref<any>(null);
        wrapper = mount(defineComponent({ render: () => h(KoreUpload as any, { modelValue: modelo.value, 'onUpdate:modelValue': (v: any) => (modelo.value = v), readonly: bloqueado.value }) }), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
        await elegir(archivo('a'));
        bloqueado.value = true;
        await espera();
        bloqueado.value = false;
        await espera();
        expect(input().element.files).toHaveLength(1);
    });

    it('sin función de subida, lo que hay en cola no bloquea la página', async () => {
        const { subidas, upload } = manual();
        const conSubida = ref(true);
        wrapper = mount(defineComponent({ render: () => h(KoreUpload as any, { modelValue: [], multiple: true, parallel: 1, upload: conSubida.value ? upload : undefined }) }), { attachTo: document.body, global: { plugins: [createKoreUi()] } });
        await elegir(archivo('a'), archivo('b'));
        conSubida.value = false;
        await nextTick();
        subidas[0]!.ok('A');
        await espera();
        expect(subidas).toHaveLength(1);
    });
});

describe('los que ya estaban', () => {
    it('se enseñan, cuentan para el máximo y se borran con su promesa', async () => {
        let acabar!: () => void;
        const removeExisting = vi.fn(() => new Promise<void>((ok) => (acabar = ok)));
        const existing = [{ name: 'contrato.pdf', size: 2048, url: '/contrato.pdf' }];
        const { modelo } = crear([], { multiple: true, maxFiles: 1, existing, removeExisting });
        expect(wrapper.get('a').attributes('href')).toBe('/contrato.pdf');
        await elegir(archivo('otro'));
        expect(modelo.value).toEqual([]);
        const quitar = boton('Quitar archivo: contrato.pdf');
        await quitar.trigger('click');
        await quitar.trigger('click');
        expect([removeExisting.mock.calls.length, quitar.attributes('aria-disabled')]).toEqual([1, 'true']);
        acabar();
        await espera();
        expect(quitar.attributes('aria-disabled')).toBeUndefined();
    });

    it('solo lectura no deja añadir ni quitar, y se hidrata', async () => {
        crear(null, { readonly: true, existing: [{ name: 'a' }], removeExisting: () => {} });
        expect([wrapper.find('input[type=file]').exists(), wrapper.findAll('button').length]).toEqual([false, 0]);
        await hidratar(KoreUpload, { label: 'Foto', multiple: true, maxSize: 2, existing: [{ name: 'a', size: 10 }] });
    });
});

describe('createUploader', () => {
    const peticiones: any[] = [];
    beforeEach(() => {
        peticiones.length = 0;
        vi.stubGlobal(
            'XMLHttpRequest',
            class {
                upload: any = {};
                cabeceras: Record<string, string> = {};
                abortado = false;
                constructor() {
                    peticiones.push(this);
                }
                open(metodo: string, url: string) {
                    Object.assign(this, { metodo, url });
                }
                setRequestHeader(nombre: string, valor: string) {
                    this.cabeceras[nombre] = valor;
                }
                send(cuerpo: FormData) {
                    Object.assign(this, { cuerpo });
                }
                abort() {
                    this.abortado = true;
                    (this as any).onabort();
                }
            },
        );
        document.cookie = 'XSRF-TOKEN=a%3Db';
    });
    const responder = (status: number, texto: string) => {
        Object.assign(peticiones[0], { status, responseText: texto });
        peticiones[0].onload();
    };
    const contexto = () => ({ onProgress: vi.fn(), signal: new AbortController().signal });

    it('manda el archivo con el token y devuelve el JSON', async () => {
        const ctx = contexto();
        const subida = createUploader<{ id: number }>('/archivos', { field: 'doc', data: { carpeta: 'x' } })(archivo('a.txt'), ctx);
        const [peticion] = peticiones;
        expect([peticion.metodo, peticion.url, peticion.cabeceras['X-XSRF-TOKEN'], peticion.cuerpo.get('carpeta'), peticion.cuerpo.get('doc').name]).toEqual(['POST', '/archivos', 'a=b', 'x', 'a.txt']);
        peticion.upload.onprogress({ lengthComputable: true, loaded: 1, total: 4 });
        expect(ctx.onProgress).toHaveBeenCalledWith(25);
        responder(200, '{"id":7}');
        expect(await subida).toEqual({ id: 7 });
    });

    it.each([
        [422, '{"message":"m","errors":{"file":["Muy grande"]}}', 'Muy grande'],
        [413, '{"message":"Too large"}', ''],
        [419, '{"message":"CSRF token mismatch."}', ''],
        [500, '{"message":"SQLSTATE[HY000]"}', ''],
        [200, '<html>', ''],
    ])('%i %s', async (status, cuerpo, mensaje) => {
        const subida = createUploader('/archivos')(archivo('a.txt'), contexto());
        responder(status, cuerpo);
        await expect(subida).rejects.toMatchObject({ name: 'KoreUploadError', message: mensaje, status });
    });

    it('el token no sale a otro dominio', () => {
        void createUploader('https://otro.example/x')(archivo('a.txt'), contexto()).catch(() => {});
        expect(peticiones[0].cabeceras).not.toHaveProperty('X-XSRF-TOKEN');
    });

    it('se cancela', async () => {
        const control = new AbortController();
        const subida = createUploader('/archivos')(archivo('a.txt'), { onProgress: () => {}, signal: control.signal });
        control.abort();
        await expect(subida).rejects.toMatchObject({ name: 'AbortError' });
        expect(peticiones[0].abortado).toBe(true);
    });
});
