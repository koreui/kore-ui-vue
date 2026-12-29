/** Escribir el principio de una opción lleva hasta ella; repetir la letra pasa a la siguiente. */
export const plainText = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** Devuelve una función que da el índice de la opción, o `-1`. */
export function createTypeahead(): (letter: string, texts: readonly string[], at: number) => number {
    let typed = '';
    let last = 0;

    return (letter, texts, at) => {
        typed = Date.now() - last > 600 ? letter : typed + letter;
        last = Date.now();
        const isRepeated = [...typed].every((c) => c === typed[0]);
        const text = plainText(isRepeated ? letter : typed);
        const from = Math.max(at + (isRepeated ? 1 : 0), 0);
        const order = [...texts.keys()].map((i) => (i + from) % texts.length);
        return order.find((i) => plainText(texts[i]!).startsWith(text)) ?? -1;
    };
}
