/**
 * Saber que se ha cambiado de página, sin depender del router. Lo que se abre
 * desde código vive en el layout: al navegar nadie lo desmonta.
 */
import { onBeforeUnmount, onMounted } from 'vue';

/** Solo la ruta: filtrar o paginar cambia la query y sigue siendo la misma página. */
export const currentPath = (): string => (typeof location === 'undefined' ? '' : location.pathname);

export function onNavigate(callback: () => void): void {
    onMounted(() => {
        // Al volver atrás Inertia recoloca el scroll ANTES de su evento, y con el
        // body fijo no puede: `popstate` llega a tiempo.
        window.addEventListener('popstate', callback);
        document.addEventListener('inertia:navigate', callback);
    });
    onBeforeUnmount(() => {
        window.removeEventListener('popstate', callback);
        document.removeEventListener('inertia:navigate', callback);
    });
}
