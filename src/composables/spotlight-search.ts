/** La búsqueda en el servidor de `KoreSpotlight`: espera, y descarta lo que llegue tarde. */
import { onScopeDispose, shallowRef } from 'vue';
import type { KoreSpotlightItem, KoreSpotlightSearch } from './spotlight';

async function load(source: KoreSpotlightSearch, text: string, signal: AbortSignal): Promise<readonly KoreSpotlightItem[]> {
    let result: unknown;
    if (typeof source === 'function') result = await source(text, signal);
    else {
        const url = new URL(source, location.href);
        url.searchParams.set('search', text);
        const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        result = await response.json();
    }
    const items = Array.isArray(result) ? result : (result as { items?: unknown } | null)?.items;
    return Array.isArray(items) ? items.filter((item) => typeof item?.name === 'string') : [];
}

export function useSpotlightSearch() {
    const items = shallowRef<readonly KoreSpotlightItem[]>([]);
    const isLoading = shallowRef(false);
    const hasFailed = shallowRef(false);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current: AbortController | null = null;

    function cancel(): void {
        clearTimeout(timer);
        current?.abort();
        current = null;
        isLoading.value = hasFailed.value = false;
        items.value = [];
    }

    function request(source: KoreSpotlightSearch, text: string, delay: number): void {
        cancel();
        const mine = (current = new AbortController());
        isLoading.value = true;
        timer = setTimeout(async () => {
            try {
                const found = await load(source, text, mine.signal);
                if (current === mine) items.value = found;
            } catch (error) {
                if (current !== mine) return;
                hasFailed.value = true;
                console.error('[kore-ui] KoreSpotlight no pudo buscar:', error);
            } finally {
                if (current === mine) isLoading.value = false;
            }
        }, delay);
    }

    onScopeDispose(cancel);
    return { items, isLoading, hasFailed, request, cancel };
}
