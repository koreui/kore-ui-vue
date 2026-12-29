/** Escribir el principio de una opción lleva hasta ella; repetir la letra pasa a la siguiente. */
export const plainText = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

export interface Typeahead {
    /** El índice de la opción, o `-1`. */
    (letter: string, texts: readonly string[], at: number): number;
    /** Se está escribiendo: ahí el espacio es una letra más y no pulsa la opción. */
    isActive: () => boolean;
}

export function createTypeahead(): Typeahead {
    let typed = '';
    let last = 0;
    const isActive = (): boolean => typed !== '' && Date.now() - last <= 600;

    const search = (letter: string, texts: readonly string[], at: number): number => {
        typed = isActive() ? typed + letter : letter;
        last = Date.now();
        const isRepeated = [...typed].every((c) => c === typed[0]);
        const text = plainText(isRepeated ? letter : typed);
        const from = Math.max(at + (isRepeated ? 1 : 0), 0);
        const order = [...texts.keys()].map((i) => (i + from) % texts.length);
        return order.find((i) => plainText(texts[i]!).startsWith(text)) ?? -1;
    };
    return Object.assign(search, { isActive });
}
