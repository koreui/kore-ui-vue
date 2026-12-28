/** Colores hexadecimales. Sin DOM ni Vue. */

/** `#abc`, `abc` o `#AABBCC` a `#aabbcc`. `null` si no es un color. */
export function parseHex(value: unknown): string | null {
    const digits = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(String(value ?? '').trim())?.[1]?.toLowerCase();
    if (!digits) return null;
    return `#${digits.length === 3 ? [...digits].map((digit) => digit + digit).join('') : digits}`;
}

/** Si encima se lee mejor el negro que el blanco. */
export function isLight(hex: string): boolean {
    const color = parseHex(hex) ?? '#000000';
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)) as [number, number, number];
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}
