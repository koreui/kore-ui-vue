import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import {
    KoreCarousel, KoreCarouselSlide, KoreKanban, KoreOrderList, KoreSortable, KoreSplitter, KoreSplitterPanel, KoreTransfer, KoreTree,
} from '../src';
import { hidratar, montar } from './helpers';

const globales = { KoreCarousel, KoreCarouselSlide, KoreKanban, KoreOrderList, KoreSortable, KoreSplitter, KoreSplitterPanel, KoreTransfer, KoreTree };
const montados: VueWrapper[] = [];
function plantilla(template: string, setup: () => object = () => ({})) {
    const { wrapper } = montar(defineComponent({ components: globales, template, setup }));
    montados.push(wrapper);
    return wrapper;
}

const pausa = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const todos = (s: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(s)];
const textos = (s: string): string[] => todos(s).map((el) => el.textContent!.trim());
const tecla = async (key: string, el: Element = document.activeElement!, extra: KeyboardEventInit = {}): Promise<KeyboardEvent> => {
    // Vue descarta lo que llega en el mismo milisegundo en que se montó quien escucha.
    for (const ahora = Date.now(); Date.now() === ahora; );
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
    el.dispatchEvent(evento);
    await nextTick();
    await nextTick();
    return evento;
};
const clic = async (el: Element): Promise<void> => {
    for (const ahora = Date.now(); Date.now() === ahora; );
    (el as HTMLElement).click();
    await nextTick();
};

afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
    localStorage.clear();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('KoreTree', () => {
    const NODOS = [
        { key: 1, label: 'Documentos', children: [{ key: 11, label: 'Facturas', children: [{ key: 111, label: 'Enero' }, { key: 112, label: 'Febrero' }] }, { key: 12, label: 'Contratos' }] },
        { key: 2, label: 'Imágenes' },
        { key: 3, label: 'Música', disabled: true },
    ];
    const filas = () => textos('[role=treeitem]');
    const fila = (texto: string) => todos('[role=treeitem]').find((el) => el.textContent!.trim() === texto)!;

    it('abre y cierra, y cada fila dice su nivel y su posición', async () => {
        const abiertas = ref<(number | string)[]>([]);
        plantilla('<KoreTree :nodes v-model:expanded="abiertas" aria-label="Archivos" />', () => ({ nodes: NODOS, abiertas }));
        expect(q('[role=tree]').getAttribute('aria-label')).toBe('Archivos');
        expect(filas()).toEqual(['Documentos', 'Imágenes', 'Música']);
        await clic(fila('Documentos'));
        expect(abiertas.value).toEqual([1]);
        expect(filas()).toEqual(['Documentos', 'Facturas', 'Contratos', 'Imágenes', 'Música']);
        const facturas = fila('Facturas');
        expect(['aria-level', 'aria-posinset', 'aria-setsize', 'aria-expanded'].map((a) => facturas.getAttribute(a))).toEqual(['2', '1', '2', 'false']);
        expect(fila('Contratos').hasAttribute('aria-expanded')).toBe(false);
        // Una clave guardada como texto vale igual.
        abiertas.value = ['1', '11'];
        await nextTick();
        expect(filas()).toContain('Enero');
    });

    it('se recorre con el teclado y solo hay una parada de tabulador', async () => {
        plantilla('<KoreTree :nodes />', () => ({ nodes: NODOS }));
        fila('Documentos').focus();
        await tecla('ArrowRight');
        expect(filas()).toHaveLength(5);
        await tecla('ArrowRight');
        expect(document.activeElement!.textContent).toContain('Facturas');
        await tecla('End');
        expect(document.activeElement!.textContent).toContain('Música');
        await tecla('Home');
        await tecla('i');
        expect(document.activeElement!.textContent).toContain('Imágenes');
        fila('Contratos').focus();
        await tecla('ArrowLeft');
        expect(document.activeElement!.textContent).toContain('Documentos');
        await tecla('ArrowLeft');
        expect(filas()).toHaveLength(3);
        expect(todos('[role=treeitem][tabindex="0"]')).toHaveLength(1);
    });

    it('elige una, varias o ninguna, y lo deshabilitado no', async () => {
        const elegidos = ref<(number | string)[]>([]);
        const modo = ref('single');
        plantilla('<KoreTree :nodes selectable :selection-mode="modo" v-model:selected="elegidos" />', () => ({ nodes: NODOS, elegidos, modo }));
        await clic(fila('Imágenes'));
        expect(elegidos.value).toEqual([2]);
        expect(fila('Imágenes').getAttribute('aria-selected')).toBe('true');
        await clic(fila('Música'));
        expect(elegidos.value).toEqual([2]);
        await clic(fila('Imágenes'));
        expect(elegidos.value).toEqual([]);
        modo.value = 'multiple';
        await nextTick();
        await clic(fila('Imágenes'));
        await clic(fila('Documentos'));
        expect(elegidos.value).toEqual([2, 1]);
    });

    it('en cascada, la rama marca a sus hojas y a medias queda mixta', async () => {
        const elegidos = ref<(number | string)[]>([]);
        plantilla('<KoreTree :nodes selectable selection-mode="checkbox" cascade :expand-on-click="false" :expanded="[1, 11]" v-model:selected="elegidos" />', () => ({ nodes: NODOS, elegidos }));
        await clic(fila('Facturas'));
        expect(elegidos.value).toEqual([11, 111, 112]);
        expect(fila('Documentos').getAttribute('aria-checked')).toBe('mixed');
        expect(fila('Documentos').querySelector<HTMLInputElement>('input')!.indeterminate).toBe(true);
        await clic(fila('Contratos'));
        expect(elegidos.value).toEqual([1, 11, 111, 112, 12]);
        await clic(fila('Enero'));
        expect(elegidos.value).toEqual([112, 12]);
    });

    it('filtra sin tildes, abre las ramas con resultados y avisa si no hay', async () => {
        const w = plantilla('<KoreTree :nodes filter />', () => ({ nodes: NODOS }));
        await w.find('input[type=search]').setValue('imagenes');
        expect(filas()).toEqual(['Imágenes']);
        await w.find('input[type=search]').setValue('ener');
        expect(filas()).toEqual(['Documentos', 'Facturas', 'Enero']);
        await clic(fila('Facturas').querySelector('button')!);
        expect(filas()).toEqual(['Documentos', 'Facturas']);
        await w.find('input[type=search]').setValue('zzz');
        expect(q('[role=status]').textContent).toContain('Sin resultados');
        await w.find('input[type=search]').setValue('');
        expect(filas()).toEqual(['Documentos', 'Imágenes', 'Música']);
    });

    it('pide los hijos al abrir, una sola vez, y deja reintentar', async () => {
        let falla = true;
        const pedir = vi.fn(async (nodo: { id: number }) => {
            if (falla) throw new Error('red');
            return [{ id: nodo.id * 10, name: 'Hijo' }];
        });
        const error = vi.fn();
        plantilla('<KoreTree :nodes node-key="id" node-label="name" :load-children="pedir" @load-error="error" />', () => ({ nodes: [{ id: 1, name: 'Raíz' }, { id: 2, name: 'Hoja', children: [] }], pedir, error }));
        expect(fila('Hoja').hasAttribute('aria-expanded')).toBe(false);
        await clic(fila('Raíz'));
        await pausa(5);
        expect(error).toHaveBeenCalledOnce();
        falla = false;
        await clic(q('[role=alert] button'));
        await pausa(5);
        expect(filas()).toEqual(['Raíz', 'Hijo', 'Hoja']);
        await clic(fila('Raíz'));
        await clic(fila('Raíz'));
        await pausa(5);
        expect(pedir).toHaveBeenCalledTimes(2);
    });
});

describe('KoreSplitter', () => {
    const DOS = '<KoreSplitter v-bind="extra" v-model:sizes="tamanos" @resized="fin"><KoreSplitterPanel :size="30" :min-size="20" collapsible>A</KoreSplitterPanel><KoreSplitterPanel :min-size="25">B</KoreSplitterPanel></KoreSplitter>';
    const montarDos = (extra: object = {}) => {
        const tamanos = ref<number[]>();
        const fin = vi.fn();
        plantilla(DOS, () => ({ tamanos, fin, extra }));
        return { tamanos, fin, barra: q('[role=separator]') };
    };

    it('reparte lo que falta y la barra se mueve con las flechas sin pasar de los límites', async () => {
        const { tamanos, fin, barra } = montarDos();
        expect(['aria-valuenow', 'aria-valuemin', 'aria-orientation'].map((a) => barra.getAttribute(a))).toEqual(['30', '0', 'vertical']);
        await tecla('ArrowRight', barra);
        expect(tamanos.value).toEqual([32, 68]);
        await tecla('End', barra);
        expect(tamanos.value).toEqual([75, 25]);
        await tecla('Home', barra);
        expect(tamanos.value).toEqual([20, 80]);
        expect(fin).toHaveBeenCalledTimes(3);
    });

    it('Intro cierra el panel y lo devuelve a su tamaño; cerrado no se puede enfocar', async () => {
        const { tamanos, barra } = montarDos();
        await tecla('ArrowRight', barra);
        await tecla('Enter', barra);
        expect(tamanos.value).toEqual([0, 100]);
        expect(q(`[id="${barra.getAttribute('aria-controls')}"]`).hasAttribute('inert')).toBe(true);
        await tecla('Enter', barra);
        expect(tamanos.value).toEqual([32, 68]);
    });

    it('recuerda los tamaños, y no se fía de lo guardado si no cuadra', async () => {
        localStorage.setItem('kore-splitter-correo', '[40,60]');
        const { tamanos, barra } = montarDos({ stateKey: 'correo' });
        expect(tamanos.value).toEqual([40, 60]);
        await nextTick();
        await tecla('ArrowLeft', barra);
        expect(localStorage.getItem('kore-splitter-correo')).toBe('[38,62]');
        for (const malo of ['[10,20,70]', '[90,90]', 'nada', '{"a":1}']) {
            localStorage.setItem('kore-splitter-otro', malo);
            expect(montarDos({ stateKey: 'otro' }).tamanos.value).toBeUndefined();
        }
    });

    it('un panel con v-if entra y sale, y siempre suman cien', async () => {
        const hay = ref(true);
        plantilla('<KoreSplitter><KoreSplitterPanel id="a" :size="50">A</KoreSplitterPanel><KoreSplitterPanel v-if="hay" id="b" :size="25">B</KoreSplitterPanel><KoreSplitterPanel id="c">C</KoreSplitterPanel></KoreSplitter>', () => ({ hay }));
        expect(todos('[role=separator]').map((b) => b.getAttribute('aria-valuenow'))).toEqual(['50', '25']);
        hay.value = false;
        await nextTick();
        expect(todos('[role=separator]').map((b) => b.getAttribute('aria-valuenow'))).toEqual(['50']);
    });
});

describe('KoreCarousel', () => {
    const N = (extra = '') => `<KoreCarousel v-model="actual" ${extra}><KoreCarouselSlide v-for="n in total" :key="n">D{{ n }}<button>b{{ n }}</button></KoreCarouselSlide></KoreCarousel>`;
    const visibles = () => todos('[data-kore-slide]').filter((el) => !el.hasAttribute('inert')).map((el) => el.getAttribute('aria-label'));
    const boton = (nombre: string) => q(`button[aria-label="${nombre}"]`);

    it('avanza por páginas, la última completa, y lo que no se ve no participa', async () => {
        const actual = ref(0);
        const total = ref(5);
        plantilla(N(':num-visible="2" :loop="false"'), () => ({ actual, total }));
        expect(visibles()).toEqual(['1 / 5', '2 / 5']);
        await clic(boton('Diapositiva siguiente'));
        await clic(boton('Diapositiva siguiente'));
        expect(actual.value).toBe(3);
        expect(visibles()).toEqual(['4 / 5', '5 / 5']);
        expect(todos('[aria-current]').map((el) => el.getAttribute('aria-label'))).toEqual(['Ir al grupo 3']);
        expect(boton('Diapositiva siguiente').getAttribute('aria-disabled')).toBe('true');
        await clic(boton('Diapositiva siguiente'));
        expect(actual.value).toBe(3);
        total.value = 3;
        await nextTick();
        expect(visibles()).toEqual(['2 / 3', '3 / 3']);
    });

    it('da la vuelta, responde a las flechas y no apaga la diapositiva con el foco', async () => {
        const actual = ref(0);
        plantilla(N(), () => ({ actual, total: 3 }));
        await tecla('ArrowLeft', q('[role=region]'));
        expect(actual.value).toBe(2);
        await tecla('ArrowRight', q('[role=region]'));
        expect(actual.value).toBe(0);
        q('[data-kore-slide] button').focus();
        await tecla('ArrowRight');
        expect(visibles()).toEqual(['1 / 3', '2 / 3']);
        expect(document.activeElement!.textContent).toBe('b1');
    });

    it('avanza solo, se para con el ratón, el foco o el botón, y se limpia al desmontar', async () => {
        vi.useFakeTimers();
        const actual = ref(0);
        const w = plantilla(N('autoplay :interval="1000"'), () => ({ actual, total: 3 }));
        await nextTick();
        await vi.advanceTimersByTimeAsync(2100);
        expect(actual.value).toBe(2);
        expect(q('[aria-live]').getAttribute('aria-live')).toBe('off');
        boton('Parar el carrusel').click();
        await vi.advanceTimersByTimeAsync(5000);
        expect(actual.value).toBe(2);
        expect(boton('Reanudar el carrusel')).not.toBeNull();
        boton('Reanudar el carrusel').click();
        await vi.advanceTimersByTimeAsync(1100);
        expect(actual.value).toBe(0);
        q('[data-kore-slide] button').focus();
        await vi.advanceTimersByTimeAsync(5000);
        expect(actual.value).toBe(0);
        (document.activeElement as HTMLElement).blur();
        await nextTick();
        montados.splice(montados.indexOf(w), 1);
        w.unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('sin nada que pasar no enseña controles', () => {
        plantilla(N(), () => ({ actual: ref(0), total: 1 }));
        expect(todos('[role=region] > div > button')).toEqual([]);
    });
});

describe('KoreSortable', () => {
    const LISTA = '<KoreSortable v-model="lista" item-label="nombre" aria-label="Tareas" @moved="movido"><template #default="{ item }">{{ item.nombre }}</template></KoreSortable>';
    const abc = () => [{ id: 1, nombre: 'A' }, { id: 2, nombre: 'B' }, { id: 3, nombre: 'C' }];

    it('mueve con las flechas, sin tocar la lista recibida, y conserva el foco', async () => {
        const original = abc();
        const lista = ref(original);
        const movido = vi.fn();
        plantilla(LISTA, () => ({ lista, movido }));
        const asas = todos('[data-kore-grip]');
        expect(asas[0]!.getAttribute('aria-label')).toBe('Mover A: arrastra o usa las flechas');
        asas[0]!.focus();
        await tecla('ArrowDown');
        expect(textos('[role=listitem]')).toEqual(['B', 'A', 'C']);
        expect(original.map((x) => x.nombre)).toEqual(['A', 'B', 'C']);
        expect(movido).toHaveBeenCalledWith({ item: { id: 1, nombre: 'A' }, from: 0, to: 1, fromList: undefined, toList: undefined });
        expect(document.activeElement!.getAttribute('aria-label')).toContain('Mover A');
        await tecla('End');
        expect(textos('[role=listitem]')).toEqual(['B', 'C', 'A']);
        await tecla('ArrowDown');
        expect(movido).toHaveBeenCalledTimes(2);
        await pausa(60);
        expect(textos('p[role=status]').at(-1)).toBe('Movida a la posición 3 de 3');
    });

    it('pasa entre listas del mismo grupo si la otra lo admite', async () => {
        const uno = ref(abc());
        const dos = ref<{ id: number; nombre: string }[]>([]);
        const movido = vi.fn();
        plantilla(`<KoreSortable v-model="uno" group="g" list-id="uno" item-label="nombre" />
            <KoreSortable v-model="dos" group="g" list-id="dos" item-label="nombre" :accepts="(x) => x.id !== 2" @moved="movido"><template #empty>Vacía</template></KoreSortable>
            <KoreSortable :model-value="[]" group="otro" />`, () => ({ uno, dos, movido }));
        expect(document.body.textContent).toContain('Vacía');
        todos('[data-kore-grip]')[1]!.focus();
        await tecla('ArrowRight');
        expect(dos.value).toEqual([]);
        todos('[data-kore-grip]')[2]!.focus();
        await tecla('ArrowRight');
        expect([uno.value.map((x) => x.id), dos.value.map((x) => x.id)]).toEqual([[1, 2], [3]]);
        expect(movido).toHaveBeenCalledWith({ item: { id: 3, nombre: 'C' }, from: 2, to: 0, fromList: 'uno', toList: 'dos' });
        expect(document.activeElement!.getAttribute('aria-label')).toContain('Mover C');
    });

    it('admite textos sueltos, y deshabilitada no deja mover', async () => {
        const lista = ref(['x', 'y']);
        const apagada = ref(false);
        plantilla('<KoreSortable v-model="lista" :disabled="apagada" handle />', () => ({ lista, apagada }));
        expect(textos('[role=listitem]')).toEqual(['x', 'y']);
        await tecla('ArrowDown', q('[data-kore-grip]'));
        expect(lista.value).toEqual(['y', 'x']);
        apagada.value = true;
        await nextTick();
        expect(q('[data-kore-grip]')).toBeNull();
    });
});

describe('KoreOrderList', () => {
    const ITEMS = [{ value: 1, label: 'Ana' }, { value: 2, label: 'Bea' }, { value: 3, label: 'Cid' }];
    const enviado = () => new FormData(q<HTMLFormElement>('form')).getAll('orden[]');

    it('ordena por el v-model, con lo nuevo al final, y envía lo que se ve', async () => {
        const orden = ref<number[] | null>([3, 9]);
        const items = ref(ITEMS);
        plantilla('<form><KoreOrderList v-model="orden" name="orden" label="Turnos" :items /></form>', () => ({ orden, items }));
        expect(textos('li > span')).toEqual(['Cid', 'Ana', 'Bea']);
        expect(enviado()).toEqual(['3', '1', '2']);
        expect(orden.value).toEqual([3, 9]);
        const bajar = q('button[aria-label="Bajar: Cid"]');
        bajar.focus();
        await clic(bajar);
        await nextTick();
        expect(orden.value).toEqual([1, 3, 2]);
        expect(document.activeElement).toBe(bajar);
        expect(q('button[aria-label="Subir: Ana"]').getAttribute('aria-disabled')).toBe('true');
        items.value = [...ITEMS, { value: 4, label: 'Dan' }];
        await nextTick();
        expect(textos('li > span')).toEqual(['Ana', 'Cid', 'Bea', 'Dan']);
    });

    it('vuelve al orden inicial con el formulario, y de solo lectura no se mueve', async () => {
        const orden = ref([2, 1, 3]);
        const fija = ref(false);
        plantilla('<form><KoreOrderList v-model="orden" name="orden" :readonly="fija" :items /></form>', () => ({ orden, fija, items: ITEMS }));
        await clic(q('button[aria-label="Bajar: Bea"]'));
        expect(orden.value).toEqual([1, 2, 3]);
        q<HTMLFormElement>('form').reset();
        await pausa(5);
        expect(orden.value).toEqual([2, 1, 3]);
        fija.value = true;
        await nextTick();
        await clic(q('button[aria-label="Bajar: Bea"]'));
        expect(orden.value).toEqual([2, 1, 3]);
        expect(enviado()).toEqual(['2', '1', '3']);
    });
});

describe('KoreTransfer', () => {
    const ITEMS = [{ value: 1, label: 'Leer' }, { value: 2, label: 'Escribir' }, { value: 3, label: 'Borrar', disabled: true }, { value: 4, label: 'Útil' }];
    const lista = (n: number) => todos('[role=listbox]')[n]!;
    const opciones = (n: number) => [...lista(n).querySelectorAll<HTMLElement>('[role=option]')];
    const nombres = (n: number) => opciones(n).map((o) => o.textContent!.trim());

    it('mueve lo marcado y todo, sin lo deshabilitado ni perder valores que no conoce', async () => {
        const v = ref<number[]>([99, 2]);
        const paso = vi.fn();
        plantilla('<form><KoreTransfer v-model="v" name="permisos" :items @transfer="paso" /></form>', () => ({ v, items: ITEMS, paso }));
        expect([nombres(0), nombres(1)]).toEqual([['Leer', 'Borrar', 'Útil'], ['Escribir']]);
        await clic(opciones(0)[2]!);
        await clic(opciones(0)[1]!);
        await clic(q('button[aria-label="Mover seleccionados"]'));
        expect(v.value).toEqual([99, 2, 4]);
        expect(paso).toHaveBeenCalledWith([4], 'target');
        await clic(q('button[aria-label="Mover todo a seleccionados"]'));
        expect(v.value).toEqual([99, 2, 4, 1]);
        expect(new FormData(q<HTMLFormElement>('form')).getAll('permisos[]')).toEqual(['99', '2', '4', '1']);
        await clic(q('button[aria-label="Quitar todo"]'));
        expect(v.value).toEqual([99]);
    });

    it('con el buscador, «todo» es lo que se ve', async () => {
        const v = ref<number[]>([]);
        const w = plantilla('<KoreTransfer v-model="v" :items />', () => ({ v, items: ITEMS }));
        await w.findAll('input[type=search]')[0]!.setValue('util');
        expect(nombres(0)).toEqual(['Útil']);
        await clic(q('button[aria-label="Mover todo a seleccionados"]'));
        expect(v.value).toEqual([4]);
    });

    it('entera con el teclado, y el foco pasa al siguiente', async () => {
        const v = ref<number[]>([]);
        plantilla('<KoreTransfer v-model="v" :items />', () => ({ v, items: ITEMS }));
        opciones(0)[0]!.focus();
        await tecla(' ');
        await tecla('ArrowDown', undefined, { shiftKey: true });
        expect(opciones(0).map((o) => o.getAttribute('aria-selected'))).toEqual(['true', 'true', 'false', 'false']);
        await tecla('Enter');
        await nextTick();
        expect(v.value).toEqual([1, 2]);
        expect(document.activeElement!.textContent!.trim()).toBe('Borrar');
        await tecla('a', undefined, { ctrlKey: true });
        await tecla('Enter');
        expect(v.value).toEqual([1, 2, 4]);
    });

    it('de solo lectura no marca ni mueve', async () => {
        const v = ref<number[]>([1]);
        plantilla('<KoreTransfer v-model="v" :items readonly />', () => ({ v, items: ITEMS }));
        await clic(opciones(1)[0]!);
        await clic(q('button[aria-label="Quitar todo"]'));
        opciones(1)[0]!.focus();
        await tecla('Enter');
        expect(v.value).toEqual([1]);
    });
});

describe('KoreKanban', () => {
    const COLUMNAS = [{ id: 1, label: 'Pendiente' }, { id: 2, label: 'En curso', max: 1 }, { id: 3, label: 'Hecho' }];
    const tarjetas = () => [{ id: 'a', column: 1, title: 'A' }, { id: 'b', column: 1, title: 'B' }, { id: 'c', column: 2, title: 'C' }, { id: 'd', column: 3, title: 'D' }];
    const tablero = () => todos('section').map((s) => [...s.querySelectorAll('[role=listitem] p')].map((p) => p.textContent));
    const asa = (nombre: string) => todos('[data-kore-grip]').find((el) => el.getAttribute('aria-label')!.startsWith(`Mover ${nombre}:`))!;

    it('salta la columna llena, cambia la columna de la tarjeta y lo cuenta', async () => {
        const cards = ref(tarjetas());
        const movida = vi.fn();
        plantilla('<KoreKanban :columns v-model:cards="cards" @moved="movida" />', () => ({ columns: COLUMNAS, cards, movida }));
        asa('A').focus();
        await tecla('ArrowRight');
        expect(tablero()).toEqual([['B'], ['C'], ['A', 'D']]);
        expect(movida).toHaveBeenCalledWith({ card: { id: 'a', column: 3, title: 'A' }, column: 3, position: 0, fromColumn: 1, fromPosition: 0 });
        expect(document.activeElement).toBe(asa('A'));
        await tecla('ArrowDown');
        expect(tablero()).toEqual([['B'], ['C'], ['D', 'A']]);
        await pausa(60);
        expect(textos('p[role=status]')).toContain('Movida a Hecho, posición 1 de 2');
    });

    it('si guardar falla, la tarjeta vuelve a su sitio', async () => {
        const cards = ref(tarjetas());
        const error = vi.fn();
        const guardar = vi.fn(async () => { await pausa(5); throw new Error('no'); });
        plantilla('<KoreKanban :columns v-model:cards="cards" :action="guardar" @action-error="error" />', () => ({ columns: COLUMNAS, cards, guardar, error }));
        await tecla('ArrowRight', asa('B'));
        expect(tablero()).toEqual([['A'], ['C'], ['D', 'B']]);
        await pausa(20);
        expect(tablero()).toEqual([['A', 'B'], ['C'], ['D']]);
        expect(error).toHaveBeenCalledOnce();
    });

    it('otras claves, `canMove` y una columna apagada', async () => {
        const cards = ref([{ uid: 1, estado: 'x', title: 'A' }, { uid: 2, estado: 'z', title: 'Z' }]);
        plantilla('<KoreKanban :columns v-model:cards="cards" card-key="uid" card-column="estado" :can-move="(c, col) => col.id !== \'y\'" />', () => ({ columns: [{ id: 'x' }, { id: 'y' }, { id: 'z', disabled: true }], cards }));
        await tecla('ArrowRight', asa('A'));
        expect(cards.value[0]!.estado).toBe('x');
        expect(todos('[data-kore-grip]')).toHaveLength(1);
    });
});

describe('En el servidor', () => {
    it('todos llegan pintados y se hidratan sin avisos', async () => {
        const arbol = await hidratar(KoreTree, { nodes: [{ key: 1, label: 'Raíz', children: [{ key: 2, label: 'Hoja' }] }], expanded: [1], filter: true, selectable: true, selectionMode: 'checkbox' });
        expect(arbol.html).toContain('Hoja');
        const divisor = await hidratar(KoreSplitter, {}, { default: () => [h(KoreSplitterPanel, { size: 40 }, () => 'A'), h(KoreSplitterPanel, null, () => 'B')] });
        expect(divisor.html).toContain('aria-valuenow="40"');
        const carrusel = await hidratar(KoreCarousel, { autoplay: true, numVisible: { base: 1, md: 2 } }, { default: () => [1, 2, 3].map((n) => h(KoreCarouselSlide, { key: n }, () => `D${n}`)) });
        expect(carrusel.html).toContain('aria-label="3 / 3"');
        expect((await hidratar(KoreSortable as never, { modelValue: ['a', 'b'] })).html).toContain('Mover a');
        expect((await hidratar(KoreOrderList as never, { items: { a: 'Uno' }, name: 'o' })).html).toContain('Uno');
        expect((await hidratar(KoreTransfer as never, { items: ['x', 'y'], modelValue: ['y'], name: 't' })).html).toContain('Seleccionados');
        expect((await hidratar(KoreKanban as never, { columns: [{ id: 1, label: 'Hoy' }], cards: [{ id: 1, column: 1, title: 'Pan' }] })).html).toContain('Pan');
    });
});
