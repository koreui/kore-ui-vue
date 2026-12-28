import { describe, expect, it } from 'vitest';
import { applyMask, compileMask, editMask, isComplete, maskPlaceholder, type Filled } from '../src/utils/mask';

const tel = [compileMask('(##) ####-####')];

/** Un campo con `|` donde está el cursor. Devuelve el resultado igual, tras teclear o borrar. */
function editar(masks: typeof tel, campo: string, accion: { teclea?: string; borra?: 'atras' | 'delante' }): string {
    const cursor = campo.indexOf('|');
    const texto = campo.replace('|', '');
    const antes: Filled = applyMask(masks, texto);
    expect(antes.text).toBe(texto);
    const atras = accion.borra === 'atras' ? 1 : 0;
    const delante = accion.borra === 'delante' ? 1 : 0;
    const inicio = texto.slice(0, cursor - atras) + (accion.teclea ?? '');
    const { filled, cursor: queda } = editMask(masks, antes, inicio + texto.slice(cursor + delante), inicio.length, accion.borra === 'delante');
    return `${filled.text.slice(0, queda)}|${filled.text.slice(queda)}`;
}

describe('aplicar', () => {
    it.each([
        ['5512345678', '(55) 1234-5678', '5512345678'],
        ['(55) 1234-5678', '(55) 1234-5678', '5512345678'],
        ['55.1234.5678', '(55) 1234-5678', '5512345678'],
        ['55', '(55', '55'],
        ['551', '(55) 1', '551'],
        ['', '', ''],
        ['55123456789', '(55) 1234-5678', '5512345678'],
    ])('«%s»', (entra, texto, crudo) => {
        const filled = applyMask(tel, entra);
        expect([filled.text, filled.raw]).toEqual([texto, crudo]);
    });

    it('un prefijo con cifras no se come las del número', () => {
        const mx = [compileMask('+52 ## #### ####')];
        expect(applyMask(mx, '5212345678').text).toBe('+52 52 1234 5678');
        expect(applyMask(mx, '+52 52 1234 5678').raw).toBe('5212345678');
    });

    it.each([
        ['+52 ## #### ####', '+525512345678', '+52 55 1234 5678'],
        ['+52 ## #### ####', '525512345678', '+52 55 1234 5678'],
        ['+52 ## #### ####', '5255123456', '+52 52 5512 3456'],
        ['+1 (###) ###-####', '+1 212-555-1234', '+1 (212) 555-1234'],
        ['+1 (###) ###-####', '+12125551234', '+1 (212) 555-1234'],
        ['(##) ####', '+5512', '(55) 12'],
    ])('el prefijo escrito con otra puntuación: %s con %s', (mascara, texto, esperado) => {
        expect(applyMask([compileMask(mascara)], texto).text).toBe(esperado);
    });

    it('letras, mayúsculas, cualquiera y literales escapados', () => {
        const filled = applyMask([compileMask('########!')], '12345678z');
        expect([filled.text, filled.raw]).toEqual(['12345678Z', '12345678Z']);
        expect(applyMask([compileMask('AA-**')], 'xy-1ñ').text).toBe('xy-1ñ');
        expect(applyMask([compileMask('\\##')], '7').text).toBe('#7');
    });

    it('con una RegExp global también acepta todos los caracteres', () => {
        expect(applyMask([compileMask('HHHH', { H: /[\da-f]/gi })], 'aB12').text).toBe('aB12');
    });

    it('elige entre varias por longitud y por lo que encaja', () => {
        const dos = [compileMask('(##) ####-####'), compileMask('(##) #####-####')];
        expect(applyMask(dos, '5512345678').text).toBe('(55) 1234-5678');
        expect(applyMask(dos, '55123456789').text).toBe('(55) 12345-6789');
        const placa = [compileMask('####-###'), compileMask('!-####-!!')];
        expect(applyMask(placa, '1234').text).toBe('1234');
        expect(applyMask(placa, 'm1234').text).toBe('M-1234');
    });

    it('completa y marcador', () => {
        expect(isComplete(applyMask(tel, '5512345678'))).toBe(true);
        expect(isComplete(applyMask(tel, '551234567'))).toBe(false);
        expect(maskPlaceholder(tel[0]!, '_')).toBe('(__) ____-____');
    });
});

describe('editar', () => {
    it.each([
        ['|', { teclea: '5' }, '(5|'],
        ['(55|', { teclea: '1' }, '(55) 1|'],
        ['(55|', { teclea: ')' }, '(55|'],
        ['(55|', { teclea: 'x' }, '(55|'],
        ['(55) 1|', { borra: 'atras' }, '(55|'],
        // En medio: el cursor se queda donde se ha escrito.
        ['(55) 1|34', { teclea: '2' }, '(55) 12|34'],
        ['(5|5) 1234', { teclea: '9' }, '(59) |5123-4'],
        // Sobre un literal, la tecla no se queda atascada.
        ['(55) |1234', { borra: 'atras' }, '(55|) 1234'],
        ['(55|) 1234', { borra: 'delante' }, '(55) |1234'],
        ['(55|) 1234', { borra: 'atras' }, '(5|1) 234'],
        // Lleno: no empuja fuera la última cifra.
        ['(55) |1234-5678', { teclea: '9' }, '(55|) 1234-5678'],
        ['(55) 1234-5678|', { teclea: '9' }, '(55) 1234-5678|'],
        // Cifras repetidas.
        ['(11) |11', { teclea: '1' }, '(11) 1|11'],
    ] as const)('%s con %o', (campo, accion, queda) => {
        expect(editar(tel, campo, accion)).toBe(queda);
    });

    it('pegar formateado, entero o sobre lo que había', () => {
        expect(editar(tel, '|', { teclea: '(55) 1234-5678' })).toBe('(55) 1234-5678|');
        expect(editar(tel, '(55|', { teclea: ' 1234-5678' }).replace('|', '')).toBe('(55) 1234-5678');
        const { filled } = editMask(tel, applyMask(tel, '99'), '(55) 1234-5678', 14, false);
        expect(filled.text).toBe('(55) 1234-5678');
    });
});
