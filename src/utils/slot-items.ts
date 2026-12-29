/**
 * Los hijos de un tipo dentro de un slot. Las pestañas y los pasos pintan su lista a
 * partir de ellos: si cada hijo se apuntara al montarse, el servidor la mandaría vacía.
 */
import { cloneVNode, Comment, Fragment, isVNode, type Component, type FunctionalComponent, type VNode } from 'vue';

export interface SlotItem {
    /** Con lo que se compara: `1` y `'1'` son el mismo. */
    key: string;
    /** El `id` tal como lo escribió quien lo usa. */
    id: string | number;
    props: Record<string, unknown>;
    slots: Record<string, ((props?: unknown) => VNode[]) | undefined>;
}

/** `PatchFlags.KEYED_FRAGMENT` de Vue: lo que sale de un `v-for` con `key`. */
const KEYED = 128;
const hasKeys = (node: VNode): boolean => (((node as { patchFlag?: number }).patchFlag ?? 0) & KEYED) !== 0;

/** El hueco que deja un `v-if` apagado, y no un comentario de la plantilla. */
const isGap = (node: VNode): boolean => node.children === 'v-if' || node.children === '';

/**
 * Sin `id`, a un hijo lo identifica la `key` de su `v-for` o, si no, el sitio que ocupa
 * en el slot. Los huecos de `v-if` cuentan: si no, al ocultar uno los demás cambiarían de
 * `id`. La `key` numérica que el compilador pone a cada `v-if` no dice nada de cuál es.
 */
export function slotItems(nodes: readonly VNode[] | undefined, type: Component): { items: SlotItem[]; nodes: VNode[] } {
    const found: { node: VNode; id: string | number | null; place: string | number }[] = [];

    const walk = (list: readonly unknown[], path: string, isKeyed: boolean): void => {
        let position = 0;
        for (const node of list) {
            if (isVNode(node) && node.type === Comment && !isGap(node)) continue;
            const key = isVNode(node) && (typeof node.key === 'string' || (isKeyed && typeof node.key === 'number')) ? node.key : null;
            const place = path === '' ? position : `${path}.${key ?? position}`;
            position++;
            if (Array.isArray(node)) walk(node, String(place), true);
            else if (!isVNode(node) || node.type === Comment) continue;
            else if (node.type === Fragment && Array.isArray(node.children)) walk(node.children, String(place), hasKeys(node));
            else found.push({ node, id: node.props?.id ?? key, place });
        }
    };
    let list: readonly unknown[] = nodes ?? [];
    let isKeyed = false;
    // Un único `v-for`, o un slot reenviado: el sitio se cuenta dentro.
    for (let only = list[0]; list.length === 1 && isVNode(only) && only.type === Fragment && Array.isArray(only.children); only = list[0]) {
        isKeyed = hasKeys(only);
        list = only.children;
    }
    walk(list, '', isKeyed);

    const items: SlotItem[] = [];
    const taken = new Set(found.filter(({ node, id }) => node.type === type && id !== null).map(({ id }) => String(id)));
    const flat = found.map(({ node, id: own, place }) => {
        if (node.type !== type) return node;
        let id = own ?? place;
        if (own === null) while (taken.has(String(id))) id = `${id}_`;
        taken.add(String(id));
        const slots = node.children && typeof node.children === 'object' && !Array.isArray(node.children) ? node.children : {};
        items.push({ key: String(id), id, props: node.props ?? {}, slots: slots as SlotItem['slots'] });
        return cloneVNode(node, { id, key: String(id) });
    });
    return { items, nodes: flat };
}

/** Una prop booleana leída antes de que Vue la convierta: `<X disabled>` llega como `''`. */
export const isOn = (value: unknown): boolean => value !== undefined && value !== null && value !== false;

/** Pinta nodos ya creados. */
export const NodeOutlet: FunctionalComponent<{ nodes?: VNode[] }> = (props) => props.nodes;
NodeOutlet.props = ['nodes'];
