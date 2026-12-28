import { describe, expect, it } from 'vitest';
import {
    addDays,
    addMonths,
    addUnits,
    datePattern,
    editDate,
    formatDate,
    isDateDisabled,
    localToday,
    monthGrid,
    parseDate,
    readTypedDate,
    weekNumber,
} from '../src/utils/date';
import { clampTime, formatTime, parseTime, stepHour, stepMinute } from '../src/utils/time';

describe('leer fechas del servidor', () => {
    it.each([
        ['2026-03-05', { unit: '2026-03-05', time: null }],
        ['2026-03-05 14:30', { unit: '2026-03-05', time: '14:30' }],
        ['2026-03-05T14:30:00.000000Z', { unit: '2026-03-05', time: '14:30' }],
        ['2026-03-05 14:30:59', { unit: '2026-03-05', time: '14:30' }],
        ['2026-02-30', null],
        ['2026-13-01', null],
        ['2026-03', null],
        ['', null],
        [null, null],
        ['mañana', null],
    ])('%s', (texto, esperado) => expect(parseDate(texto)).toEqual(esperado));

    it('un mes o un año aceptan también la fecha entera', () => {
        expect(parseDate('2026-03-05', 'month')?.unit).toBe('2026-03');
        expect(parseDate('2026-03', 'month')?.unit).toBe('2026-03');
        expect(parseDate(2026, 'year')?.unit).toBe('2026');
    });
});

describe('aritmética', () => {
    it('no se salta ni repite un día en un cambio de horario', () => {
        expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
        expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
        expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    });

    it('sumar un mes no se desborda al siguiente', () => {
        expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
        expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
        expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
        expect(addMonths('2026-12', 1)).toBe('2027-01');
        expect(addUnits('2026', -1)).toBe('2025');
    });

    it('semanas ISO en los bordes del año', () => {
        expect(weekNumber('2026-01-01')).toBe(1);
        expect(weekNumber('2027-01-01')).toBe(53);
        expect(weekNumber('2024-12-30')).toBe(1);
        expect(weekNumber('2026-12-28')).toBe(53);
    });

    it('la rejilla tiene seis semanas y empieza en el día pedido', () => {
        const lunes = monthGrid('2026-03', 1);
        expect(lunes).toHaveLength(6);
        expect(lunes[0]![0]).toBe('2026-02-23');
        expect(monthGrid('2026-03', 0)[0]![0]).toBe('2026-03-01');
    });

    it('hoy es el día del usuario, no el de UTC', () => {
        expect(localToday(new Date(2026, 2, 5, 23, 59))).toBe('2026-03-05');
    });
});

describe('fechas que no se pueden elegir', () => {
    it('límites, tramos, días sueltos y función', () => {
        expect(isDateDisabled('2026-03-04', { min: '2026-03-05 09:00' })).toBe(true);
        expect(isDateDisabled('2026-03-05', { min: '2026-03-05 09:00', max: '2026-03-05' })).toBe(false);
        expect(isDateDisabled('2026-03-06', { max: '2026-03-05' })).toBe(true);
        const disabledDates = ['2026-12-25', ['2026-04-01', '2026-04-10']] as const;
        expect(isDateDisabled('2026-12-25', { disabledDates })).toBe(true);
        expect(isDateDisabled('2026-04-10', { disabledDates })).toBe(true);
        expect(isDateDisabled('2026-04-11', { disabledDates })).toBe(false);
        expect(isDateDisabled('2026-04-13', { disabledDates: (dia) => dia.endsWith('13') })).toBe(true);
    });

    it('días de la semana', () => {
        expect(isDateDisabled('2026-03-07', { weekdaysOnly: true })).toBe(true);
        expect(isDateDisabled('2026-03-06', { weekendsOnly: true })).toBe(true);
        expect(isDateDisabled('2026-03-08', { disabledWeekdays: [0] })).toBe(true);
    });

    it('un mes que contiene el límite sí se puede elegir', () => {
        expect(isDateDisabled('2026-03', { min: '2026-03-20' })).toBe(false);
        expect(isDateDisabled('2026-02', { min: '2026-03-20' })).toBe(true);
    });
});

describe('fechas escritas a mano', () => {
    it.each([
        ['5/3/2026', 'es', '2026-03-05'],
        ['05-03-2026', 'es', '2026-03-05'],
        ['05.03.2026', 'es', '2026-03-05'],
        ['05032026', 'es', '2026-03-05'],
        ['3/5/2026', 'en-US', '2026-03-05'],
        ['2026-3-5', 'en-US', '2026-03-05'],
        ['2026-03-05', 'es', '2026-03-05'],
        ['31/02/2026', 'es', null],
        ['5/3/26', 'es', '2026-03-05'],
        ['5/3/85', 'es', '1985-03-05'],
        ['5/3/026', 'es', null],
        ['5/3', 'es', null],
        ['hola', 'es', null],
    ])('%s en %s', (texto, idioma, esperado) => expect(readTypedDate(texto, 'date', idioma)).toBe(esperado));

    it('meses y años', () => {
        expect(readTypedDate('3/2026', 'month', 'es')).toBe('2026-03');
        expect(readTypedDate('2026', 'year', 'es')).toBe('2026');
    });

    it('lo que se enseña para editar se vuelve a leer igual', () => {
        for (const idioma of ['es', 'en-US', 'de', 'ja', 'sv']) {
            for (const [valor, unidad] of [['2026-03-05', 'date'], ['2026-03', 'month'], ['2026', 'year']] as const) {
                expect(readTypedDate(editDate(valor, idioma), unidad, idioma)).toBe(valor);
            }
        }
    });

    it('el patrón sigue el orden del país', () => {
        const letras = { day: 'dd', month: 'mm', year: 'aaaa' };
        expect(datePattern('date', 'es', letras)).toBe('dd/mm/aaaa');
        expect(datePattern('date', 'en-US', letras)).toBe('mm/dd/aaaa');
        expect(datePattern('month', 'es', letras)).toBe('mm/aaaa');
    });

    it('formatos de lectura', () => {
        expect(formatDate('2026-03-05', 'es')).toBe('5 de marzo de 2026');
        expect(formatDate('2026-03-05', 'es', 'short')).toBe('5 mar 2026');
        expect(formatDate('2026-03', 'es')).toBe('marzo de 2026');
    });
});

describe('horas', () => {
    it.each([
        ['9:05', '09:05'],
        ['09:05:30', '09:05'],
        ['0905', '09:05'],
        ['9', '09:00'],
        ['9:05 pm', '21:05'],
        ['12:00 AM', '00:00'],
        ['12 p. m.', '12:00'],
        ['24:00', null],
        ['9:75', null],
        ['13 pm', null],
        ['', null],
    ])('%s', (texto, esperado) => expect(parseTime(texto)).toBe(esperado));

    it('en 12 horas', () => {
        expect(formatTime('00:05', '12')).toBe('12:05 AM');
        expect(formatTime('12:05', '12')).toBe('12:05 PM');
        expect(formatTime('21:05', '12')).toBe('09:05 PM');
    });

    it('la hora da la vuelta y respeta los límites', () => {
        expect(stepHour('23:30', 1, {})).toBe('00:30');
        expect(stepHour('00:30', -1, {})).toBe('23:30');
        expect(stepHour('18:00', 1, { min: '09:30', max: '18:00' })).toBe('09:30');
        expect(stepHour('17:30', 1, { min: '09:30', max: '18:00' })).toBe('18:00');
    });

    it('el minuto va al siguiente múltiplo del paso', () => {
        expect(stepMinute('09:07', 1, { step: 15 })).toBe('09:15');
        expect(stepMinute('09:07', -1, { step: 15 })).toBe('09:00');
        expect(stepMinute('09:45', 1, { step: 15 })).toBe('09:00');
        expect(stepMinute('09:00', -1, { step: 15 })).toBe('09:45');
        expect(stepMinute('09:00', -1, { step: 25 })).toBe('09:50');
        expect(stepMinute('18:00', 1, { step: 15, max: '18:00' })).toBe('18:00');
        expect(clampTime('08:00', { min: '09:30' })).toBe('09:30');
    });
});
