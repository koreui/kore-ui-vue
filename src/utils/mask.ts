/** Máscaras de texto: `(##) ####-####`. Sin DOM ni Vue. */

export interface KoreMaskToken {
    test: RegExp;
    transform?: (char: string) => string;
}

/** Qué acepta cada carácter de la máscara que no es literal. */
export type KoreMaskTokens = Record<string, RegExp | KoreMaskToken>;

export const MASK_TOKENS: KoreMaskTokens = {
    '#': /\d/,
    A: /[a-z]/i,
    '!': { test: /[a-z]/i, transform: (char) => char.toUpperCase() },
    '*': /[\s\S]/,
};

type Slot = { literal: string } | { literal: null; accepts: (char: string) => boolean; transform: (char: string) => string };

export interface Mask {
    slots: Slot[];
    /** Cuántos caracteres del usuario caben. */
    size: number;
}

export interface Filled {
    mask: Mask;
    /** Solo lo que ha puesto el usuario. */
    raw: string;
    /** Con los literales. Los de después del último carácter no se pintan hasta que hacen falta. */
    text: string;
    /** Por cada carácter de `text`, si es del usuario. */
    own: boolean[];
    /** Cuántos caracteres no han encajado. */
    dropped: number;
    /** Cuántos del usuario había al acabar cada parte. */
    counts: number[];
}

interface Part {
    text: string;
    /** Puede traer literales: lo ha tecleado o pegado alguien, o viene del servidor. */
    loose: boolean;
}

const isPunctuation = (char: string): boolean => !/[\p{L}\p{N}]/u.test(char);

/** `\#` es una almohadilla de verdad. */
export function compileMask(mask: string, tokens: KoreMaskTokens = {}): Mask {
    const known = { ...MASK_TOKENS, ...tokens };
    const slots: Slot[] = [];
    for (let i = 0; i < mask.length; i++) {
        const char = mask[i]!;
        if (char === '\\' && i + 1 < mask.length) {
            slots.push({ literal: mask[++i]! });
            continue;
        }
        const token = Object.hasOwn(known, char) ? known[char]! : null;
        if (!token) {
            slots.push({ literal: char });
            continue;
        }
        const { test, transform } = token instanceof RegExp ? { test: token, transform: undefined } : token;
        // Con la marca `g`, una RegExp recuerda dónde se quedó y falla una vez de cada dos.
        const pattern = new RegExp(test.source, test.flags.replace(/[gy]/g, ''));
        slots.push({ literal: null, accepts: (c) => pattern.test(c), transform: transform ?? ((c) => c) });
    }
    return { slots, size: slots.filter((slot) => slot.literal === null).length };
}

const significant = (text: string): string => text.replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Un número entero puede traer escrito el prefijo de la máscara con otra puntuación:
 * `+525512345678` en `+52 ## #### ####`. Se nota en el `+` o en que sobran cifras.
 */
function withoutPrefix({ slots, size }: Mask, text: string): string {
    const first = slots.findIndex((slot) => slot.literal === null);
    const literals = slots.slice(0, Math.max(0, first)).map((slot) => slot.literal).join('');
    const prefix = significant(literals);
    const written = significant(text);
    if (!prefix || !written.startsWith(prefix)) return text;
    if (written.length <= size && !(literals.includes('+') && text.trimStart().startsWith('+'))) return text;
    let end = 0;
    for (let left = prefix.length; left > 0; end++) if (!isPunctuation(text[end]!)) left--;
    return text.slice(end);
}

function fill(mask: Mask, given: Part[]): Filled {
    const { slots } = mask;
    const whole = given.filter((part) => part.text).length === 1;
    const parts = given.map((part) => (whole && part.loose ? { ...part, text: withoutPrefix(mask, part.text) } : part));
    const own: boolean[] = [];
    const counts: number[] = [];
    let at = 0;
    let raw = '';
    let text = '';
    let pending = '';
    let dropped = 0;

    for (const part of parts) {
        for (let i = 0; i < part.text.length; ) {
            const char = part.text[i]!;
            let end = at;
            let run = '';
            for (let slot = slots[end]; slot && slot.literal !== null; slot = slots[++end]) run += slot.literal;

            // Un literal con cifras («+52 ») solo se da por escrito si está entero:
            // en «5512…» el primer 5 es del número.
            if (run && part.loose && part.text.startsWith(run, i)) {
                pending += run;
                at = end;
                i += run.length;
                continue;
            }
            i++;
            if (run.includes(char) && part.loose && isPunctuation(char)) continue;

            const slot = slots[end];
            if (!slot || slot.literal !== null || !slot.accepts(char)) {
                if (!part.loose || !isPunctuation(char)) dropped++;
                continue;
            }
            pending += run;
            text += pending + slot.transform(char);
            for (let n = 0; n < pending.length; n++) own.push(false);
            own.push(true);
            raw += slot.transform(char);
            pending = '';
            at = end + 1;
        }
        counts.push(raw.length);
    }
    return { mask, raw, text, own, dropped, counts };
}

/** La primera máscara, de la más corta a la más larga, en la que encaja todo; si no, en la que se pierde menos. */
function best(masks: Mask[], parts: Part[]): Filled {
    const sorted = [...masks].sort((a, b) => a.size - b.size);
    let chosen: Filled | null = null;
    for (const mask of sorted) {
        const filled = fill(mask, parts);
        if (filled.dropped === 0) return filled;
        if (!chosen || filled.dropped < chosen.dropped) chosen = filled;
    }
    return chosen ?? fill({ slots: [], size: 0 }, parts);
}

export const applyMask = (masks: Mask[], value: string): Filled => best(masks, [{ text: value, loose: true }]);

export const isComplete = (filled: Filled): boolean => filled.mask.size > 0 && filled.raw.length === filled.mask.size;

const ownIn = (filled: Filled, from: number, to?: number): string =>
    [...filled.text.slice(from, to)].filter((_, i) => filled.own[from + i]).join('');

/**
 * Lo que queda tras una edición. `value` y `cursor` son los del campo una vez que el
 * navegador ha escrito, borrado o pegado; lo que no ha cambiado se sabe por `before`.
 */
export function editMask(masks: Mask[], before: Filled, value: string, cursor: number, forward: boolean): { filled: Filled; cursor: number } {
    const tailAt = before.text.length - (value.length - cursor);
    const intact = tailAt >= 0 && before.text.slice(tailAt) === value.slice(cursor);

    let kept = 0;
    while (intact && kept < Math.min(cursor, tailAt) && before.text[kept] === value[kept]) kept++;

    const head = intact ? ownIn(before, 0, kept) : '';
    const tail = intact ? ownIn(before, tailAt) : '';
    const whole = head === '' && tail === '';
    const typed = whole ? value : value.slice(kept, cursor);

    const filled = best(masks, [
        { text: head, loose: false },
        { text: typed, loose: true },
        { text: tail, loose: false },
    ]);
    const count = filled.counts[1]!;

    // Escribir en medio de un campo lleno empujaría fuera el final sin que se note.
    if (typed && !whole && filled.raw.length - count < tail.length) {
        return { filled: before, cursor: place(before, head.length, false) };
    }
    return { filled, cursor: place(filled, count, forward || typed !== '') };
}

/** Detrás del carácter `count` del usuario; hacia delante, salta también los literales que siguen. */
function place(filled: Filled, count: number, forward: boolean): number {
    const { own, text } = filled;
    let position = 0;
    for (let left = count; left > 0 && position < text.length; position++) if (own[position]) left--;
    if (!forward) return position;
    while (position < text.length && !own[position]) position++;
    return position;
}

/** `(__) ____-____`. */
export const maskPlaceholder = (mask: Mask, slotChar: string): string =>
    mask.slots.map((slot) => slot.literal ?? slotChar).join('');
