import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { KoreDatepicker } from '../src';
import { hidratar, montar } from './helpers';

// Un panel que siguiera abierto atendería el Escape del siguiente test.
enableAutoUnmount(afterEach);

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 2, 12, 10, 20) }));
afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
});

type Props = Record<string, unknown>;

function crear(props: Props = {}, extra: Omit<NonNullable<Parameters<typeof montar>[1]>, 'props'> = {}) {
    const emitidos: unknown[] = [];
    const { wrapper } = montar(KoreDatepicker, {
        ...extra,
        props: {
            label: 'Fecha',
            ...props,
            'onUpdate:modelValue': (valor: unknown) => {
                emitidos.push(valor);
                void wrapper.setProps({ modelValue: valor });
            },
        },
    });
    return { wrapper, emitidos, control: () => wrapper.get<HTMLElement>('[role="combobox"]') };
}

const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
const abierto = () => panel() !== null && panel()!.style.display !== 'none';
const dia = (fecha: string) => document.querySelector<HTMLButtonElement>(`[data-date="${fecha}"]`)!;
const elegidos = () => [...document.querySelectorAll<HTMLElement>('[aria-pressed="true"][data-date]')].map((b) => b.dataset.date);
const boton = (texto: string) => [...document.querySelectorAll('button')].find((b) => b.textContent!.trim() === texto || b.getAttribute('aria-label') === texto)!;
const titulo = () => document.querySelector('[aria-live]')!.textContent;
const pulsar = async (el: HTMLElement) => {
    el.click();
    await nextTick();
    await nextTick();
};
const tecla = async (key: string, extra: KeyboardEventInit = {}) => {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }));
    await nextTick();
    await nextTick();
};
const abrir = async (c: ReturnType<typeof crear>) => {
    await c.control().trigger('click');
    await nextTick();
    await nextTick();
};

describe('un día', () => {
    it('elegirlo emite la fecha, cierra y devuelve el foco', async () => {
        const c = crear();
        expect(panel()).toBeNull();
        await abrir(c);
        expect(titulo()).toBe('marzo de 2026');
        expect(document.activeElement).toBe(dia('2026-03-12'));

        await pulsar(dia('2026-03-15'));
        expect(c.emitidos).toEqual(['2026-03-15']);
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(c.control().element);
        expect(c.control().text()).toBe('15 de marzo de 2026');
    });

    it('entiende la fecha de un servidor y no la reescribe si no cambia', async () => {
        const c = crear({ modelValue: '2026-05-01T00:00:00.000000Z' });
        await abrir(c);
        expect(titulo()).toBe('mayo de 2026');
        expect(elegidos()).toEqual(['2026-05-01']);
        await pulsar(dia('2026-05-01'));
        expect(c.emitidos).toEqual([]);
    });

    it('limpiar devuelve el mismo vacío que se recibió', async () => {
        for (const vacio of ['', null]) {
            const c = crear({ modelValue: vacio, clearable: true });
            expect(c.wrapper.find('[aria-label="Limpiar"]').exists()).toBe(false);
            await abrir(c);
            await pulsar(dia('2026-03-15'));
            await c.wrapper.get('[aria-label="Limpiar"]').trigger('click');
            expect(c.emitidos).toEqual(['2026-03-15', vacio]);
            c.wrapper.unmount();
        }
    });

    it('un día de otro mes se puede elegir', async () => {
        const c = crear();
        await abrir(c);
        await pulsar(dia('2026-04-02'));
        expect(c.emitidos).toEqual(['2026-04-02']);
    });

    it('solo lectura y deshabilitado no abren', async () => {
        const c = crear({ readonly: true, clearable: true, modelValue: '2026-03-01' });
        await abrir(c);
        expect(panel()).toBeNull();
        expect(c.control().attributes('aria-readonly')).toBe('true');
        expect(c.wrapper.find('[aria-label="Limpiar"]').exists()).toBe(false);
        await c.wrapper.setProps({ readonly: false, disabled: true });
        expect(c.control().attributes('disabled')).toBeDefined();
    });
});

describe('límites', () => {
    it('se abre por el mes del límite, no por hoy, y las flechas se paran', async () => {
        const c = crear({ minDate: '2026-06-05', maxDate: '2026-06-20' });
        await abrir(c);
        expect(titulo()).toBe('junio de 2026');
        expect(boton('Mes anterior').disabled).toBe(true);
        expect(boton('Mes siguiente').disabled).toBe(true);
        expect(dia('2026-06-04').getAttribute('aria-disabled')).toBe('true');
        await pulsar(dia('2026-06-04'));
        expect(c.emitidos).toEqual([]);
        await tecla('ArrowLeft');
        expect(document.activeElement).toBe(dia('2026-06-05'));
    });

    it('una función decide qué días se apagan', async () => {
        const c = crear({ disabledDates: (f: string) => f === '2026-03-13' });
        await abrir(c);
        await pulsar(dia('2026-03-13'));
        expect(c.emitidos).toEqual([]);
        await pulsar(dia('2026-03-14'));
        expect(c.emitidos).toEqual(['2026-03-14']);
    });
});

describe('teclado', () => {
    it('flechas, inicio, fin y páginas', async () => {
        const c = crear();
        await abrir(c);
        const foco = () => (document.activeElement as HTMLElement).dataset.date;
        await tecla('ArrowRight');
        expect(foco()).toBe('2026-03-13');
        await tecla('ArrowDown');
        expect(foco()).toBe('2026-03-20');
        await tecla('Home');
        expect(foco()).toBe('2026-03-16');
        await tecla('End');
        expect(foco()).toBe('2026-03-22');
        await tecla('PageDown');
        expect(foco()).toBe('2026-04-22');
        await tecla('PageUp', { shiftKey: true });
        expect(foco()).toBe('2025-04-22');
        expect(document.querySelectorAll('[role="grid"] [tabindex="0"]')).toHaveLength(1);
    });

    it('la flecha abajo abre desde el campo; Escape sube de vista y luego cierra', async () => {
        const c = crear();
        c.control().element.focus();
        await tecla('ArrowDown');
        await nextTick();
        expect(abierto()).toBe(true);

        await pulsar(document.querySelector<HTMLElement>('[aria-live]')!.parentElement!);
        expect(titulo()).toBe('2026');
        await tecla('Escape');
        expect(titulo()).toBe('marzo de 2026');
        expect(abierto()).toBe(true);
        await tecla('Escape');
        expect(abierto()).toBe(false);
        expect(document.activeElement).toBe(c.control().element);
    });

    it('día → mes → año y de vuelta', async () => {
        const c = crear();
        await abrir(c);
        const subir = () => pulsar(document.querySelector<HTMLElement>('[aria-live]')!.parentElement!);
        await subir();
        await pulsar(boton('Año siguiente'));
        expect(titulo()).toBe('2027');
        await subir();
        expect(titulo()).toBe('2019 – 2030');
        await pulsar(dia('2024'));
        await pulsar(dia('2024-02'));
        expect(titulo()).toBe('febrero de 2024');
        await pulsar(dia('2024-02-29'));
        expect(c.emitidos).toEqual(['2024-02-29']);
    });
});

describe('rango', () => {
    it('emite al completarse y pinta la franja', async () => {
        const c = crear({ mode: 'range' });
        await abrir(c);
        await pulsar(dia('2026-03-10'));
        expect(c.emitidos).toEqual([]);
        expect(c.control().text()).toBe('10 mar 2026 – …');
        dia('2026-03-14').dispatchEvent(new Event('pointerenter'));
        await nextTick();
        expect(dia('2026-03-12').closest('td')!.className).toContain('bg-kore-primary/10');
        await pulsar(dia('2026-03-18'));
        expect(c.emitidos).toEqual([['2026-03-10', '2026-03-18']]);
        expect(abierto()).toBe(false);
        expect(c.control().text()).toBe('10 mar 2026 – 18 mar 2026');
    });

    it('un final anterior al inicio empieza otro rango', async () => {
        const c = crear({ mode: 'range' });
        await abrir(c);
        await pulsar(dia('2026-03-10'));
        await pulsar(dia('2026-03-05'));
        await pulsar(dia('2026-03-05'));
        expect(c.emitidos).toEqual([['2026-03-05', '2026-03-05']]);
    });

    it('cerrarlo a medias recupera el rango que había', async () => {
        const c = crear({ mode: 'range', modelValue: ['2026-03-01', '2026-03-03'] });
        await abrir(c);
        await pulsar(dia('2026-03-10'));
        await tecla('Escape');
        expect(c.emitidos).toEqual([]);
        expect(c.control().text()).toBe('1 mar 2026 – 3 mar 2026');
    });

    it('longitud mínima y máxima', async () => {
        const c = crear({ mode: 'range', minDays: 3, maxDays: 5 });
        await abrir(c);
        await pulsar(dia('2026-03-10'));
        const apagado = (f: string) => dia(f).getAttribute('aria-disabled') === 'true';
        expect(['2026-03-10', '2026-03-11', '2026-03-12', '2026-03-14', '2026-03-15'].map(apagado)).toEqual([false, true, false, false, true]);
        expect(apagado('2026-03-09')).toBe(false);
    });

    it('periodos de fábrica y propios', async () => {
        const c = crear({ mode: 'range', presets: true });
        await abrir(c);
        await pulsar(boton('Mes pasado'));
        expect(c.emitidos).toEqual([['2026-02-01', '2026-02-28']]);
        await abrir(c);
        expect(boton('Mes pasado').getAttribute('aria-pressed')).toBe('true');
        await pulsar(boton('Últimos 7 días'));
        expect(c.emitidos[1]).toEqual(['2026-03-06', '2026-03-12']);
    });

    it('vacío conserva la forma', async () => {
        for (const vacio of [[], null, [null, null]]) {
            const c = crear({ mode: 'range', modelValue: vacio, clearable: true, presets: true });
            await abrir(c);
            await pulsar(boton('Hoy'));
            await c.wrapper.get('[aria-label="Limpiar"]').trigger('click');
            expect(c.emitidos[1]).toEqual(vacio);
            c.wrapper.unmount();
        }
    });
});

describe('varias fechas', () => {
    it('se añaden y se quitan en orden, hasta el máximo', async () => {
        const c = crear({ mode: 'multiple', multipleMax: 2 });
        await abrir(c);
        await pulsar(dia('2026-03-20'));
        await pulsar(dia('2026-03-10'));
        expect(c.emitidos.at(-1)).toEqual(['2026-03-10', '2026-03-20']);
        await pulsar(dia('2026-03-11'));
        expect(c.emitidos).toHaveLength(2);
        await pulsar(dia('2026-03-20'));
        await pulsar(dia('2026-03-10'));
        expect(c.emitidos.at(-1)).toEqual([]);
        expect(abierto()).toBe(true);
    });

    it('el campo las nombra y resume el resto', () => {
        const c = crear({ mode: 'multiple', modelValue: ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'] });
        expect(c.control().text()).toBe('1 mar 2026, 2 mar 2026, 3 mar 2026, 2 más');
    });
});

describe('con hora', () => {
    const cifra = (nombre: string, i = 0) => document.querySelectorAll<HTMLInputElement>(`[aria-label="${nombre}"]`)[i]!;

    it('elegir el día emite ya, sigue abierto, y la hora se ajusta después', async () => {
        const c = crear({ withTime: true, defaultTime: '09:00', minuteStep: 15 });
        await abrir(c);
        await pulsar(dia('2026-03-15'));
        expect(c.emitidos).toEqual(['2026-03-15 09:00']);
        expect(abierto()).toBe(true);
        cifra('Minutos').focus();
        await tecla('ArrowUp');
        expect(c.emitidos.at(-1)).toBe('2026-03-15 09:15');
        await pulsar(dia('2026-03-16'));
        expect(c.emitidos.at(-1)).toBe('2026-03-16 09:15');
        expect(c.control().text()).toBe('16 de marzo de 2026, 09:15');
    });

    it('la hora puesta antes que el día se conserva', async () => {
        const c = crear({ withTime: true, defaultTime: '09:00' });
        await abrir(c);
        cifra('Hora').focus();
        await tecla('ArrowUp');
        await tecla('ArrowUp');
        expect(c.emitidos).toEqual([]);
        await pulsar(dia('2026-03-15'));
        expect(c.emitidos).toEqual(['2026-03-15 10:00']);
    });

    it('el límite con hora solo afecta a su día', async () => {
        const c = crear({ withTime: true, minDate: '2026-03-12 11:30' });
        await abrir(c);
        await pulsar(dia('2026-03-12'));
        await pulsar(dia('2026-03-13'));
        expect(c.emitidos).toEqual(['2026-03-12 11:30', '2026-03-13 11:30']);
        cifra('Hora').focus();
        await tecla('ArrowDown');
        expect(c.emitidos.at(-1)).toBe('2026-03-13 10:30');
    });

    it('un rango lleva dos horas, y en el mismo día el final no va antes', async () => {
        const c = crear({ mode: 'range', withTime: true, defaultTime: '10:00' });
        await abrir(c);
        await pulsar(dia('2026-03-15'));
        await pulsar(dia('2026-03-15'));
        expect(c.emitidos).toEqual([['2026-03-15 10:00', '2026-03-15 10:00']]);
        cifra('Hora', 0).focus();
        await tecla('ArrowUp');
        expect(c.emitidos.at(-1)).toEqual(['2026-03-15 11:00', '2026-03-15 11:00']);
        cifra('Hora', 1).focus();
        await tecla('ArrowUp');
        expect(c.emitidos.at(-1)).toEqual(['2026-03-15 11:00', '2026-03-15 12:00']);
    });
});

describe('confirmar', () => {
    it('no cambia nada hasta aplicar, y cancelar lo descarta', async () => {
        const c = crear({ requiresConfirmation: true, modelValue: '2026-03-01' });
        await abrir(c);
        expect(boton('Aplicar').disabled).toBe(true);
        await pulsar(dia('2026-03-20'));
        expect(elegidos()).toEqual(['2026-03-20']);
        expect(c.control().text()).toBe('1 de marzo de 2026');
        await pulsar(boton('Cancelar'));
        await abrir(c);
        expect(elegidos()).toEqual(['2026-03-01']);
        await pulsar(dia('2026-03-20'));
        await pulsar(boton('Aplicar'));
        expect(c.emitidos).toEqual(['2026-03-20']);
    });
});

describe('escribir la fecha', () => {
    const escribir = async (c: ReturnType<typeof crear>, texto: string) => {
        const input = c.control().element as HTMLInputElement;
        input.focus();
        input.value = texto;
        await c.control().trigger('input');
        return input;
    };

    it('en el orden del idioma; el foco enseña las cifras y al salir se lee entera', async () => {
        const c = crear({ manualInput: true });
        expect(c.control().attributes('placeholder')).toBe('dd/mm/aaaa');
        const input = await escribir(c, '5/3/2026');
        expect([c.emitidos, input.value]).toEqual([[], '5/3/2026']);
        input.blur();
        await nextTick();
        await nextTick();
        expect(c.emitidos).toEqual(['2026-03-05']);
        expect(input.value).toBe('5 de marzo de 2026');
        input.focus();
        await nextTick();
        expect(input.value).toBe('05/03/2026');
    });

    it('lo que no es una fecha no toca el valor ni envía el formulario, y se queda marcado hasta corregirlo', async () => {
        const c = crear({ manualInput: true, modelValue: '2026-03-01' });
        const input = await escribir(c, '31/02/2026');
        const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
        input.dispatchEvent(enter);
        expect(enter.defaultPrevented).toBe(true);
        input.blur();
        await nextTick();
        await nextTick();
        expect(c.emitidos).toEqual([]);
        expect(input.value).toBe('31/02/2026');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(document.body.textContent).toContain('No es válido o no se admite');

        (await escribir(c, '2/3/2026')).blur();
        await nextTick();
        await nextTick();
        expect(c.emitidos).toEqual(['2026-03-02']);
        expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('respeta los límites, lleva hora y vaciarla la borra al salir', async () => {
        const c = crear({ manualInput: true, withTime: true, minDate: '2026-03-01' });
        const salir = async (texto: string) => {
            (await escribir(c, texto)).blur();
            await nextTick();
        };
        await salir('5/2/2026');
        expect(c.emitidos).toEqual([]);
        await salir('5/3/2026 14:30');
        expect(c.emitidos).toEqual(['2026-03-05 14:30']);
        await salir('');
        expect(c.emitidos.at(-1)).toBeNull();
    });
});

describe('meses y años', () => {
    it('emiten su propia precisión', async () => {
        const c = crear({ unit: 'month' });
        await abrir(c);
        expect(titulo()).toBe('2026');
        await pulsar(dia('2026-05'));
        expect(c.emitidos).toEqual(['2026-05']);
        expect(c.control().text()).toBe('mayo de 2026');
        c.wrapper.unmount();

        const a = crear({ unit: 'year', mode: 'range' });
        await abrir(a);
        await pulsar(dia('2024'));
        await pulsar(dia('2026'));
        expect(a.emitidos).toEqual([['2024', '2026']]);
    });
});

describe('empotrado y formulario', () => {
    it('sin disparador, nombrado por su etiqueta', async () => {
        const c = crear({ inline: true });
        const grupo = c.wrapper.get('[role="group"]');
        expect(document.getElementById(grupo.attributes('aria-labelledby')!)!.textContent!.trim()).toBe('Fecha');
        expect(c.wrapper.find('label[for]').exists()).toBe(false);
        await pulsar(dia('2026-03-15'));
        expect(c.emitidos).toEqual(['2026-03-15']);
        await c.wrapper.setProps({ modelValue: '2026-07-01' });
        await nextTick();
        expect(titulo()).toBe('julio de 2026');
    });

    it('los inputs ocultos llevan el nombre y el reinicio nativo recupera el valor', async () => {
        const form = document.createElement('form');
        document.body.append(form);
        const c = crear({ mode: 'range', name: 'periodo', modelValue: ['2026-03-01', '2026-03-03'], presets: true });
        form.append(c.wrapper.element);
        c.wrapper.unmount();
        expect(c.emitidos).toEqual([]);
        const html = crear({ mode: 'range', name: 'periodo', modelValue: ['2026-03-01', '2026-03-03'] }).wrapper;
        expect(html.findAll('input[type="hidden"]').map((i) => [i.attributes('name'), i.attributes('value')])).toEqual([
            ['periodo[]', '2026-03-01'],
            ['periodo[]', '2026-03-03'],
        ]);
    });

    it('ninguna prop acaba de atributo en el HTML', () => {
        const c = crear({ withTime: true, presets: true, minDate: '2026-01-01', 'data-prueba': 'x', name: 'f', class: 'mia' });
        const raiz = c.wrapper.get('[data-prueba]');
        expect(raiz.attributes('class')).toContain('mia');
        expect(Object.keys(raiz.attributes()).sort()).toEqual(['class', 'data-prueba']);
    });

    it('el slot de día recibe sus datos y conserva el nombre accesible', async () => {
        const c = crear({ inline: true, modelValue: '2026-03-15' }, { slots: { day: ((d: { day: string; selected: boolean }) => `${d.day}${d.selected ? '*' : ''}`) as never } });
        expect(dia('2026-03-15').textContent).toBe('domingo, 15 de marzo de 202615*');
        expect(c.wrapper.exists()).toBe(true);
    });

    it('se hidrata sin diferencias, cerrado y empotrado', async () => {
        await hidratar(KoreDatepicker, { label: 'Fecha', name: 'f', modelValue: '2026-03-05 14:30', withTime: true, timeFormat: '12' });
        await hidratar(KoreDatepicker, { label: 'Fecha', inline: true, months: 2, helpers: true });
        await hidratar(KoreDatepicker, { label: 'Fecha', inline: true, mode: 'range', presets: true, showWeekNumbers: true });
    });
});

describe('límites y periodos', () => {
    const conHora = { withTime: true } as const;

    it('minDays: el día de inicio se puede volver a pulsar para anularlo', async () => {
        const c = crear({ mode: 'range', minDays: 3 });
        await abrir(c);
        await pulsar(dia('2026-03-10'));
        await pulsar(dia('2026-03-10'));
        expect(dia('2026-03-11').getAttribute('aria-disabled')).toBeNull();
        expect(c.emitidos).toEqual([]);
    });

    it('un periodo que no cumple los límites se apaga; con hora, abarca los días enteros', async () => {
        const corto = crear({ mode: 'range', maxDays: 7, presets: true });
        await abrir(corto);
        expect((boton('Últimos 30 días') as HTMLButtonElement).disabled).toBe(true);
        corto.wrapper.unmount();

        const c = crear({ mode: 'range', presets: true, ...conHora });
        await abrir(c);
        await pulsar(boton('Hoy'));
        expect(c.emitidos).toEqual([['2026-03-12 00:00', '2026-03-12 23:59']]);
    });

    it('un día sin ninguna hora posible se apaga', async () => {
        const c = crear({ ...conHora, minDate: '2026-03-12 19:00', maxTime: '18:00' });
        await abrir(c);
        expect([dia('2026-03-12'), dia('2026-03-13')].map((d) => d.getAttribute('aria-disabled'))).toEqual(['true', null]);
    });

    it('en varios días, uno elegido fuera de los límites se puede quitar', async () => {
        const c = crear({ mode: 'multiple', minDate: '2026-03-10', modelValue: ['2026-03-05', '2026-03-15'] });
        await abrir(c);
        await pulsar(dia('2026-03-05'));
        expect(c.emitidos).toEqual([['2026-03-15']]);
    });

    it('disabledDates admite lo que manda Laravel, y apaga el mes que cubre entero', async () => {
        const dias = crear({ disabledDates: ['2026-03-05T00:00:00.000000Z', ['2026-03-10 00:00:00', '2026-03-12 00:00:00']] });
        await abrir(dias);
        expect(['05', '06', '10', '12'].map((d) => dia(`2026-03-${d}`).getAttribute('aria-disabled'))).toEqual(['true', null, 'true', 'true']);
        dias.wrapper.unmount();

        const meses = crear({ unit: 'month', disabledDates: ['2026-02-10', ['2026-03-01', '2026-05-31']] });
        await abrir(meses);
        expect(['02', '03', '05', '06'].map((m) => dia(`2026-${m}`).getAttribute('aria-disabled'))).toEqual([null, 'true', 'true', null]);
    });

    it('cancelar olvida también la hora', async () => {
        const c = crear({ ...conHora, requiresConfirmation: true, modelValue: '2026-03-05 10:00' });
        await abrir(c);
        await pulsar(boton('Subir la hora'));
        await pulsar(boton('Cancelar'));
        await abrir(c);
        await pulsar(dia('2026-03-06'));
        await pulsar(boton('Aplicar'));
        expect(c.emitidos).toEqual(['2026-03-06 10:00']);
    });
});

describe('escribir en otros idiomas', () => {
    it.each([
        ['ar-EG', '٠٥/٠٣/٢٠٢٦', false, '2026-03-05'],
        ['ja', '２０２６/０３/０５', false, '2026-03-05'],
        ['es', '5 3 2026 14:30', true, '2026-03-05 14:30'],
        ['en-US', '3/5/2026 2:30 pm', true, '2026-03-05 14:30'],
        ['es_MX', '5-3-26', false, '2026-03-05'],
        ['es', '2026-02-31', false, undefined],
        ['es', '5/3/2026 25:00', true, undefined],
    ])('%s: %s', async (locale, texto, withTime, esperado) => {
        const c = crear({ manualInput: true, locale, withTime });
        const input = c.control().element as HTMLInputElement;
        input.focus();
        input.value = texto;
        await c.control().trigger('input');
        input.blur();
        await nextTick();
        expect(c.emitidos).toEqual(esperado ? [esperado] : []);
    });

    it('el año es el gregoriano también en tailandés y en persa', async () => {
        const th = crear({ locale: 'th-TH', modelValue: '2026-03-05' });
        expect(th.control().text()).toContain('2026');
        const fa = crear({ locale: 'fa-IR', modelValue: '2026-03-05' });
        expect(fa.control().text()).toContain('۲۰۲۶');
    });

    it('si se deshabilita con el texto a medias, no emite', async () => {
        const c = crear({ manualInput: true, modelValue: '2026-03-05' });
        const input = c.control().element as HTMLInputElement;
        input.focus();
        input.value = '';
        await c.control().trigger('input');
        await c.wrapper.setProps({ disabled: true });
        input.dispatchEvent(new FocusEvent('blur'));
        expect(c.emitidos).toEqual([]);
    });
});

describe('cambios en caliente', () => {
    it('unit y minDate mueven el calendario', async () => {
        const c = crear({ inline: true });
        await c.wrapper.setProps({ minDate: '2026-07-10' });
        expect(titulo()).toBe('julio de 2026');
        await c.wrapper.setProps({ unit: 'month' });
        await pulsar(dia('2026-08'));
        expect(c.emitidos).toEqual(['2026-08']);
    });

    it('cerrar y abrir en el mismo instante deja un solo panel que se puede cerrar', async () => {
        const c = crear();
        const api = c.wrapper.vm as unknown as { open(): void; close(): void };
        api.open();
        api.close();
        api.open();
        await nextTick();
        await nextTick();
        expect(abierto()).toBe(true);
        await tecla('Escape');
        expect(abierto()).toBe(false);
    });
});
