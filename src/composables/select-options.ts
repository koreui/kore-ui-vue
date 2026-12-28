/** Los formatos de opciones que admite `KoreSelect`, reducidos a uno, y los tipos que salen de ellos. */

export type KoreSelectValue = string | number | boolean;

/** `{ mx: 'México' }`: valor → etiqueta. Las claves de un objeto siempre son cadenas. */
export type KoreSelectMap = Readonly<Record<string, string | number>>;

/**
 * - `[{ value: 1, label: 'Uno' }]`, con las claves de `optionValue`/`optionLabel`.
 * - `['rojo', 'verde']`: cada elemento es a la vez valor y etiqueta.
 * - `{ mx: 'México' }`.
 */
export type KoreSelectList = readonly (object | KoreSelectValue)[] | KoreSelectMap;

/** Con `grouped`: nombre del grupo → sus opciones, en cualquiera de los formatos. */
export type KoreSelectGroups = Readonly<Record<string, KoreSelectList>>;

export type KoreSelectOptions = KoreSelectList | KoreSelectGroups;

/** Una opción de un objeto `{ valor: etiqueta }`, tal como la reciben los slots. */
export interface KoreSelectEntry {
    value: string;
    label: string;
}

type IsAny<T> = 0 extends 1 & T ? true : false;

type ItemsIn<O> =
    IsAny<O> extends true ? never
    : O extends readonly (infer I)[] ? I
    : O extends KoreSelectMap ? KoreSelectEntry
    : O extends Readonly<Record<string, infer G>> ? ItemsIn<G>
    : never;

/** El tipo de una opción, según `options` y lo que devuelve `async`. Sin datos, `any`. */
export type KoreSelectItem<O, A = never> = [ItemsIn<O> | A] extends [never] ? any : ItemsIn<O> | A;

type ValueOf<I, K extends string> =
    IsAny<I> extends true ? any
    : I extends KoreSelectValue ? I
    : K extends keyof I ? Exclude<I[K], null | undefined>
    : KoreSelectValue;

/** El tipo del v-model: el del valor de las opciones, en lista con `multiple`. */
export type KoreSelectModel<I, K extends string, M extends boolean> = M extends true ? ValueOf<I, K>[] : ValueOf<I, K> | null;

export interface SelectOptionKeys {
    optionLabel: string;
    optionValue: string;
    optionDescription?: string;
    optionImage?: string;
    optionDisabled: string;
}

export interface SelectOption {
    /** Único dentro del select. Forma el id del elemento, que apunta `aria-activedescendant`. */
    id: string;
    /** El valor tal como llegó, con su tipo. */
    value: KoreSelectValue | null;
    /** El valor como cadena. Se compara por aquí: `1` y `'1'` son la misma opción, y `null` es la cadena vacía. */
    key: string;
    label: string;
    description?: string;
    image?: string;
    disabled: boolean;
    group?: string;
    /** La opción como la escribió el consumidor: es lo que reciben los slots y `filter`. */
    raw: unknown;
    /** La etiqueta preparada para buscar. Se calcula en la primera búsqueda. */
    plain?: string;
}

export function normalizeOptions(
    options: KoreSelectOptions | null | undefined,
    keys: SelectOptionKeys,
    grouped = false,
    prefix = 'o',
): SelectOption[] {
    if (!options) return [];

    if (Array.isArray(options)) return options.map((item, i) => normalizeItem(item, keys, `${prefix}${i}`));

    if (grouped) {
        return Object.entries(options as KoreSelectGroups).flatMap(([group, list], i) =>
            normalizeOptions(list, keys, false, `${prefix}${i}-`).map((option) => ({ ...option, group })),
        );
    }

    return Object.entries(options as KoreSelectMap).map(([value, label], i) =>
        createOption(`${prefix}${i}`, value, label, { value, label: String(label) }),
    );
}

export function normalizeItem(item: unknown, keys: SelectOptionKeys, id: string): SelectOption {
    if (typeof item !== 'object' || item === null) return createOption(id, item as KoreSelectValue, item, item);

    const fields = item as Record<string, unknown>;
    const text = (key?: string) => (key && fields[key] != null ? String(fields[key]) : undefined);
    const value = (fields[keys.optionValue] ?? null) as KoreSelectValue | null;
    if (process.env.NODE_ENV !== 'production' && !(keys.optionValue in fields)) {
        console.warn(`[kore-ui] KoreSelect: una opción no tiene la clave «${keys.optionValue}». Revisa optionValue.`);
    }

    return {
        ...createOption(id, value, fields[keys.optionLabel] ?? value, item),
        description: text(keys.optionDescription),
        image: text(keys.optionImage),
        disabled: Boolean(fields[keys.optionDisabled]),
    };
}

/** `null` es «sin valor», igual que la cadena vacía. */
export const keyOf = (value: KoreSelectValue | null): string => (value === null ? '' : String(value));

export function createOption(id: string, value: KoreSelectValue | null, label: unknown, raw: unknown): SelectOption {
    return { id, value, key: keyOf(value), label: String(label ?? ''), disabled: false, raw };
}

/** Junta los grupos repetidos (una página puede continuar el de la anterior) y quita valores repetidos. */
export function mergeOptions(lists: SelectOption[][]): SelectOption[] {
    const seen = new Set<string>();
    const groups = new Map<string | undefined, SelectOption[]>();
    for (const option of lists.flat()) {
        if (seen.has(option.key)) continue;
        seen.add(option.key);
        const group = groups.get(option.group);
        if (group) group.push(option);
        else groups.set(option.group, [option]);
    }
    return [...groups.values()].flat();
}

/** Sin mayúsculas ni acentos: «mexico» encuentra «México». */
export function plainText(text: string): string {
    return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** El valor en un formulario HTML. Laravel valida `1` y `0` como booleanos, pero no `"true"`. */
export function toFormValue(value: KoreSelectValue | null): string {
    return typeof value === 'boolean' ? (value ? '1' : '0') : keyOf(value);
}
