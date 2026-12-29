import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import {
    createKoreUi, KoreAccordion, KoreAccordionItem, KoreAvatar, KoreButton, KoreDropdown, KoreDropdownHeader, KoreDropdownItem,
    KoreDropdownSeparator, KoreModal, KorePopover, KoreSelect, KoreStepper, KoreStepperItem, KoreTab, KoreTabItem, KoreTooltip,
} from '../src';
import { hidratar, montar } from './helpers';

const globales = {
    KoreAccordion, KoreAccordionItem, KoreAvatar, KoreButton, KoreDropdown, KoreDropdownHeader, KoreDropdownItem, KoreDropdownSeparator,
    KoreModal, KorePopover, KoreSelect, KoreStepper, KoreStepperItem, KoreTab, KoreTabItem, KoreTooltip,
};

const montados: VueWrapper[] = [];

/** Una plantilla como la escribiría quien usa la librería. */
function plantilla(template: string, setup: () => object = () => ({})) {
    const { wrapper } = montar(defineComponent({ components: globales, template, setup }));
    montados.push(wrapper);
    return wrapper;
}

const pausa = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const q = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const todos = (s: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(s)];
const seVe = (el: Element | null): boolean => el !== null && (el as HTMLElement).style.display !== 'none';
const tecla = (key: string, el: Element = document.activeElement!, extra: KeyboardEventInit = {}): KeyboardEvent => {
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
    el.dispatchEvent(evento);
    return evento;
};
const pulsar = (el: Element, detail = 1): void => {
    // Vue descarta lo que llega en el mismo milisegundo en que se montó quien escucha.
    for (const ahora = Date.now(); Date.now() === ahora; );
    el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
};

beforeEach(() => {
    // jsdom no maqueta: sin esto todo parece oculto.
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement; });
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('KoreDropdown', () => {
    const MENU = `
        <KoreDropdown label="Acciones">
            <KoreDropdownHeader label="Pedido" />
            <KoreDropdownItem label="Editar" @click="hecho('editar')" />
            <KoreDropdownItem label="Duplicar" disabled @click="hecho('duplicar')" />
            <KoreDropdownItem label="Árbol" href="/arbol" />
            <KoreDropdownSeparator />
            <KoreDropdownItem label="Eliminar" color="destructive" @click="hecho('eliminar')" />
        </KoreDropdown>`;

    it('anuncia el menú en el botón, y al elegir se cierra y devuelve el foco', async () => {
        const hecho = vi.fn();
        plantilla(MENU, () => ({ hecho }));
        const boton = q('button');
        expect(boton.getAttribute('aria-haspopup')).toBe('menu');
        expect(boton.getAttribute('aria-expanded')).toBe('false');

        pulsar(boton);
        await pausa(20);
        const menu = q('[role=menu]');
        expect(menu.getAttribute('aria-label')).toBe('Acciones');
        expect(boton.getAttribute('aria-expanded')).toBe('true');
        expect(boton.getAttribute('aria-controls')).toBe(menu.id);
        expect(document.activeElement).toBe(menu);

        pulsar(todos('[role=menuitem]')[0]!);
        await pausa();
        expect(hecho).toHaveBeenCalledWith('editar');
        expect(seVe(menu)).toBe(false);
        expect(document.activeElement).toBe(boton);
        expect(boton.hasAttribute('aria-controls')).toBe(false);
    });

    it('con el teclado: flechas, extremos, letras y saltando lo deshabilitado', async () => {
        plantilla(MENU, () => ({ hecho: vi.fn() }));
        q('button').focus();
        tecla('ArrowDown');
        await pausa(20);
        const texto = () => document.activeElement?.textContent?.trim();
        expect(texto()).toBe('Editar');
        tecla('ArrowDown');
        expect(texto()).toBe('Árbol');
        tecla('End');
        expect(texto()).toBe('Eliminar');
        tecla('ArrowDown');
        expect(texto()).toBe('Editar');
        tecla('ArrowUp');
        expect(texto()).toBe('Eliminar');
        tecla('a');
        expect(texto()).toBe('Árbol');
        await pausa(650);
        // Repetir la letra recorre las que empiezan igual.
        tecla('e');
        expect(texto()).toBe('Eliminar');
        tecla('e');
        expect(texto()).toBe('Editar');
        await pausa(650);
        tecla('e');
        tecla('l');
        expect(texto()).toBe('Eliminar');
        tecla('Escape');
        await pausa();
        expect(seVe(q('[role=menu]'))).toBe(false);
        expect(document.activeElement).toBe(q('button'));
        tecla('ArrowUp');
        await pausa(20);
        expect(texto()).toBe('Eliminar');
    });

    it('lo deshabilitado no hace nada ni cierra, y un enlace deshabilitado no lleva a ningún sitio', async () => {
        const hecho = vi.fn();
        plantilla(`<KoreDropdown open><KoreDropdownItem label="A" disabled @click="hecho" /><KoreDropdownItem label="B" href="/b" disabled @click="hecho" /></KoreDropdown>`, () => ({ hecho }));
        await pausa(20);
        const [a, b] = todos('[role=menuitem]');
        a!.click();
        b!.click();
        await pausa();
        expect(hecho).not.toHaveBeenCalled();
        expect(b!.hasAttribute('href')).toBe(false);
        expect(b!.getAttribute('aria-disabled')).toBe('true');
        expect(seVe(q('[role=menu]'))).toBe(true);
    });

    it('las opciones que se marcan siguen abiertas y llevan su estado', async () => {
        const nombre = ref(true);
        plantilla(`<KoreDropdown open><KoreDropdownItem label="Nombre" v-model:checked="nombre" /></KoreDropdown>`, () => ({ nombre }));
        await pausa(20);
        const opcion = q('[role=menuitemcheckbox]');
        expect(opcion.getAttribute('aria-checked')).toBe('true');
        opcion.click();
        await pausa();
        expect(nombre.value).toBe(false);
        expect(opcion.getAttribute('aria-checked')).toBe('false');
        expect(seVe(q('[role=menu]'))).toBe(true);
    });

    it('fuera se cierra, salvo que sea persistente; v-model:open manda y se entera', async () => {
        const abierto = ref(true);
        const persistente = ref(true);
        plantilla(`<KoreDropdown v-model:open="abierto" :persistent="persistente"><KoreDropdownItem label="A" /></KoreDropdown><p id="fuera" />`, () => ({ abierto, persistente }));
        await pausa(20);
        pulsar(q('#fuera'));
        await pausa();
        expect(abierto.value).toBe(true);
        persistente.value = false;
        await nextTick();
        pulsar(q('#fuera'));
        await pausa();
        expect(abierto.value).toBe(false);
        abierto.value = true;
        await pausa(20);
        expect(seVe(q('[role=menu]'))).toBe(true);
    });

    it('sin nada enfocable en el disparador, el botón es el envoltorio', async () => {
        plantilla(`<KoreDropdown><template #trigger><KoreAvatar name="Ana" /></template><KoreDropdownItem label="Salir" /></KoreDropdown>`);
        await nextTick();
        const boton = q('[role=button]');
        expect(boton.tabIndex).toBe(0);
        expect(boton.getAttribute('aria-haspopup')).toBe('menu');
        boton.focus();
        expect(tecla('Enter').defaultPrevented).toBe(true);
        await pausa(20);
        expect(document.activeElement?.textContent?.trim()).toBe('Salir');
        tecla('Tab');
        await pausa();
        expect(document.activeElement).toBe(boton);
    });

    it('deshabilitado no se abre ni con las flechas', async () => {
        plantilla(`<KoreDropdown disabled><KoreDropdownItem label="A" /></KoreDropdown>`);
        const boton = q<HTMLButtonElement>('button');
        expect(boton.disabled).toBe(true);
        tecla('ArrowDown', boton);
        await pausa(20);
        expect(q('[role=menu]')).toBeNull();
    });

    it('Escape cierra el menú y no el modal en el que está', async () => {
        const modal = ref(true);
        plantilla(`<KoreModal v-model:open="modal" title="M"><KoreDropdown><KoreDropdownItem label="A" /></KoreDropdown></KoreModal>`, () => ({ modal }));
        await pausa(40);
        const boton = todos('[role=dialog] button').find((b) => b.hasAttribute('aria-haspopup'))!;
        boton.focus();
        tecla('ArrowDown');
        await pausa(20);
        tecla('Escape');
        await pausa();
        expect(seVe(q('[role=menu]'))).toBe(false);
        expect(modal.value).toBe(true);
    });
});

describe('KorePopover', () => {
    it('es un diálogo con nombre, lleva el foco dentro y lo devuelve', async () => {
        plantilla(`<KorePopover label="Filtros" title="Filtrar"><template #default="{ close }"><input id="campo"><button id="listo" @click="close">Listo</button></template></KorePopover>`);
        const boton = q('button');
        expect(boton.getAttribute('aria-haspopup')).toBe('dialog');
        pulsar(boton);
        await pausa(20);
        const panel = q('[role=dialog]');
        expect(q('#' + CSS.escape(panel.getAttribute('aria-labelledby')!)).textContent).toBe('Filtrar');
        expect(document.activeElement).toBe(q('#campo'));
        q('#listo').click();
        await pausa();
        expect(seVe(panel)).toBe(false);
        expect(document.activeElement).toBe(boton);
    });

    it('un select abierto dentro no lo cierra al elegir ni con Escape', async () => {
        plantilla(`<KorePopover label="Filtros"><KoreSelect label="País" :options="['México', 'Chile']" /></KorePopover>`);
        pulsar(q('button'));
        await pausa(20);
        const panel = q('[role=dialog]');
        pulsar(panel.querySelector('[role=combobox]')!);
        await pausa(20);
        pulsar(q('[role=option]'));
        await pausa(20);
        expect(seVe(panel)).toBe(true);
        tecla('Escape', document.body);
        await pausa();
        expect(seVe(panel)).toBe(false);
    });
});

describe('KoreTooltip', () => {
    beforeEach(() => vi.useFakeTimers());
    const globo = () => q('[aria-hidden=true].kore-fade');

    it('describe el control sin pisar lo que ya tenía, y lo deja como estaba', async () => {
        const texto = ref<string | null>('Guarda el borrador');
        const w = plantilla(`<KoreTooltip :text="texto"><button aria-describedby="otra">G</button></KoreTooltip>`, () => ({ texto }));
        const [otra, mia] = q('button').getAttribute('aria-describedby')!.split(' ');
        expect(otra).toBe('otra');
        expect(document.getElementById(mia!)?.textContent).toBe('Guarda el borrador');
        texto.value = null;
        await nextTick();
        expect(q('button').getAttribute('aria-describedby')).toBe('otra');
        w.unmount();
    });

    it('sale tras la espera, y se va al salir, al pulsar y con Escape', async () => {
        const w = plantilla(`<KoreTooltip text="Guardar"><button>G</button></KoreTooltip>`);
        const raiz = w.element as HTMLElement;
        raiz.dispatchEvent(new MouseEvent('mouseenter'));
        await vi.advanceTimersByTimeAsync(150);
        expect(globo()).toBeNull();
        await vi.advanceTimersByTimeAsync(60);
        expect(seVe(globo())).toBe(true);
        raiz.dispatchEvent(new MouseEvent('mouseleave'));
        await nextTick();
        expect(seVe(globo())).toBe(false);

        for (const cerrar of [() => q('button').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })), () => tecla('Escape', document.body)]) {
            raiz.dispatchEvent(new MouseEvent('mouseenter'));
            await vi.advanceTimersByTimeAsync(250);
            expect(seVe(globo())).toBe(true);
            cerrar();
            await nextTick();
            expect(seVe(globo())).toBe(false);
        }
    });

    it('solo se queda la tecla Escape si el foco está en su control', async () => {
        const w = plantilla(`<KoreTooltip text="Guardar" :delay="0"><button>G</button></KoreTooltip>`);
        w.element.dispatchEvent(new MouseEvent('mouseenter'));
        await vi.advanceTimersByTimeAsync(5);
        expect(tecla('Escape', document.body).defaultPrevented).toBe(false);
        w.element.dispatchEvent(new MouseEvent('mouseenter'));
        await vi.advanceTimersByTimeAsync(5);
        q('button').focus();
        expect(tecla('Escape').defaultPrevented).toBe(true);
        expect(tecla('Escape').defaultPrevented).toBe(false);
    });
});

describe('KoreTab', () => {
    const PESTANAS = `
        <KoreTab v-model="elegida" aria-label="Ajustes">
            <KoreTabItem id="general" label="General" :badge="0">Uno</KoreTabItem>
            <KoreTabItem id="cerrada" label="Cerrada" disabled>Dos</KoreTabItem>
            <KoreTabItem id="avisos" label="Avisos" lazy><input id="campo"></KoreTabItem>
        </KoreTab>`;
    const elegida = () => q('[role=tab][aria-selected=true]');
    const visibles = () => todos('[role=tabpanel]').filter(seVe);

    it('sin elegir abre la primera, y cada pestaña y su panel se apuntan', () => {
        plantilla(PESTANAS, () => ({ elegida: ref(null) }));
        expect(elegida().textContent).toContain('General');
        expect(elegida().textContent).toContain('0');
        expect(visibles()).toHaveLength(1);
        expect(visibles()[0]!.id).toBe(elegida().getAttribute('aria-controls'));
        expect(visibles()[0]!.getAttribute('aria-labelledby')).toBe(elegida().id);
        expect(q('[role=tablist]').getAttribute('aria-label')).toBe('Ajustes');
    });

    it('las flechas eligen, saltan la deshabilitada y dan la vuelta', async () => {
        const modelo = ref<string | null>(null);
        plantilla(PESTANAS, () => ({ elegida: modelo }));
        elegida().focus();
        tecla('ArrowRight');
        await nextTick();
        expect(modelo.value).toBe('avisos');
        expect(document.activeElement).toBe(elegida());
        tecla('ArrowRight');
        await nextTick();
        expect(modelo.value).toBe('general');
        tecla('End');
        await nextTick();
        expect(modelo.value).toBe('avisos');
        expect(todos('[role=tab]').filter((t) => t.tabIndex === 0)).toHaveLength(1);
    });

    it('lazy no pinta hasta abrirse, y después conserva lo escrito', async () => {
        const modelo = ref('general');
        plantilla(PESTANAS, () => ({ elegida: modelo }));
        expect(q('#campo')).toBeNull();
        modelo.value = 'avisos';
        await nextTick();
        q<HTMLInputElement>('#campo').value = 'a medias';
        modelo.value = 'general';
        await nextTick();
        expect(q<HTMLInputElement>('#campo').value).toBe('a medias');
    });

    it('lazy="unmount" lo desmonta al salir', async () => {
        const modelo = ref('a');
        plantilla(`<KoreTab v-model="modelo"><KoreTabItem id="a" label="A" lazy="unmount"><i id="a" /></KoreTabItem><KoreTabItem id="b" label="B" /></KoreTab>`, () => ({ modelo }));
        expect(q('i')).not.toBeNull();
        modelo.value = 'b';
        await nextTick();
        expect(q('i')).toBeNull();
    });

    it('con activación manual las flechas solo mueven el foco', async () => {
        const modelo = ref('a');
        plantilla(`<KoreTab v-model="modelo" activation="manual"><KoreTabItem id="a" label="A" /><KoreTabItem id="b" label="B" /></KoreTab>`, () => ({ modelo }));
        elegida().focus();
        tecla('ArrowRight');
        await nextTick();
        expect(document.activeElement?.textContent).toContain('B');
        expect(modelo.value).toBe('a');
        (document.activeElement as HTMLElement).click();
        expect(modelo.value).toBe('b');
    });

    it('al cerrar la elegida pasa a la de al lado, y avisa', async () => {
        const modelo = ref<string | null>('b');
        const cerrada = vi.fn();
        plantilla(`<KoreTab v-model="modelo" @close="cerrada"><KoreTabItem v-for="id in ['a', 'b', 'c']" :id :key="id" :label="id" closeable /></KoreTab>`, () => ({ modelo, cerrada }));
        elegida().focus();
        tecla('Delete');
        await pausa();
        expect(cerrada).toHaveBeenCalledWith('b');
        expect(modelo.value).toBe('c');
        expect(todos('[role=tab]').map((t) => t.textContent?.trim())).toEqual(['a', 'c']);
        expect(document.activeElement).toBe(elegida());
        q('button[aria-label="Cerrar pestaña: c"]').click();
        await pausa();
        expect(modelo.value).toBe('a');
        // Elegirla desde fuera la recupera.
        modelo.value = 'b';
        await pausa();
        expect(elegida().textContent).toContain('b');
    });

    it('beforeClose puede impedirlo', async () => {
        plantilla(`<KoreTab :before-close="async () => false"><KoreTabItem id="a" label="A" closeable /></KoreTab>`);
        q('button[aria-label="Cerrar pestaña: A"]').click();
        await pausa();
        expect(todos('[role=tab]')).toHaveLength(1);
    });

    it('las pestañas entran, salen y cambian de orden con los datos', async () => {
        const lista = ref([1, 2]);
        const modelo = ref<number>(2);
        plantilla(`<KoreTab v-model="modelo"><KoreTabItem v-for="n in lista" :id="n" :key="n" :label="'T' + n">P{{ n }}</KoreTabItem></KoreTab>`, () => ({ lista, modelo }));
        lista.value = [3, 2, 1];
        await nextTick();
        expect(todos('[role=tab]').map((t) => t.textContent?.trim())).toEqual(['T3', 'T2', 'T1']);
        expect(visibles().map((p) => p.textContent)).toEqual(['P2']);
        lista.value = [3, 1];
        await nextTick();
        expect(visibles().map((p) => p.textContent)).toEqual(['P3']);
    });

    it('el servidor manda la lista entera y la hidratación cuadra', async () => {
        const Pagina = defineComponent({ components: globales, template: PESTANAS, setup: () => ({ elegida: ref('avisos') }) });
        const { html } = await hidratar(Pagina);
        expect(html.match(/role="tab"/g)).toHaveLength(3);
        expect(html).toMatch(/aria-selected="true"[^>]*>(?:<!--.*?-->|\s)*Avisos/);
    });
});

describe('KoreAccordion', () => {
    const ACORDEON = `
        <KoreAccordion v-model="abiertos" :multiple="varios">
            <KoreAccordionItem id="a" title="Uno" open><button id="dentro">x</button></KoreAccordionItem>
            <KoreAccordionItem id="b" title="Dos">Dos</KoreAccordionItem>
            <KoreAccordionItem id="c" title="Tres" disabled>Tres</KoreAccordionItem>
        </KoreAccordion>`;
    const estado = () => todos('[aria-controls]').map((b) => b.getAttribute('aria-expanded'));

    it('uno abierto cada vez, con el id en el v-model', async () => {
        const abiertos = ref();
        plantilla(ACORDEON, () => ({ abiertos, varios: false }));
        expect(estado()).toEqual(['true', 'false', 'false']);
        const [a, b] = todos('[aria-controls]');
        b!.click();
        await nextTick();
        expect(abiertos.value).toBe('b');
        expect(estado()).toEqual(['false', 'true', 'false']);
        expect(q(`[aria-labelledby="${a!.id}"]`).hasAttribute('inert')).toBe(true);
        b!.click();
        await nextTick();
        expect(abiertos.value).toBeNull();
        expect(estado()).toEqual(['false', 'false', 'false']);
    });

    it('con multiple, un array que parte de los que nacen abiertos', async () => {
        const abiertos = ref();
        plantilla(ACORDEON, () => ({ abiertos, varios: true }));
        todos('[aria-controls]')[1]!.click();
        await nextTick();
        expect(abiertos.value).toEqual(['a', 'b']);
        abiertos.value = [];
        await nextTick();
        expect(estado()).toEqual(['false', 'false', 'false']);
    });

    it('los títulos son encabezados del nivel pedido, y suelto funciona solo', async () => {
        plantilla(`<KoreAccordion :heading-level="4"><KoreAccordionItem title="A" /></KoreAccordion><KoreAccordionItem title="Solo">x</KoreAccordionItem>`);
        expect(q('h4').textContent).toContain('A');
        q('h3 button').click();
        await nextTick();
        expect(q('h3 button').getAttribute('aria-expanded')).toBe('true');
    });

    it('el servidor pinta abierto lo que nace abierto', async () => {
        const Pagina = defineComponent({ components: globales, template: ACORDEON, setup: () => ({ abiertos: ref(), varios: false }) });
        const { html } = await hidratar(Pagina);
        expect(html.match(/aria-expanded="(\w+)"/g)).toEqual(['aria-expanded="true"', 'aria-expanded="false"', 'aria-expanded="false"']);
    });
});

describe('KoreStepper', () => {
    const PASOS = `
        <KoreStepper v-model="paso" :linear="lineal" :before-change="antes">
            <KoreStepperItem id="datos" label="Datos">D</KoreStepperItem>
            <KoreStepperItem id="pago" label="Pago" :status="fallo ? 'error' : undefined">P</KoreStepperItem>
            <KoreStepperItem id="extra" label="Extra" disabled>E</KoreStepperItem>
            <KoreStepperItem id="fin" label="Fin">F</KoreStepperItem>
            <template #navigation="{ next, previous, isFirst, isLast, index, total, busy }">
                <button id="atras" :disabled="isFirst" @click="previous">Atrás</button>
                <button id="sigue" :disabled="isLast || busy" @click="next">Sigue</button>
                <span id="donde">{{ index + 1 }}/{{ total }}</span>
            </template>
        </KoreStepper>`;
    const montarPasos = (extra: object = {}) => {
        const paso = ref<string | null>(null);
        plantilla(PASOS, () => ({ paso, lineal: false, antes: undefined, fallo: false, ...extra }));
        return paso;
    };
    const circulos = () => todos('li button');

    it('avanza y retrocede saltando los deshabilitados, y lo cuenta', async () => {
        const paso = montarPasos();
        expect(circulos()[0]!.getAttribute('aria-current')).toBe('step');
        expect(q<HTMLButtonElement>('#atras').disabled).toBe(true);
        q('#sigue').click();
        await pausa();
        expect(paso.value).toBe('pago');
        expect(circulos()[0]!.getAttribute('aria-label')).toBe('Datos, completado');
        q('#sigue').click();
        await pausa();
        expect(paso.value).toBe('fin');
        expect(q('#donde').textContent).toBe('4/4');
        expect(q<HTMLButtonElement>('#sigue').disabled).toBe(true);
        q('#atras').click();
        await pausa();
        expect(paso.value).toBe('pago');
    });

    it('en orden no deja saltar, pero sí volver', async () => {
        const paso = montarPasos({ lineal: true });
        expect(circulos()[3]!.getAttribute('aria-disabled')).toBe('true');
        circulos()[3]!.click();
        await pausa();
        expect(paso.value).toBeNull();
        circulos()[1]!.click();
        await pausa();
        // El deshabilitado no cuenta como un paso que falte.
        circulos()[3]!.click();
        await pausa();
        expect(paso.value).toBe('fin');
        circulos()[0]!.click();
        await pausa();
        expect(paso.value).toBe('datos');
    });

    it('beforeChange espera al servidor y puede impedirlo', async () => {
        let responder!: (v: boolean) => void;
        const antes = vi.fn(() => new Promise<boolean>((r) => (responder = r)));
        const paso = montarPasos({ antes });
        q('#sigue').click();
        await pausa();
        expect(antes).toHaveBeenCalledWith({ to: 'pago', from: 'datos', forward: true });
        expect(q<HTMLButtonElement>('#sigue').disabled).toBe(true);
        circulos()[1]!.click();
        expect(antes).toHaveBeenCalledTimes(1);
        responder(false);
        await pausa();
        expect(paso.value).toBeNull();
        q('#sigue').click();
        await pausa();
        responder(true);
        await pausa();
        expect(paso.value).toBe('pago');
    });

    it('un paso con error lo dice, también siendo el actual', async () => {
        const paso = montarPasos({ fallo: true });
        paso.value = 'pago';
        await nextTick();
        expect(circulos()[1]!.getAttribute('aria-label')).toBe('Pago, con errores');
        expect(circulos()[1]!.getAttribute('aria-current')).toBe('step');
    });

    it('el servidor manda todos los pasos; con skeleton, su silueta', async () => {
        const Pagina = defineComponent({ components: globales, template: PASOS, setup: () => ({ paso: ref('pago'), lineal: false, antes: undefined, fallo: false }) });
        const { html } = await hidratar(Pagina);
        expect(html.match(/<li/g)).toHaveLength(4);
        expect(html).toContain('2/4');
        const w = mount(KoreStepper, { props: { skeleton: 4 }, global: { plugins: [createKoreUi()] } });
        expect(w.find('[aria-busy=true]').exists()).toBe(true);
        expect(w.find('li').exists()).toBe(false);
    });
});

it('una pestaña dentro de otro componente avisa en desarrollo', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Envuelta = defineComponent({ render: () => h(KoreTabItem, { label: 'X' }) });
    montar(KoreTab, { slots: { default: () => h(Envuelta) } });
    expect(aviso.mock.calls.flat().join(' ')).toContain('directamente en el slot');
});
