/** Los casos que encontró la revisión de árbol, listas, kanban, divisor, carrusel y transferencia. */
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';
import { KoreCarousel, KoreCarouselSlide, KoreKanban, KoreSortable, KoreSplitter, KoreSplitterPanel, KoreTransfer, KoreTree } from '../src';
import { hidratar, montar } from './helpers';

const globales = { KoreCarousel, KoreCarouselSlide, KoreKanban, KoreSortable, KoreSplitter, KoreSplitterPanel, KoreTransfer, KoreTree };
const montados: VueWrapper[] = [];
function plantilla(template: string, estado: object = {}) {
    const { wrapper } = montar(defineComponent({ components: globales, template, setup: () => estado }));
    montados.push(wrapper);
    return wrapper;
}
const pausa = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const todos = (s: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(s)];
const tecla = async (key: string, el: Element = document.activeElement!, extra: KeyboardEventInit = {}): Promise<KeyboardEvent> => {
    await pausa(2);
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
    el.dispatchEvent(evento);
    await nextTick();
    await nextTick();
    return evento;
};
const clic = async (el: Element): Promise<void> => {
    await pausa(2);
    (el as HTMLElement).click();
    await nextTick();
};
const asa = (nombre: string) => todos('[data-kore-grip]').find((el) => el.getAttribute('aria-label')!.startsWith(`Mover ${nombre}:`))!;

afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
    localStorage.clear();
});

describe('KoreSortable', () => {
    it('en `moved`, el elemento ya solo está en la lista a la que llega', async () => {
        const [a, b] = [ref([{ id: 1, label: 'A' }, { id: 2, label: 'B' }]), ref([{ id: 9, label: 'Z' }])];
        const visto = vi.fn(() => [a.value.map((x) => x.id), b.value.map((x) => x.id)]);
        plantilla('<KoreSortable v-model="a" group="g" /><KoreSortable v-model="b" group="g" @moved="visto" />', { a, b, visto });
        await tecla('ArrowRight', asa('A'));
        expect(visto).toHaveReturnedWith([[2], [1, 9]]);
    });

    it('si la lista de destino no lo quiere, no se pierde', async () => {
        const a = ref([{ id: 1, label: 'A' }]);
        const movido = vi.fn();
        plantilla('<KoreSortable v-model="a" group="g" /><KoreSortable :model-value="fija" group="g" @update:model-value="() => {}" @moved="movido" />', { a, fija: [], movido });
        await tecla('ArrowRight', asa('A'));
        expect(a.value).toHaveLength(1);
        expect(movido).not.toHaveBeenCalled();
    });
});

describe('KoreKanban', () => {
    const COLUMNAS = [{ id: 1, label: 'P' }, { id: 2, label: 'C' }, { id: 3, label: 'H' }];
    const tablero = () => todos('section').map((s) => [...s.querySelectorAll('[role=listitem] p')].map((p) => p.textContent));
    const montarlo = (nombres: string[], action: (m: { card: { id: string }; column: number }) => unknown) => {
        const cards = ref(nombres.map((title) => ({ id: title, column: 1, title })));
        const error = vi.fn();
        plantilla('<KoreKanban :columns v-model:cards="cards" :action @action-error="error" />', { columns: COLUMNAS, cards, action, error });
        return { error };
    };
    const falla = async () => { await pausa(10); throw new Error('no'); };

    it('guarda de uno en uno y en orden', async () => {
        const pasos: string[] = [];
        montarlo(['A', 'B'], async ({ card, column }) => {
            pasos.push(`+${card.id}${column}`);
            await pausa(10);
            pasos.push(`-${card.id}${column}`);
        });
        await tecla('ArrowRight', asa('A'));
        await tecla('ArrowRight', asa('A'));
        await tecla('ArrowRight', asa('B'));
        await pausa(60);
        expect(pasos).toEqual(['+A2', '-A2', '+A3', '-A3', '+B2', '-B2']);
    });

    it('vuelve aunque otra se haya puesto delante, y a su orden', async () => {
        // Falla cuando se le dice: con un plazo fijo, en una máquina cargada fallaba antes de la segunda tecla.
        let fallar!: () => void;
        const orden = new Promise<void>((resolve) => (fallar = resolve));
        const { error } = montarlo(['A', 'B', 'Z'], () => orden.then(() => Promise.reject(new Error('no'))));
        await tecla('ArrowRight', asa('A'));
        await tecla('ArrowRight', asa('B'));
        expect(tablero()).toEqual([['Z'], ['B', 'A'], []]);
        fallar();
        await vi.waitFor(() => expect(tablero()).toEqual([['A', 'B', 'Z'], [], []]));
        expect(error).toHaveBeenCalledTimes(2);
    });

    it('vuelve a lo último que se guardó, y si se guardó el último cambio, se queda', async () => {
        montarlo(['A'], falla);
        await tecla('ArrowRight', asa('A'));
        await tecla('ArrowRight', asa('A'));
        await pausa(60);
        expect(tablero()).toEqual([['A'], [], []]);
        montados.pop()!.unmount();

        let veces = 0;
        montarlo(['A'], () => (veces++ ? undefined : falla()));
        await tecla('ArrowRight', asa('A'));
        await tecla('ArrowLeft', asa('A'));
        await tecla('ArrowRight', asa('A'));
        await pausa(60);
        expect(tablero()).toEqual([[], ['A'], []]);
        montados.pop()!.unmount();

        veces = 0;
        montarlo(['A'], () => (veces++ ? falla() : undefined));
        await tecla('ArrowRight', asa('A'));
        await tecla('ArrowRight', asa('A'));
        await pausa(60);
        expect(tablero()).toEqual([[], ['A'], []]);
    });

    it('al volver conserva el foco', async () => {
        montarlo(['A'], falla);
        asa('A').focus();
        await tecla('ArrowRight');
        await pausa(40);
        expect(tablero()[0]).toEqual(['A']);
        expect(document.activeElement).toBe(asa('A'));
    });
});

describe('KoreTree', () => {
    const fila = (texto: string) => todos('[role=treeitem]').find((el) => el.textContent!.trim() === texto)!;
    const CASILLAS = 'selectable selection-mode="checkbox" cascade :expand-on-click="false" v-model:selected="s"';

    it('en cascada no borra lo elegido en ramas que aún no se han pedido', async () => {
        const s = ref([11, 12, 99]);
        plantilla(`<KoreTree :nodes ${CASILLAS} :load-children="async () => []" />`, { s, nodes: [{ key: 1, label: 'R' }, { key: 2, label: 'Otro', children: [] }] });
        await clic(fila('Otro'));
        expect(s.value).toEqual([11, 12, 99, 2]);
    });

    it('en cascada, lo deshabilitado no impide desmarcar ni deja marcar lo que cuelga de ello', async () => {
        const s = ref<number[]>([]);
        plantilla(`<KoreTree :nodes ${CASILLAS} :expanded="[1, 12]" />`, { s, nodes: [{ key: 1, label: 'R', children: [{ key: 11, label: 'a' }, { key: 12, label: 'D', disabled: true, children: [{ key: 121, label: 'nieto' }] }] }] });
        await clic(fila('R'));
        expect(s.value).toEqual([11]);
        await clic(fila('R'));
        expect(s.value).toEqual([]);
        s.value = [1];
        await nextTick();
        expect(['R', 'a', 'nieto'].map((n) => fila(n).getAttribute('aria-checked'))).toEqual(['mixed', 'true', 'false']);
    });

    it('con ramas abiertas y `loadChildren` se hidrata sin avisos', async () => {
        const loadChildren = vi.fn(async () => []);
        const { html } = await hidratar(KoreTree, { nodes: [{ key: 1, label: 'R' }], expanded: [1], loadChildren } as never);
        expect(html).toContain('R');
        expect(loadChildren).toHaveBeenCalledOnce();
    });

    it('un control del slot hace lo suyo, y desde él las flechas siguen valiendo', async () => {
        const [s, borrar] = [ref<number[]>([]), vi.fn()];
        plantilla('<KoreTree :nodes selectable v-model:selected="s"><template #node="{ label }">{{ label }}<button class="b" @click="borrar">x</button><input class="i"></template></KoreTree>', { s, borrar, nodes: [{ key: 1, label: 'R' }, { key: 2, label: 'S' }] });
        await clic(q('.b'));
        expect([borrar.mock.calls.length, s.value]).toEqual([1, []]);
        q('.b').focus();
        expect((await tecla('Enter')).defaultPrevented).toBe(false);
        await tecla('ArrowDown');
        expect((document.activeElement as HTMLElement).dataset.koreTreeKey).toBe('2');
        q('.i').focus();
        expect((await tecla('ArrowDown')).defaultPrevented).toBe(false);
    });

    it('Intro en el buscador no envía el formulario, y `collapseAll` cierra también con él escrito', async () => {
        const w = plantilla('<KoreTree ref="t" filter filter-text="hoja" :nodes />', { nodes: [{ key: 1, label: 'R', children: [{ key: 11, label: 'hoja' }] }] });
        expect((await tecla('Enter', q('input[type=search]'))).defaultPrevented).toBe(true);
        expect(todos('[role=treeitem]')).toHaveLength(2);
        (w.vm.$refs.t as { collapseAll(): void }).collapseAll();
        await nextTick();
        expect(todos('[role=treeitem]')).toHaveLength(1);
    });

    it('`reload` descarta la petición en curso, y reintentar no pierde el foco', async () => {
        let n = 0;
        const pedir = async () => {
            const v = ++n;
            await pausa(10);
            if (v === 3) throw new Error('red');
            return [{ key: `k${v}`, label: `v${v}`, children: [] }];
        };
        const w = plantilla('<KoreTree ref="t" :expanded="[1]" :nodes :load-children="pedir" />', { nodes: [{ key: 1, label: 'R' }], pedir });
        const t = w.vm.$refs.t as { reload(key?: number): void };
        t.reload(1);
        await pausa(40);
        expect(todos('[role=treeitem]').map((el) => el.textContent!.trim())).toEqual(['R', 'v2']);
        t.reload();
        await pausa(40);
        q('[role=alert] button').focus();
        await clic(document.activeElement!);
        expect(document.activeElement).toBe(fila('R'));
        await vi.waitFor(() => expect(fila('v4')).toBeDefined());
    });
});

describe('KoreSplitter', () => {
    const barras = () => todos('[role=separator]').map((el) => el.getAttribute('aria-valuenow'));

    it('ya cerrado, la flecha hacia el cierre no lo abre, y no deja relleno', async () => {
        const s = ref([0, 100]);
        plantilla('<KoreSplitter v-model:sizes="s"><KoreSplitterPanel id="menu" class="p-6" :min-size="20" collapsible>A</KoreSplitterPanel><KoreSplitterPanel>B</KoreSplitterPanel></KoreSplitter>', { s });
        await tecla('ArrowLeft', q('[role=separator]'));
        expect(s.value).toEqual([0, 100]);
        // El `id` que se pone en el panel es el suyo.
        expect(q('#menu').style.padding).toBe('0px');
        expect(q('[role=separator]').getAttribute('aria-controls')).toBe('menu');
        await tecla('ArrowRight', q('[role=separator]'));
        expect(s.value).toEqual([20, 80]);
        expect(q('#menu').style.padding).toBe('');
    });

    it('doble clic vuelve al v-model con el que empezó, y lo que no suma cien se ajusta', async () => {
        const s = ref([30, 70]);
        plantilla('<KoreSplitter v-model:sizes="s"><KoreSplitterPanel>A</KoreSplitterPanel><KoreSplitterPanel>B</KoreSplitterPanel></KoreSplitter>', { s });
        await tecla('End', q('[role=separator]'));
        q('[role=separator]').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        await nextTick();
        expect(s.value).toEqual([30, 70]);
        s.value = [60, 60];
        await nextTick();
        expect(barras()).toEqual(['50']);
    });

    it('al irse un panel los demás conservan su proporción, y al volver, su tamaño', async () => {
        const hay = ref(true);
        plantilla('<KoreSplitter><KoreSplitterPanel>A</KoreSplitterPanel><KoreSplitterPanel>B</KoreSplitterPanel><KoreSplitterPanel v-if="hay">C</KoreSplitterPanel></KoreSplitter>', { hay });
        for (let i = 0; i < 2; i++) await tecla('ArrowLeft', q('[role=separator]'), { shiftKey: true });
        expect(barras()).toEqual(['13', '53']);
        hay.value = false;
        await nextTick();
        expect(barras()).toEqual(['20']);
        hay.value = true;
        await nextTick();
        expect(barras()).toEqual(['13', '53']);
    });

    it('recupera lo guardado cuando llega el panel que faltaba', async () => {
        localStorage.setItem('kore-splitter-x', '[20,80]');
        const hay = ref(false);
        plantilla('<KoreSplitter state-key="x"><KoreSplitterPanel>A</KoreSplitterPanel><KoreSplitterPanel v-if="hay">B</KoreSplitterPanel></KoreSplitter>', { hay });
        hay.value = true;
        await nextTick();
        await nextTick();
        expect(barras()).toEqual(['20']);
    });
});

it('KoreTransfer: Intro mueve todo lo marcado, también lo que el buscador no enseña', async () => {
    const v = ref<string[]>([]);
    const w = plantilla('<KoreTransfer v-model="v" :items="[\'uno\', \'dos\', \'tres\']" />', { v });
    await clic(q('[role=option]'));
    await w.find('input[type=search]').setValue('dos');
    await clic(q('[role=option]'));
    q('[role=option]').focus();
    await tecla('Enter');
    expect(v.value).toEqual(['uno', 'dos']);
});

it('KoreCarousel: uno dentro de otro no apaga la diapositiva de fuera con el foco', async () => {
    const i = ref(0);
    plantilla('<KoreCarousel v-model="i"><KoreCarouselSlide v-for="n in 3" :key="`f${n}`"><KoreCarousel v-if="n === 1"><KoreCarouselSlide v-for="m in 2" :key="`d${m}`"><button class="x">x</button></KoreCarouselSlide></KoreCarousel></KoreCarouselSlide></KoreCarousel>', { i });
    q('.x').focus();
    i.value = 1;
    await nextTick();
    expect(q('[data-kore-slide=f1]').hasAttribute('inert')).toBe(false);
});
