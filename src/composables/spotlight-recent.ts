/** Lo último que se abrió desde la búsqueda rápida, en este navegador. */
import type { KoreSpotlightItem } from './spotlight';

// Distinta de la de kore-ui (Livewire): en el mismo dominio, cada una enseñaría entradas de la otra que no puede abrir.
const KEY = 'kore-spotlight-recent';

export interface RecentEntry {
    id: string;
    name: string;
    /** Con una dirección se puede repetir aunque ya no esté en la lista: lo que encontró el servidor. */
    href?: string;
    newTab?: boolean;
}

export function readRecent(): RecentEntry[] {
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        return Array.isArray(saved) ? saved.filter((one) => typeof one?.id === 'string' && typeof one?.name === 'string' && ['string', 'undefined'].includes(typeof one.href)) : [];
    } catch {
        return [];
    }
}

export function addRecent(id: string, item: KoreSpotlightItem, max: number): void {
    const entry: RecentEntry = { id, name: item.name, ...(item.href ? { href: item.href } : {}), ...(item.newTab ? { newTab: true } : {}) };
    try {
        localStorage.setItem(KEY, JSON.stringify([entry, ...readRecent().filter((one) => one.id !== id)].slice(0, max)));
    } catch {
        // Modo privado o almacenamiento lleno: no se recuerda.
    }
}

export function clearRecent(): void {
    try {
        localStorage.removeItem(KEY);
    } catch {
        // Lo mismo.
    }
}
