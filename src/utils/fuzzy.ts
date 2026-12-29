/** Cuánto se parece lo escrito a una entrada. 0, nada. */
import { plainText } from './typeahead';

function score(pattern: string, text: string): number {
    const at = text.indexOf(pattern);
    if (at === 0) return 100;
    if (at > 0) return /[\s\-_/.]/.test(text[at - 1]!) ? 80 : 60;

    // Las letras en orden, con huecos: cuanto más juntas, mejor. Con una sola no dice nada.
    let first = -1;
    let from = 0;
    for (const letter of pattern) {
        const next = text.indexOf(letter, from);
        if (next === -1) return 0;
        if (first === -1) first = next;
        from = next + 1;
    }
    return (pattern.length / (from - first)) * 40;
}

interface Searchable {
    name: string;
    description?: string | null;
    synonyms?: readonly string[] | null;
}

/** El nombre pesa más que los sinónimos, y estos más que la descripción. */
export function fuzzySearch<T extends Searchable>(query: string, items: readonly T[]): T[] {
    const pattern = plainText(query);
    if (!pattern) return [...items];
    return items
        .map((item) => ({
            item,
            points: Math.max(
                score(pattern, plainText(item.name)) * 3,
                ...(item.synonyms ?? []).map((word) => score(pattern, plainText(word)) * 2),
                score(pattern, plainText(item.description ?? '')),
            ),
        }))
        // Unas letras sueltas dentro de una descripción larga no son una coincidencia.
        .filter(({ points }) => points >= 30)
        .sort((a, b) => b.points - a.points)
        .map(({ item }) => item);
}
