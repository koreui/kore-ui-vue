import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VueWrapper } from '@vue/test-utils';
import { KoreSelect } from '../src';
import { montar } from './helpers';

let w: VueWrapper;

function crear(props: Record<string, unknown>) {
    w = montar(KoreSelect, {
        props: { label: 'Cliente', 'onUpdate:modelValue': (v: unknown) => w.setProps({ modelValue: v }), ...props },
    }).wrapper;
}

const panel = () => document.querySelector<HTMLElement>('[data-kore-layer]')!;
const textos = () => Array.from(panel().querySelectorAll('[role="option"]'), (o) => o.textContent!.trim());
const estado = () => panel().querySelector('[role="status"]')!.textContent!.trim();
const avanzar = (ms: number) => vi.advanceTimersByTimeAsync(ms);

async function abrir() {
    await w.get('[role="combobox"]').trigger('click');
    await avanzar(0);
}

async function buscar(texto: string) {
    const input = panel().querySelector<HTMLInputElement>('input[type="text"]')!;
    input.value = texto;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
}

async function elegir(i: number) {
    panel().querySelectorAll<HTMLElement>('[role="option"]')[i]!.click();
    await avanzar(0);
}

/** Una fuente cuyas respuestas llegan cuando el test quiere. */
function fuente() {
    const llamadas: { texto: string; signal: AbortSignal; responder: (o: unknown) => void; fallar: (e: unknown) => void }[] = [];
    const fn = vi.fn(
        (texto: string, signal: AbortSignal) =>
            new Promise((responder, fallar) => llamadas.push({ texto, signal, responder, fallar })),
    );
    return { fn, llamadas };
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});

afterEach(() => {
    w.unmount();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('KoreSelect · asíncrono', () => {
    it('con una URL pide ?search= tras la espera y enseña lo que llega', async () => {
        const fetch = vi.fn(async (_url: URL, _init: RequestInit) => Response.json([{ id: 5, name: 'Ana López' }]));
        vi.stubGlobal('fetch', fetch);
        crear({ async: '/api/clientes?activos=1', optionLabel: 'name', optionValue: 'id' });
        await abrir();
        await buscar('ana@');
        expect(estado()).toBe('Cargando…');
        await avanzar(299);
        expect(fetch).not.toHaveBeenCalled();
        await avanzar(1);

        const url = fetch.mock.calls[0]![0];
        expect(url.pathname + url.search).toBe('/api/clientes?activos=1&search=ana%40');
        // Coincide por el correo, no por la etiqueta: lo que manda el servidor no se refiltra.
        expect(textos()).toEqual(['Ana López']);
        expect(estado()).toBe('');
        await elegir(0);
        expect(w.emitted('update:modelValue')).toEqual([[5]]);
    });

    it('con una función: espera, mínimo de letras y una sola petición por pausa', async () => {
        const { fn, llamadas } = fuente();
        crear({ async: fn, debounce: 100, minSearch: 3 });
        await abrir();
        await buscar('an');
        await avanzar(500);
        expect(fn).not.toHaveBeenCalled();

        await buscar('ana');
        await avanzar(50);
        await buscar('anab');
        await avanzar(100);
        expect(llamadas.map((l) => l.texto)).toEqual(['anab']);
    });

    it('cancela la anterior, y su respuesta tardía no pisa a la nueva', async () => {
        const { fn, llamadas } = fuente();
        crear({ async: fn, debounce: 10 });
        await abrir();
        await buscar('uno');
        await avanzar(10);
        await buscar('dos');
        await avanzar(10);
        expect(llamadas.map((l) => l.signal.aborted)).toEqual([true, false]);

        llamadas[1]!.responder(['nueva']);
        await avanzar(0);
        llamadas[0]!.responder(['vieja']);
        await avanzar(0);
        expect(textos()).toEqual(['nueva']);
    });

    it('la respuesta vieja que llega antes tampoco se enseña ni quita el aviso de carga', async () => {
        const { fn, llamadas } = fuente();
        crear({ async: fn, debounce: 10 });
        await abrir();
        await buscar('uno');
        await avanzar(10);
        await buscar('dos');
        await avanzar(10);
        llamadas[0]!.responder(['vieja']);
        await avanzar(0);

        expect(estado()).toBe('Cargando…');
        llamadas[1]!.responder(['nueva']);
        await avanzar(0);
        expect(textos()).toEqual(['nueva']);
    });

    it('borrar por debajo del mínimo cancela la petición en curso', async () => {
        const { fn, llamadas } = fuente();
        crear({ async: fn, debounce: 10, options: ['de fábrica'] });
        await abrir();
        await buscar('uno');
        await avanzar(10);
        await buscar('');

        expect(llamadas[0]!.signal.aborted).toBe(true);
        expect(estado()).toBe('Escribe al menos 2 caracteres');
        expect(textos()).toEqual(['de fábrica']);
    });

    it('cerrar y desmontar cancelan', async () => {
        const { fn, llamadas } = fuente();
        crear({ async: fn, debounce: 10 });
        await abrir();
        await buscar('uno');
        await avanzar(10);
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        expect(llamadas[0]!.signal.aborted).toBe(true);

        await abrir();
        await buscar('dos');
        await avanzar(10);
        w.unmount();
        expect(llamadas[1]!.signal.aborted).toBe(true);
    });

    it('un fallo deja la lista vacía y queda en la consola; la siguiente búsqueda funciona', async () => {
        const consola = vi.spyOn(console, 'error').mockImplementation(() => {});
        const { fn, llamadas } = fuente();
        crear({ async: fn, debounce: 10 });
        await abrir();
        await buscar('uno');
        await avanzar(10);
        llamadas[0]!.fallar(new Error('caído'));
        await avanzar(0);
        expect(consola).toHaveBeenCalledOnce();
        expect(estado()).toBe('No se pudo cargar');

        await buscar('dos');
        await avanzar(10);
        llamadas[1]!.responder(['ok']);
        await avanzar(0);
        expect(textos()).toEqual(['ok']);
    });

    it('una respuesta HTTP de error no se toma por opciones', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('fetch', async () => Response.json({ message: 'Server Error' }, { status: 500 }));
        crear({ async: '/x' });
        await abrir();
        await buscar('uno');
        await avanzar(300);

        expect(estado()).toBe('No se pudo cargar');
    });

    it('lo elegido conserva su etiqueta aunque la búsqueda siguiente no lo traiga', async () => {
        const buscarEn = async (texto: string) => (texto === 'ana' ? [{ value: 1, label: 'Ana' }] : [{ value: 2, label: 'Luis' }]);
        crear({ async: buscarEn, debounce: 10, multiple: true });
        await abrir();
        await buscar('ana');
        await avanzar(10);
        await elegir(0);
        await buscar('luis');
        await avanzar(10);
        await elegir(0);

        expect(w.emitted('update:modelValue')!.at(-1)).toEqual([[1, 2]]);
        expect(w.findAll('[data-kore-chip]').map((c) => c.text())).toEqual(['Ana', 'Luis']);
    });

    it('con minSearch 0 carga al abrir, sin espera', async () => {
        const { fn, llamadas } = fuente();
        crear({ async: fn, minSearch: 0 });
        await abrir();
        expect(llamadas.map((l) => l.texto)).toEqual(['']);
        llamadas[0]!.responder(['a', 'b']);
        await avanzar(0);
        expect(textos()).toEqual(['a', 'b']);
    });
});
