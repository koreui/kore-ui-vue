import { describe, expect, it } from 'vitest';
import { visitAsync } from '../src/inertia';

describe('visitAsync', () => {
    it('se cumple con el éxito, aunque después llegue onFinish', async () => {
        await expect(visitAsync((c) => (c.onSuccess(), c.onFinish()))).resolves.toBeUndefined();
    });

    it('falla con el primer error de validación, sea texto o lista', async () => {
        await expect(visitAsync((c) => c.onError({ correo: 'Ya existe.' }))).rejects.toThrow('Ya existe.');
        await expect(visitAsync((c) => c.onError({ correo: 'Ya existe.' }))).rejects.toMatchObject({ errors: { correo: 'Ya existe.' } });
        await expect(visitAsync((c) => c.onError({ correo: ['No es válido.', 'Otro'] }))).rejects.toThrow('No es válido.');
    });

    it('falla sin mensaje si termina sin éxito ni errores', async () => {
        await expect(visitAsync((c) => c.onFinish())).rejects.toMatchObject({ message: '' });
    });

    const before = (impedir = false) => {
        const evento = new CustomEvent('inertia:before', { cancelable: true });
        if (impedir) evento.preventDefault();
        document.dispatchEvent(evento);
    };

    it('falla si la visita no llega a empezar', async () => {
        await expect(visitAsync(() => {})).rejects.toMatchObject({ message: '' });
        await expect(visitAsync(() => before(true))).rejects.toMatchObject({ message: '' });
        await expect(visitAsync(async () => {})).rejects.toMatchObject({ message: '' });
        await expect(visitAsync(() => Promise.reject(new Error('antes')))).rejects.toThrow('antes');
    });

    it('espera a una visita instantánea, que empieza más tarde, y a una función asíncrona', async () => {
        await expect(visitAsync((c) => { before(); setTimeout(c.onSuccess, 5); })).resolves.toBeUndefined();
        await expect(visitAsync(async (c) => { await Promise.resolve(); before(); setTimeout(c.onSuccess, 5); })).resolves.toBeUndefined();
        await expect(visitAsync((c) => { c.onStart(); setTimeout(c.onSuccess, 5); })).resolves.toBeUndefined();
    });
});
