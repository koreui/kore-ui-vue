/** El mismo `crc32` de PHP, para que un nombre tenga el mismo color en Blade y en Vue. */
export function crc32(text: string): number {
    let crc = -1;
    for (const byte of new TextEncoder().encode(text)) {
        crc ^= byte;
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return ~crc >>> 0;
}
