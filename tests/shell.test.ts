import { Mail, Plus, X } from '@lucide/vue';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, ref, shallowRef } from 'vue';
import {
    KoreBreadcrumbs, KoreNavbar, KoreShell, KoreSidebar, KoreSidebarGroup, KoreSidebarItem, KoreSidebarToggle, KoreSpeedDial, KoreThemeSwitch,
    KoreToolbar, useSidebar, useTheme, type KoreOptions, type KoreSidebarControls, type ThemeStore,
} from '../src';
import { parseSidebars } from '../src/composables/shell';
import { isCurrentHref, matchesPath } from '../src/utils/nav-active';
import { hidratar, montar } from './helpers';

const globales = {
    KoreBreadcrumbs, KoreNavbar, KoreShell, KoreSidebar, KoreSidebarGroup, KoreSidebarItem, KoreSidebarToggle, KoreSpeedDial, KoreThemeSwitch, KoreToolbar,
};

const icons = { mail: Mail, plus: Plus, x: X };
const montados: VueWrapper[] = [];
function plantilla(template: string, setup: () => object = () => ({}), kore: KoreOptions = {}) {
    const { wrapper } = montar(defineComponent({ components: globales, template, setup }), { kore: { icons, ...kore } });
    montados.push(wrapper);
    return wrapper;
}

const q = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const tecla = (key: string, el: Element = document.activeElement!): KeyboardEvent => {
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    el.dispatchEvent(evento);
    return evento;
};
const pulsar = (el: Element, detail = 1): void => {
    for (const ahora = Date.now(); Date.now() === ahora; );
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
};
const asentar = async (): Promise<void> => {
    await nextTick();
    await new Promise((r) => setTimeout(r));
    await nextTick();
};

/** Las consultas de medios que escuchan los componentes, con un ancho y un tema de mentira. */
let ancho = 1440;
let sistemaOscuro = false;
let medios: { query: string; oyentes: Set<(e: MediaQueryListEvent) => void> }[] = [];
const casa = (query: string): boolean => {
    const max = query.match(/max-width: ([\d.]+)px/);
    return max ? ancho <= Number(max[1]) : query.includes('dark') && sistemaOscuro;
};
const avisarMedios = (): void => medios.forEach(({ query, oyentes }) => oyentes.forEach((f) => f({ matches: casa(query) } as MediaQueryListEvent)));

const borrarCookies = (): void => document.cookie.split(';').forEach((c) => (document.cookie = `${c.split('=')[0]!.trim()}=; path=/; max-age=0`));

beforeEach(() => {
    ancho = 1440;
    sistemaOscuro = false;
    medios = [];
    vi.stubGlobal('matchMedia', (query: string) => {
        const medio = { query, oyentes: new Set<(e: MediaQueryListEvent) => void>() };
        medios.push(medio);
        return {
            get matches() { return casa(query); },
            addEventListener: (_: string, f: (e: MediaQueryListEvent) => void) => medio.oyentes.add(f),
            removeEventListener: (_: string, f: (e: MediaQueryListEvent) => void) => medio.oyentes.delete(f),
        };
    });
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockImplementation(function (this: HTMLElement) { return this.parentElement; });
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => {
    montados.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = '';
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    borrarCookies();
    localStorage.clear();
    history.replaceState(null, '', '/');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('página actual', () => {
    it.each([
        ['/usuarios', '/usuarios', true], ['/usuarios/', '/usuarios', true], ['/usuarios', '/usuarios?pagina=2', true], ['/usuarios', '/usuarios/5', false],
        ['/lista?tipo=a', '/lista?tipo=a&pagina=2', true], ['/lista?tipo=a', '/lista?tipo=b', false], ['/', '/', true], ['/', '/usuarios', false],
        ['#seccion', '/', false], ['', '/', false], ['mailto:a@b.es', '/', false], ['https://otra.test/usuarios', '/usuarios', false],
    ])('%s en %s: %s', (href, actual, esperado) => expect(isCurrentHref(href, actual)).toBe(esperado));

    it('los patrones', () => {
        expect(matchesPath('/usuarios/*', '/usuarios/5/editar?x=1')).toBe(true);
        expect(matchesPath('/usuarios/*', '/usuarios')).toBe(false);
        expect(matchesPath(['/a', 'usuarios*'], '/usuarios')).toBe(true);
        expect(matchesPath('/a.b', '/axb')).toBe(false);
        const global = /^\/u/g;
        expect([matchesPath(global, '/u'), matchesPath(global, '/u')]).toEqual([true, true]);
        expect(matchesPath((ruta) => ruta.length > 3, '/usuarios')).toBe(true);
        expect(matchesPath('/categorías/*', '/categor%C3%ADas/5')).toBe(true);
        expect(matchesPath('/categor%C3%ADas/*', '/categorías/5')).toBe(true);
        expect(matchesPath((ruta) => ruta === '/año', '/a%C3%B1o')).toBe(true);
        expect(matchesPath('/a', '/%')).toBe(false);
    });
});

describe('la cookie de la barra', () => {
    it.each([
        ['{"main":1,"derecha":0}', [['main', true], ['derecha', false]]], ['%7B%22main%22%3A1%7D', [['main', true]]],
        ['no es json', []], ['[1]', []], ['null', []], ['{"<script>":1}', []], [null, []], ['%', []],
    ])('%s', (texto, esperado) => expect([...parseSidebars(texto)]).toEqual(esperado));
});

const MENU = `
    <KoreShell>
        <template #sidebar>
            <KoreSidebar>
                <KoreSidebarItem label="Inicio" icon="mail" href="/" />
                <KoreSidebarItem label="Usuarios" match="/usuarios*">
                    <KoreSidebarItem label="Lista" href="/usuarios" />
                    <KoreSidebarItem label="Roles" href="/usuarios/roles" />
                </KoreSidebarItem>
                <KoreSidebarGroup label="Ajustes" collapsible collapsed>
                    <KoreSidebarItem label="Cuenta" icon="mail" href="/cuenta" :badge="120" />
                </KoreSidebarGroup>
                <KoreSidebarItem label="Apagada" href="/apagada" disabled />
            </KoreSidebar>
        </template>
        <template #navbar><KoreNavbar /></template>
        <p>Contenido</p>
    </KoreShell>`;
const fila = (texto: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('.kore-sidebar li')].find((li) => li.querySelector('[data-kore-nav]')?.textContent?.includes(texto))!;
const enlace = (texto: string): HTMLElement => fila(texto).querySelector<HTMLElement>('[data-kore-nav]')!;
const barra = (): HTMLElement => q('.kore-sidebar');
const boton = (): HTMLElement => q('header [aria-controls="kore-sidebar-main"]');

describe('KoreSidebar', () => {
    it('marca la página actual, abre su rama y no enlaza lo apagado', async () => {
        history.replaceState(null, '', '/usuarios/roles?x=1');
        plantilla(MENU);
        await asentar();
        expect(enlace('Roles').getAttribute('aria-current')).toBe('page');
        expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
        expect(fila('Usuarios').dataset.koreOpen).toBe('true');
        expect(enlace('Apagada').hasAttribute('href')).toBe(false);
        expect(enlace('Apagada').getAttribute('aria-disabled')).toBe('true');
        expect(enlace('Cuenta').textContent).toContain('99+');
    });

    it('al navegar cambia la marca y abre la rama nueva; la que cerró el usuario se queda cerrada', async () => {
        history.replaceState(null, '', '/usuarios');
        plantilla(MENU);
        await asentar();
        pulsar(enlace('Usuarios'));
        await asentar();
        expect(fila('Usuarios').dataset.koreOpen).toBe('false');
        history.replaceState(null, '', '/usuarios/roles');
        document.dispatchEvent(new CustomEvent('inertia:navigate'));
        await asentar();
        expect(fila('Usuarios').dataset.koreOpen).toBe('false');
        history.replaceState(null, '', '/cuenta');
        document.dispatchEvent(new CustomEvent('inertia:navigate'));
        await asentar();
        expect(enlace('Cuenta').getAttribute('aria-current')).toBe('page');
        expect(enlace('Ajustes').getAttribute('aria-expanded')).toBe('true');
    });

    it('se reduce, lo recuerda en la cookie y el contenido le deja el sitio', async () => {
        plantilla(MENU);
        await asentar();
        const contenido = q('.kore-shell-main');
        expect(contenido.style.getPropertyValue('--kore-left')).toBe('16rem');
        expect(boton().getAttribute('aria-expanded')).toBe('true');
        pulsar(boton());
        await asentar();
        expect(barra().dataset.koreSidebar).toBe('collapsed');
        expect(contenido.style.getPropertyValue('--kore-left')).toBe('4rem');
        expect(boton().getAttribute('aria-expanded')).toBe('false');
        expect(decodeURIComponent(document.cookie)).toContain('kore_sidebar={"main":1}');
    });

    it('guarda sin perder lo de otras barras, y con `persist` apagado no guarda', async () => {
        document.cookie = `kore_sidebar=${encodeURIComponent('{"otra":1}')}; path=/`;
        plantilla('<KoreSidebar /><KoreSidebar id="dos" :persist="false" /><KoreSidebarToggle /><KoreSidebarToggle for="dos" />');
        await asentar();
        pulsar(q('[aria-controls="kore-sidebar-main"]'));
        pulsar(q('[aria-controls="kore-sidebar-dos"]'));
        await asentar();
        expect(q('#kore-sidebar-dos').dataset.koreSidebar).toBe('collapsed');
        expect(parseSidebars(decodeURIComponent(document.cookie.split('kore_sidebar=')[1]!))).toEqual(new Map([['main', true], ['otra', true]]));
    });

    it('en el móvil es un cajón: atrapa el foco, aparta el contenido y Escape lo cierra', async () => {
        ancho = 390;
        plantilla(MENU);
        await asentar();
        expect(barra().hasAttribute('inert')).toBe(true);
        boton().focus();
        pulsar(boton());
        await asentar();
        expect(barra().dataset.open).toBe('true');
        expect(barra().hasAttribute('inert')).toBe(false);
        expect(q('.kore-shell-main').hasAttribute('inert')).toBe(true);
        await vi.waitFor(() => expect(barra().contains(document.activeElement)).toBe(true));
        expect(document.body.style.overflow).toBe('hidden');
        tecla('Escape');
        await asentar();
        expect(barra().dataset.open).toBe('false');
        expect(document.body.style.overflow).toBe('');
        await vi.waitFor(() => expect(document.activeElement).toBe(boton()));
    });

    it('al ensanchar la ventana con el cajón abierto, suelta la página', async () => {
        ancho = 390;
        plantilla(MENU);
        await asentar();
        pulsar(boton());
        await asentar();
        ancho = 1440;
        avisarMedios();
        await asentar();
        expect(document.body.style.overflow).toBe('');
        expect(q('.kore-shell-main').hasAttribute('inert')).toBe(false);
        expect(barra().hasAttribute('inert')).toBe(false);
    });

    it('con el teclado: flechas entre lo que se ve, desplegar y volver a la rama', async () => {
        plantilla(MENU);
        await asentar();
        enlace('Inicio').focus();
        tecla('ArrowDown');
        expect(document.activeElement).toBe(enlace('Usuarios'));
        tecla('ArrowDown');
        expect(document.activeElement).toBe(enlace('Ajustes'));
        tecla('ArrowUp');
        pulsar(enlace('Usuarios'));
        await asentar();
        tecla('ArrowRight');
        expect(document.activeElement).toBe(enlace('Lista'));
        tecla('ArrowLeft');
        expect(document.activeElement).toBe(enlace('Usuarios'));
        tecla('End');
        // La apagada no recibe el foco.
        expect(document.activeElement).toBe(enlace('Ajustes'));
    });

    it('reducida a iconos, el submenú sale flotando y Escape devuelve el foco', async () => {
        plantilla(MENU, undefined, { shell: { sidebar: { collapsed: true } } });
        await asentar();
        const usuarios = enlace('Usuarios');
        usuarios.focus();
        await asentar();
        const submenu = fila('Usuarios').querySelector<HTMLElement>('.kore-sidebar-submenu')!;
        expect(submenu.dataset.flyout).toBe('true');
        expect(usuarios.getAttribute('aria-expanded')).toBe('true');
        enlace('Lista').focus();
        tecla('Escape');
        await asentar();
        expect(submenu.hasAttribute('data-flyout')).toBe(false);
        expect(submenu.getAttribute('style')).toBeNull();
        expect(document.activeElement).toBe(usuarios);
    });

    it('el menú como datos da el mismo resultado, y `items` cambia en caliente', async () => {
        history.replaceState(null, '', '/b');
        const items = ref([{ label: 'A', href: '/a' }, { group: 'Más', items: [{ label: 'B', href: '/b' }] }]);
        const hecho = vi.fn();
        plantilla('<KoreSidebar :items="items" />', () => ({ items }));
        await asentar();
        expect(q('[aria-current="page"]').textContent).toContain('B');
        items.value = [{ label: 'Salir', onClick: hecho } as never];
        await asentar();
        pulsar(q('[data-kore-nav]'));
        expect(hecho).toHaveBeenCalledOnce();
    });

    it('marca la rama aunque la entrada actual vaya dentro de otro componente', async () => {
        history.replaceState(null, '', '/dentro');
        const Envuelta = defineComponent({ render: () => h(KoreSidebarItem, { label: 'Dentro', href: '/dentro' }) });
        plantilla('<KoreSidebar><KoreSidebarItem label="Fuera"><component :is="Envuelta" /></KoreSidebarItem></KoreSidebar>', () => ({ Envuelta }));
        await asentar();
        expect(fila('Fuera').dataset.koreActive).toBe('true');
        expect(fila('Fuera').dataset.koreOpen).toBe('true');
    });

    it('se maneja desde fuera con useSidebar y con v-model:collapsed', async () => {
        const reducida = ref(false);
        let mandos!: KoreSidebarControls;
        const Mandos = defineComponent({ setup: () => ((mandos = useSidebar()), () => null) });
        plantilla('<KoreSidebar v-model:collapsed="reducida" /><component :is="Mandos" />', () => ({ reducida, Mandos }));
        await asentar();
        mandos.collapse();
        await asentar();
        expect([reducida.value, mandos.isCollapsed]).toEqual([true, true]);
        reducida.value = false;
        await asentar();
        expect(mandos.isCollapsed).toBe(false);
    });

    it('al desmontar no deja escuchas ni la página fija', async () => {
        ancho = 390;
        const wrapper = plantilla(MENU);
        await asentar();
        pulsar(boton());
        await asentar();
        montados.splice(0);
        wrapper.unmount();
        expect(document.body.style.overflow).toBe('');
        expect(medios.every(({ oyentes }) => oyentes.size === 0)).toBe(true);
    });

    it('el servidor ya la pinta reducida, con la rama abierta y el hueco justo', async () => {
        const Pagina = defineComponent({ components: globales, template: MENU });
        const { html } = await hidratar(Pagina, {}, {}, { icons, cookies: { kore_sidebar: '{"main":1}' }, currentUrl: () => '/usuarios/roles' });
        expect(html).toContain('data-kore-sidebar="collapsed"');
        expect(html).toContain('--kore-left:4rem');
        expect(html).toMatch(/href="\/usuarios\/roles"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/usuarios\/roles"/);
        expect(html).toContain('data-kore-open="true"');
    });

    it('fuera de su sitio lo dice', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(() => montar(KoreSidebarItem, { props: { label: 'x' } })).toThrow('KoreSidebar');
    });
});

describe('KoreShell y KoreToolbar', () => {
    it('el salto al contenido enfoca el main sin tocar la dirección', async () => {
        Element.prototype.scrollIntoView = vi.fn();
        plantilla('<KoreShell main-id="principal"><p>Hola</p></KoreShell>');
        const antes = location.href;
        pulsar(q('a[href="#principal"]'));
        expect(document.activeElement).toBe(q('main#principal'));
        expect(location.href).toBe(antes);
    });

    it('la barra de herramientas se recorre con flechas, pero no roba las de un campo', () => {
        plantilla('<KoreToolbar aria-label="Acciones"><template #start><button>A</button><input /></template><template #end><button>B</button></template></KoreToolbar>');
        const [a, b] = [...document.querySelectorAll('button')] as HTMLElement[];
        a!.focus();
        tecla('ArrowLeft');
        expect(document.activeElement).toBe(b);
        q('input').focus();
        expect(tecla('ArrowRight').defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(q('input'));
    });
});

describe('la barra, de la revisión', () => {
    const reducida = (): void => void (document.cookie = `kore_sidebar=${encodeURIComponent('{"main":1}')}; path=/`);

    it('reducida en escritorio, el cajón del móvil enseña el menú entero', async () => {
        reducida();
        ancho = 390;
        plantilla(MENU);
        await asentar();
        pulsar(boton());
        await asentar();
        expect(barra().dataset.koreSidebar).toBe('expanded');
    });

    it('el cajón se cierra al pulsar la página actual, y no con Ctrl', async () => {
        ancho = 390;
        plantilla(MENU);
        await asentar();
        pulsar(boton());
        await asentar();
        enlace('Inicio').addEventListener('click', (e) => e.preventDefault());
        enlace('Inicio').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        await asentar();
        expect(barra().dataset.open).toBe('true');
        pulsar(enlace('Inicio'));
        await asentar();
        expect(barra().dataset.open).toBe('false');
        expect(document.body.style.overflow).toBe('');
    });

    it('en iconos, las flechas se saltan los títulos de grupo, que no se ven', async () => {
        reducida();
        plantilla(MENU);
        await asentar();
        enlace('Usuarios').focus();
        tecla('Escape');
        tecla('ArrowDown');
        expect(document.activeElement).toBe(enlace('Cuenta'));
        tecla('ArrowUp');
        expect(document.activeElement).toBe(enlace('Usuarios'));
    });

    it('sin `currentUrl`, una visita con `replace` también cambia la marca', async () => {
        plantilla(MENU);
        await asentar();
        history.replaceState(null, '', '/cuenta');
        document.dispatchEvent(new CustomEvent('inertia:success'));
        await asentar();
        expect(enlace('Cuenta').getAttribute('aria-current')).toBe('page');
    });

    it('un padre con `active: false` no se marca, pero su rama se abre', async () => {
        history.replaceState(null, '', '/hondo');
        plantilla('<KoreSidebar :items="items" />', () => ({ items: [{ label: 'Arriba', items: [{ label: 'Medio', active: false, items: [{ label: 'Hondo', href: '/hondo' }] }] }] }));
        await asentar();
        expect(fila('Arriba').dataset.koreOpen).toBe('true');
        expect(fila('Medio').dataset.koreActive).toBeUndefined();
        expect(enlace('Hondo').getAttribute('aria-current')).toBe('page');
    });

    it('con `rail` el botón no sale en ancho ni guarda nada; sin `collapsible`, una cookie vieja no la reduce', async () => {
        plantilla('<KoreSidebar rail /><KoreSidebarToggle />');
        await asentar();
        const mando = q('[aria-controls="kore-sidebar-main"]');
        expect(mando.className).toMatch(/\b(sm|md|lg|xl):hidden\b/);
        pulsar(mando);
        expect(document.cookie).not.toContain('kore_sidebar');
        montados.splice(0).forEach((w) => w.unmount());
        reducida();
        plantilla('<KoreSidebar :collapsible="false" />');
        await asentar();
        expect(barra().dataset.koreSidebar).toBe('expanded');
    });

    it('`open()` en escritorio no deja un cajón pendiente', async () => {
        let mando!: KoreSidebarControls;
        const Mando = defineComponent({ setup: () => ((mando = useSidebar()), () => null) });
        montados.push(montar(defineComponent({ components: { ...globales, Mando }, template: '<KoreSidebar /><Mando />' }), { kore: { icons } }).wrapper);
        await asentar();
        mando.open();
        ancho = 390;
        avisarMedios();
        await asentar();
        expect(mando.isOpen).toBe(false);
        expect(document.body.style.overflow).toBe('');
    });

    it('guardada con `KeepAlive`, deja de reservar sitio y al volver manda ella', async () => {
        const Con = defineComponent({ components: globales, template: '<KoreSidebar />' });
        const Sin = defineComponent({ template: '<p>nada</p>' });
        const vista = shallowRef<object>(Con);
        plantilla('<KoreShell><KeepAlive><component :is="vista" /></KeepAlive><KoreSidebarToggle /></KoreShell>', () => ({ vista, KeepAlive }));
        await asentar();
        const contenido = q('.kore-shell-main');
        expect(contenido.style.getPropertyValue('--kore-left')).toBe('16rem');
        vista.value = Sin;
        await asentar();
        expect(['', '0px', '0rem']).toContain(contenido.style.getPropertyValue('--kore-left'));
        vista.value = Con;
        await asentar();
        pulsar(q('[aria-controls="kore-sidebar-main"]'));
        await asentar();
        expect(barra().dataset.koreSidebar).toBe('collapsed');
    });
});

describe('KoreBreadcrumbs', () => {
    const items = ['Inicio', 'Tienda', 'Ropa', 'Camisas', 'Azul'].map((label, i) => ({ label, href: `/${i}` }));

    it('la última es la actual y no enlaza; vacía no pinta nada', () => {
        const w = plantilla('<KoreBreadcrumbs :items="items" />', () => ({ items }));
        expect(w.findAll('a')).toHaveLength(4);
        expect(w.get('[aria-current="page"]').text()).toBe('Azul');
        expect(plantilla('<KoreBreadcrumbs :items="[]" />').html()).toBe('<!--v-if-->');
    });

    it('pliega las de en medio, y al desplegar el foco pasa a la primera que aparece', async () => {
        const w = plantilla('<KoreBreadcrumbs :items="items" :max-items="4" />', () => ({ items }));
        expect(w.findAll('[data-kore-crumb]').map((c) => c.text())).toEqual(['Inicio', 'Camisas', 'Azul']);
        await w.get('button').trigger('click');
        await asentar();
        expect(w.findAll('[data-kore-crumb]')).toHaveLength(5);
        expect(document.activeElement?.textContent).toContain('Tienda');
    });

    it('la actual no se pliega aunque esté en medio', () => {
        const w = plantilla('<KoreBreadcrumbs :items="items" :max-items="3" />', () => ({ items: items.map((one, i) => ({ ...one, current: i === 2 })) }));
        expect(w.get('[aria-current="page"]').text()).toBe('Ropa');
    });

    it('los datos para buscadores no pueden cerrar la etiqueta', () => {
        plantilla('<KoreBreadcrumbs :items="items" json-ld="https://tienda.test" />', () => ({ items: [{ label: '</script><b>x', href: '/a' }, { label: 'Fin' }] }));
        const texto = q('script[type="application/ld+json"]').innerHTML;
        expect(texto).not.toContain('</script>');
        const datos = JSON.parse(texto);
        expect(datos.itemListElement[0]).toMatchObject({ position: 1, name: '</script><b>x', item: 'https://tienda.test/a' });
        expect(datos.itemListElement[1]).not.toHaveProperty('item');
    });
});

describe('KoreSpeedDial', () => {
    const DIAL = '<KoreSpeedDial :items="items" />';
    const crear = () => {
        const hecho = vi.fn();
        const items = [{ label: 'Nuevo', icon: 'plus', onClick: () => hecho('nuevo') }, { label: 'Apagado', icon: 'x', disabled: true, onClick: () => hecho('no') }, { label: 'Ir', icon: 'x', href: '/ir' }];
        plantilla(DIAL, () => ({ items }));
        return hecho;
    };

    it('con el teclado: abre en la primera, salta la apagada y Escape devuelve el foco', async () => {
        crear();
        const principal = q('[aria-haspopup="menu"]');
        principal.focus();
        pulsar(principal, 0);
        await asentar();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Nuevo');
        tecla('ArrowUp');
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Ir');
        tecla('Escape');
        await asentar();
        expect(principal.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(principal);
    });

    it('elegir cierra y ejecuta; la apagada no hace nada', async () => {
        const hecho = crear();
        pulsar(q('[aria-haspopup="menu"]'));
        await asentar();
        pulsar(q('[aria-label="Apagado"]'));
        expect(hecho).not.toHaveBeenCalled();
        pulsar(q('[aria-label="Nuevo"]'));
        await asentar();
        expect(hecho.mock.calls).toEqual([['nuevo']]);
        expect(q('[aria-haspopup="menu"]').getAttribute('aria-expanded')).toBe('false');
    });
});

describe('KoreSpeedDial, de la revisión', () => {
    it('abierto de entrada, se cierra con Escape', async () => {
        plantilla('<KoreSpeedDial v-model:open="abierto" :items="[{ label: \'Nuevo\', icon: \'plus\' }]" />', () => ({ abierto: ref(true) }));
        await asentar();
        tecla('Escape', document.body);
        await asentar();
        expect(q('[aria-haspopup="menu"]').getAttribute('aria-expanded')).toBe('false');
    });
});

describe('tema', () => {
    let tema!: ThemeStore;
    const Lector = defineComponent({ setup: () => ((tema = useTheme()), () => null) });
    const oscuro = (): boolean => document.documentElement.classList.contains('dark');

    it('elige, lo guarda donde lo leen la página y el servidor, y avisa', async () => {
        const avisos = vi.fn();
        document.addEventListener('theme-changed', (e) => avisos((e as CustomEvent).detail), { once: true });
        plantilla('<KoreThemeSwitch />');
        await asentar();
        pulsar(q('[role="radio"][aria-label="Oscuro"]'));
        await nextTick();
        expect(oscuro()).toBe(true);
        expect(document.documentElement.dataset.theme).toBe('dark');
        expect(localStorage.getItem('kore-theme')).toBe('dark');
        expect(document.cookie).toContain('kore_theme=dark');
        expect(avisos).toHaveBeenCalledWith({ mode: 'dark', resolved: 'dark' });
    });

    it('sigue al sistema hasta que se elige otra cosa, y a las demás pestañas', async () => {
        plantilla('<component :is="Lector" />', () => ({ Lector }));
        await asentar();
        expect([tema.mode, oscuro()]).toEqual(['system', false]);
        sistemaOscuro = true;
        avisarMedios();
        expect(oscuro()).toBe(true);
        tema.setMode('light');
        avisarMedios();
        expect(oscuro()).toBe(false);
        window.dispatchEvent(new StorageEvent('storage', { key: 'kore-theme', newValue: 'dark' }));
        expect([tema.mode, oscuro()]).toEqual(['dark', true]);
    });

    it('sin usar el tema, la librería no toca la página', async () => {
        document.documentElement.classList.add('dark');
        plantilla('<KoreToolbar />');
        await asentar();
        expect(oscuro()).toBe(true);
        expect(medios).toHaveLength(0);
    });

    it('las flechas recorren los tres modos con una sola parada del tabulador', async () => {
        plantilla('<KoreThemeSwitch />');
        await asentar();
        const parada = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="radio"][tabindex="0"]')];
        expect(parada().map((b) => b.getAttribute('aria-label'))).toEqual(['Sistema']);
        parada()[0]!.focus();
        tecla('ArrowRight');
        await nextTick();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Oscuro');
        expect(tema === undefined || oscuro()).toBe(true);
        expect(parada()).toHaveLength(1);
    });

    it('el servidor pinta lo guardado, e hidrata sin avisos', async () => {
        const { html } = await hidratar(KoreThemeSwitch, { variant: 'toggle' }, {}, { cookies: { kore_theme: 'dark' } });
        expect(html).toContain('aria-checked="true"');
        for (const variant of ['segmented', 'dropdown']) await hidratar(KoreThemeSwitch, { variant });
    });
});
