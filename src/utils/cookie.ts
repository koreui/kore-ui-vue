/**
 * Cookies que escribe el navegador y lee el servidor, para que la página llegue pintada
 * como la dejó el usuario. Portado de kore-ui/resources/js/utils/cookie.js.
 *
 * Laravel cifra las suyas: estas hay que excluirlas, o las descarta sin avisar.
 */
export function readCookie(name: string): string | null {
    if (typeof document === 'undefined') return null;
    const prefix = `${encodeURIComponent(name)}=`;
    const found = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(prefix));
    try {
        return found ? decodeURIComponent(found.slice(prefix.length)) : null;
    } catch {
        return null;
    }
}

export function writeCookie(name: string, value: string): void {
    // `Secure` solo con https: en http el navegador no la guardaría.
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax${secure}`;
}
