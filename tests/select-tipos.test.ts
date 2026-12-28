/** El tipo del v-model y de los slots sale de las opciones. Lo comprueba `npm run types:check`. */
import { describe, expectTypeOf, it } from 'vitest';
import type { KoreSelectItem, KoreSelectModel } from '../src/composables/select-options';
import { KoreSelect } from '../src';

interface Cliente { id: number; nombre: string; correo?: string }

describe('KoreSelect · tipos', () => {
    it('lista de objetos: el tipo de la clave del valor', () => {
        type Item = KoreSelectItem<readonly Cliente[]>;
        expectTypeOf<Item>().toEqualTypeOf<Cliente>();
        expectTypeOf<KoreSelectModel<Item, 'id', false>>().toEqualTypeOf<number | null>();
        expectTypeOf<KoreSelectModel<Item, 'id', true>>().toEqualTypeOf<number[]>();
        // Una clave opcional no mete undefined en el valor.
        expectTypeOf<KoreSelectModel<Item, 'correo', false>>().toEqualTypeOf<string | null>();
    });

    it('valores sueltos, objeto valor → etiqueta y grupos', () => {
        expectTypeOf<KoreSelectModel<KoreSelectItem<('a' | 'b')[]>, 'value', true>>().toEqualTypeOf<('a' | 'b')[]>();
        expectTypeOf<KoreSelectItem<{ mx: string }>>().toEqualTypeOf<{ value: string; label: string }>();
        expectTypeOf<KoreSelectItem<Record<string, Cliente[]>>>().toEqualTypeOf<Cliente>();
    });

    it('sin opciones, el tipo es el de la función asíncrona; sin nada, any', () => {
        expectTypeOf<KoreSelectItem<never[], Cliente>>().toEqualTypeOf<Cliente>();
        expectTypeOf<KoreSelectItem<never[]>>().toBeAny();
    });

    it('el componente los usa en sus props y sus slots', () => {
        type Props = Parameters<typeof KoreSelect<Cliente[], never, 'id', true>>[0];
        type Slots = NonNullable<Parameters<typeof KoreSelect<Cliente[], never, 'id', true>>[1]>['slots'];

        expectTypeOf<NonNullable<Props['modelValue']>>().toEqualTypeOf<number[]>();
        expectTypeOf<Parameters<NonNullable<Props['filter']>>[0]>().toEqualTypeOf<Cliente>();
        expectTypeOf<Parameters<NonNullable<Slots['option']>>[0]['option']>().toEqualTypeOf<Cliente>();
    });
});
