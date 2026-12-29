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

export function slotItems(nodes: readonly VNode[] | undefined, type: Component): { items: SlotItem[]; nodes: VNode[] } {
    const items: SlotItem[] = [];
    const flat: VNode[] = [];

    const walk = (list: readonly unknown[]): void => {
        for (const node of list) {
            if (Array.isArray(node)) walk(node);
            else if (!isVNode(node) || node.type === Comment) continue;
            else if (node.type === Fragment && Array.isArray(node.children)) walk(node.children);
            else if (node.type !== type) flat.push(node);
            else {
                const props = node.props ?? {};
                const id = (props.id ?? (typeof node.key === 'symbol' ? null : node.key) ?? items.length) as string | number;
                const slots = node.children && typeof node.children === 'object' && !Array.isArray(node.children) ? node.children : {};
                items.push({ key: String(id), id, props, slots: slots as SlotItem['slots'] });
                flat.push(cloneVNode(node, { id, key: String(id) }));
            }
        }
    };
    walk(nodes ?? []);
    return { items, nodes: flat };
}

/** Una prop booleana leída antes de que Vue la convierta: `<X disabled>` llega como `''`. */
export const isOn = (value: unknown): boolean => value !== undefined && value !== null && value !== false;

/** Pinta nodos ya creados. */
export const NodeOutlet: FunctionalComponent<{ nodes?: VNode[] }> = (props) => props.nodes;
NodeOutlet.props = ['nodes'];
