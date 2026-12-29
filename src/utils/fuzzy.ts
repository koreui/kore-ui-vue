/** Cuánto se parece lo escrito a una entrada. 0, nada. */
import { plainText } from './typeahead';

function score(pattern: string, text: string): number {
    const at = text.indexOf(pattern);
    if (at === 0) return 100;
    if (at > 0) return /[\s\-_/.]/.test(text[at - 1]!) ? 80 : 60;

    // Las letras en orden, con huecos: cuanto más juntas, mejor.
    let best = 0;
    for (let first = text.indexOf(pattern[0]!); first !== -1; first = text.indexOf(pattern[0]!, first + 1)) {
        let from = first + 1;
        for (const letter of pattern.slice(1)) {
            const next = text.indexOf(letter, from);
            // Desde más adelante tampoco estarán.
            if (next === -1) return best;
            from = next + 1;
        }
        const closeness = pattern.length / (from - first);
        // Más separadas ya no se parecen: «cosa» no es «contraseña».
        if (closeness > 0.4) best = Math.max(best, closeness * 40);
    }
    return best;
}

/** Unas letras sueltas dentro de una descripción larga no son una coincidencia. */
const MINIMUM = 30;

interface Searchable {
    name: string;
    description?: string | null;
    synonyms?: readonly string[] | null;
}

/** El nombre pesa más que los sinónimos, y estos más que la descripción. */
export function fuzzySearch<T extends Searchable>(query: string, items: readonly T[]): T[] {
    const pattern = plainText(query).replace(/\s+/g, ' ').trim();
    if (!pattern) return [...items];
    const words = pattern.split(' ');
    return items
        .map((item) => {
            const pointsOf = (wanted: string): number => Math.max(
                score(wanted, plainText(item.name)) * 3,
                ...(item.synonyms ?? []).map((word) => score(wanted, plainText(word)) * 2),
                score(wanted, plainText(item.description ?? '')),
            );
            const whole = pointsOf(pattern);
            if (words.length === 1) return { item, points: whole };
            // En otro orden, o repartidas entre el nombre y la descripción: tienen que estar todas.
            const each = words.map(pointsOf);
            return { item, points: Math.max(whole, Math.min(...each) >= MINIMUM ? (each.reduce((sum, one) => sum + one, 0) / each.length) * 0.9 : 0) };
        })
        .filter(({ points }) => points >= MINIMUM)
        .sort((a, b) => b.points - a.points)
        .map(({ item }) => item);
}
