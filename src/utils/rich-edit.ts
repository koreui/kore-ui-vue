/**
 * Las operaciones de bloque del editor: títulos, listas, citas, código, alineación y pegado.
 *
 * No usan los comandos del navegador. Medido en Chromium y WebKit: `insertHTML` sobre un
 * párrafo seguido de otro los une y pierde el formato, `formatBlock` no quita una cita con
 * párrafos dentro, y cada motor parte un `<pre>` a su manera. Aquí se trabaja sobre el árbol
 * ya saneado, igual en todos.
 *
 * La selección va dentro del texto, como dos caracteres que no existen en Unicode.
 */
import { ALIGN_CLASS, BLOCK, INLINE, LEAF, decodeEntities, escapeHtml, isElement, tidyRichText, type RichAlign, type RichElement, type RichNode } from './rich-text';

/** No son caracteres: nadie los escribe, y las fuentes de iconos no los usan. */
export const START = '\ufdd0';
export const END = '\ufdd1';
/** Los sitios que se guardan aparte: dónde irá una imagen que se está subiendo. */
export const PLACES = Array.from({ length: 16 }, (_, i) => String.fromCharCode(0xfdd2 + i));
/** El cursor suelto. */
const CARET = START + END;
const SELECTION = /[\ufdd0\ufdd1]/g;
const MARKERS = /[\ufdd0-\ufde1]/g;
export const withoutMarkers = (text: string): string => text.replace(MARKERS, '');

const el = (tag: string, children: RichNode[] = [], attrs: Record<string, string> = {}): RichElement => ({ tag, attrs, children });
const isList = (node: RichNode | undefined): node is RichElement => isElement(node) && (node.tag === 'ul' || node.tag === 'ol');
const isBlock = (node: RichNode): node is RichElement => isElement(node) && BLOCK.has(node.tag);
const inlineOf = (node: RichElement): RichNode[] => node.children.filter((c) => !isBlock(c));
const has = (nodes: readonly RichNode[], text: string): boolean => nodes.some((n) => (typeof n === 'string' ? n.includes(text) : has(n.children, text)));
const textOf = (nodes: readonly RichNode[]): string => nodes.map((n) => (typeof n === 'string' ? n : n.tag === 'br' ? '\n' : textOf(n.children))).join('');
const isBlank = (nodes: readonly RichNode[]): boolean => !withoutMarkers(textOf(nodes)).trim() && !hasImage(nodes);
const hasImage = (nodes: readonly RichNode[]): boolean => nodes.some((n) => isElement(n) && (n.tag === 'img' || hasImage(n.children)));

/** Un bloque con texto directo, y lo que lo contiene desde la raíz. */
interface Leaf {
    node: RichElement;
    parents: RichElement[];
}

function leavesOf(node: RichElement, parents: RichElement[] = []): Leaf[] {
    const inside = [...parents, node];
    return node.children.filter(isBlock).flatMap((child) => {
        const own = LEAF.has(child.tag) || (child.tag === 'li' && !child.children.some((c) => isBlock(c) && !isList(c)));
        return [...(own ? [{ node: child, parents: inside }] : []), ...(LEAF.has(child.tag) ? [] : leavesOf(child, inside))];
    });
}

function selectedLeaves(root: RichElement): Leaf[] {
    const leaves = leavesOf(root);
    const first = leaves.findIndex(({ node }) => has(inlineOf(node), START));
    let last = leaves.findIndex(({ node }) => has(inlineOf(node), END));
    if (first === -1 || last < first) return [];
    // Con triple clic, la selección acaba al principio del bloque siguiente, que no se ha elegido.
    if (last > first && textOf(inlineOf(leaves[last]!.node)).startsWith(END)) last--;
    return leaves.slice(first, last + 1);
}

const parentOf = ({ parents }: Leaf): RichElement => parents[parents.length - 1]!;
const closest = ({ node, parents }: Leaf, tag: string): RichElement | undefined => [...parents, node].findLast((p) => p.tag === tag);

const replace = (parent: RichElement, child: RichNode, ...nodes: RichNode[]): void => void parent.children.splice(parent.children.indexOf(child), 1, ...nodes);

/** Saca `child` de su contenedor, que queda partido en dos. */
function unwrap(holder: RichElement, container: RichElement, child: RichElement, ...nodes: RichNode[]): void {
    const at = container.children.indexOf(child);
    const part = (children: RichNode[], attrs = container.attrs): RichElement[] => (children.length ? [{ ...container, attrs, children }] : []);
    const { start: _, ...rest } = container.attrs;
    replace(holder, container, ...part(container.children.slice(0, at)), ...nodes, ...part(container.children.slice(at + 1), rest));
}

/** Un elemento de lista, como párrafo y lo que llevara anidado. */
const itemBlocks = (item: RichElement): [RichElement, ...RichElement[]] => [el('p', inlineOf(item), item.attrs), ...item.children.filter(isBlock)];

/** Un nivel menos. `false` si ya no está en una lista. */
function outdentItem(root: RichElement, item: RichElement): boolean {
    const path = pathTo(root, item);
    const list = path.at(-1);
    const holder = path.at(-2);
    if (!isList(list) || !holder) return false;
    if (holder.tag !== 'li') {
        unwrap(holder, list, item, ...itemBlocks(item));
        return true;
    }
    const at = list.children.indexOf(item);
    const after = list.children.splice(at).slice(1);
    // Los que iban detrás siguen un nivel por dentro, ahora de este.
    if (after.length) item.children.push(el(list.tag, after));
    if (!list.children.length) replace(holder, list);
    const outer = path.at(-3)!;
    outer.children.splice(outer.children.indexOf(holder) + 1, 0, item);
    return true;
}

function pathTo(from: RichElement, target: RichElement): RichElement[] {
    for (const child of from.children) {
        if (child === target) return [from];
        if (!isBlock(child)) continue;
        const path = pathTo(child, target);
        if (path.length) return [from, ...path];
    }
    return [];
}

/** Fuera de todas las listas en las que esté. */
function liftItem(root: RichElement, item: RichElement): RichElement {
    while (pathTo(root, item).at(-2)?.tag === 'li') outdentItem(root, item);
    const path = pathTo(root, item);
    const blocks = itemBlocks(item);
    unwrap(path.at(-2)!, path.at(-1)!, item, ...blocks);
    return blocks[0];
}

/** Los elegidos cuyo elemento padre no lo está también: mover el padre ya los mueve. */
const topItems = (root: RichElement): RichElement[] => {
    const items = selectedLeaves(root).filter(({ node }) => node.tag === 'li' || parentOfItem(root, node));
    const nodes = items.map(({ node }) => (node.tag === 'li' ? node : parentOfItem(root, node)!));
    return [...new Set(nodes)].filter((node) => !pathTo(root, node).some((p) => nodes.includes(p)));
};
const parentOfItem = (root: RichElement, node: RichElement): RichElement | undefined => pathTo(root, node).findLast((p) => p.tag === 'li');

// ── Texto ───────────────────────────────────────────────────────────────────

/** Dentro del código no hay etiquetas, y un salto es un salto. */
const toCode = (nodes: readonly RichNode[]): RichNode[] => [textOf(nodes)];
const fromCode = (nodes: readonly RichNode[]): RichNode[] =>
    textOf(nodes).split('\n').flatMap((line, i): RichNode[] => (i ? [el('br'), line] : [line]));

/** Parte el contenido de un bloque por el cursor. Las marcas no quedan en ningún lado. */
function splitAtCaret(nodes: readonly RichNode[]): [RichNode[], RichNode[]] {
    const left: RichNode[] = [];
    const right: RichNode[] = [];
    let found = false;
    for (const node of nodes) {
        if (found) right.push(node);
        else if (typeof node === 'string') {
            const at = node.indexOf(START);
            if (at === -1) left.push(node);
            else {
                found = true;
                left.push(node.slice(0, at));
                right.push(node.slice(at).replace(SELECTION, ''));
            }
        } else if (has(node.children, START)) {
            found = true;
            const [before, after] = splitAtCaret(node.children);
            left.push({ ...node, children: before });
            right.push({ ...node, children: after });
        } else left.push(node);
    }
    return [left, right];
}

// ── Operaciones ─────────────────────────────────────────────────────────────

export type RichOperation = (root: RichElement) => boolean;

/** Aplica una operación. `null` si no cambia nada. */
export function editRichText(nodes: RichNode[], operation: RichOperation): RichNode[] | null {
    const root = el('', nodes);
    return operation(root) ? tidyRichText(root.children) : null;
}

/** Una detrás de otra, en un solo paso de deshacer. */
export const inOrder =
    (...operations: RichOperation[]): RichOperation =>
    (root) =>
        operations.map((operation) => operation(root)).some(Boolean);

/** La primera que haga algo. */
export const firstOf =
    (...operations: RichOperation[]): RichOperation =>
    (root) =>
        operations.some((operation) => operation(root));

/** Quita de unos nodos lo elegido y deja el cursor donde empezaba. `inside`: la selección viene de antes. */
function cutSelected(nodes: readonly RichNode[], inside: boolean): { nodes: RichNode[]; inside: boolean } {
    const out: RichNode[] = [];
    for (const node of nodes) {
        if (typeof node === 'string') {
            const [start, end] = [node.indexOf(START), node.indexOf(END)];
            // Los sitios guardados se quedan, aunque lo de alrededor se borre.
            const places = (text: string): string => text.replace(/[^\ufdd2-\ufde1]/g, '');
            const head = inside ? '' : start === -1 ? node : node.slice(0, start);
            const tail = end === -1 ? '' : node.slice(end + 1);
            const middle = places(node.slice(inside ? 0 : start === -1 ? node.length : start, end === -1 ? undefined : end));
            out.push(head + (start === -1 ? '' : CARET) + middle + tail);
            inside = end === -1 && (inside || start !== -1);
        } else {
            const was = inside;
            const cut = cutSelected(node.children, inside);
            inside = cut.inside;
            if (cut.nodes.some((n) => n !== '') || !was) out.push({ ...node, children: cut.nodes });
        }
    }
    return { nodes: out, inside };
}

/**
 * Borra lo elegido y une lo que queda en el primer bloque. El navegador lo hace, pero al
 * unir un título y un párrafo mete estilos para que se sigan viendo distintos.
 */
export const deleteSelected: RichOperation = (root) => {
    const leaves = leavesOf(root);
    const first = leaves.findIndex(({ node }) => has(inlineOf(node), START));
    const last = leaves.findIndex(({ node }) => has(inlineOf(node), END));
    if (first === -1 || last < first) return false;
    const { node } = leaves[first]!;
    const inline = inlineOf(node);
    if (textOf(inline).includes(CARET)) return false;

    const own = node.children.filter(isBlock);
    if (first === last) {
        node.children = [...cutSelected(inline, false).nodes, ...own];
        return true;
    }
    const end = leaves[last]!.node;
    // Con triple clic la selección llega al principio del bloque siguiente, que no se ha elegido.
    const untouched = textOf(inline).startsWith(START) && textOf(inlineOf(end)).startsWith(END);
    const rest = cutSelected(inlineOf(end), true).nodes;
    const tail = end.tag === 'pre' && node.tag !== 'pre' ? fromCode(rest) : rest;
    const joined = [...cutSelected(inline, false).nodes, ...(untouched ? [] : tail)];
    if (untouched) end.children = [...rest, ...end.children.filter(isBlock)];
    node.children = [...(node.tag === 'pre' ? toCode(joined) : joined), ...own];
    for (const { node: gone } of leaves.slice(first + 1, untouched ? last : last + 1).reverse()) removeLeaf(root, gone);
    return true;
};

/** Quita un bloque, y lo que lo contenía si se queda sin nada. Lo que un elemento de lista llevara dentro sube a su sitio. */
function removeLeaf(root: RichElement, node: RichElement): void {
    const path = pathTo(root, node);
    // Ya se fue con el que lo contenía.
    if (!path.length) return;
    const inner = node.children.filter(isBlock).flatMap((n) => (isList(n) ? n.children : [n]));
    replace(path.at(-1)!, node, ...inner);
    for (let i = path.length - 1; i > 0; i--) if (!path[i]!.children.some((c) => c !== '')) replace(path[i - 1]!, path[i]!);
}

/** Borrarlo todo deja un párrafo, no un título o una lista vacíos. */
export const plainIfEmpty: RichOperation = (root) => {
    if (!isBlank(root.children)) return false;
    root.children = [el('p', [CARET])];
    return true;
};

/** Cambia el cursor por otra cosa, sin salir del formato en el que está. */
function atCaret(nodes: readonly RichNode[], mark: string, content: RichNode[]): RichNode[] {
    return nodes.flatMap((node): RichNode[] => {
        if (typeof node !== 'string') return [{ ...node, children: atCaret(node.children, mark, content) }];
        const at = node.indexOf(mark);
        return at === -1 ? [node] : [node.slice(0, at), ...content, node.slice(at + mark.length)];
    });
}

/** Escribe texto tal cual, también dentro del código. */
export const typeText =
    (text: string): RichOperation =>
    (root) => {
        const leaf = selectedLeaves(root)[0];
        if (!leaf) return false;
        leaf.node.children = atCaret(leaf.node.children, CARET, [escapeHtml(text) + CARET]);
        return true;
    };

/** Con un formato que aún no rodea nada, y el cursor dentro para seguir. */
export const typeMarked =
    (tag: string, text: string): RichOperation =>
    (root) => {
        const leaf = selectedLeaves(root)[0];
        if (!leaf || leaf.node.tag === 'pre') return false;
        leaf.node.children = atCaret(leaf.node.children, CARET, [el(tag, [escapeHtml(text) + CARET])]);
        return true;
    };

/** Intro: lo que hay tras el cursor pasa a otro bloque. */
export const splitBlock: RichOperation = (root) => {
    const leaf = selectedLeaves(root)[0];
    if (!leaf) return false;
    const { node } = leaf;
    const own = node.children.filter(isBlock);
    const [left, right] = splitAtCaret(inlineOf(node));
    // Tras un título se escribe texto.
    const tag = node.tag !== 'li' && isBlank(right) ? 'p' : node.tag;
    node.children = left;
    replace(parentOf(leaf), node, node, el(tag, [CARET, ...right, ...own], node.attrs));
    return true;
};

/** Pone algo en un sitio guardado, sin tocar el cursor. El sitio queda detrás. */
export const insertAt =
    (place: string, content: RichNode[]): RichOperation =>
    (root) => {
        const leaf = leavesOf(root).find(({ node }) => has(inlineOf(node), place));
        if (!leaf) return false;
        const { node } = leaf;
        if (node.tag === 'pre') {
            node.children = atCaret(node.children, place, []);
            replace(parentOf(leaf), node, node, el('p', [...content, place]));
            return true;
        }
        // Si el cursor sigue ahí, se queda detrás de lo que llega.
        const here = CARET + place;
        const mark = textOf(node.children).includes(here) ? here : place;
        node.children = atCaret(node.children, mark, [...content, mark]);
        return true;
    };

/** Al final de todo, si el sitio guardado ya no existe. */
export const append =
    (content: RichNode[]): RichOperation =>
    (root) => {
        const leaf = leavesOf(root).at(-1);
        if (!leaf || leaf.node.tag === 'pre') root.children.push(el('p', content));
        else leaf.node.children = [...inlineOf(leaf.node), ...content, ...leaf.node.children.filter(isBlock)];
        return true;
    };

/** Título o código; pulsarlo otra vez devuelve a párrafo. */
export const toggleBlock =
    (tag: 'h2' | 'h3' | 'pre'): RichOperation =>
    (root) => {
        const target = selectedLeaves(root).every(({ node }) => node.tag === tag) ? 'p' : tag;
        return setBlock(target)(root);
    };

export const setBlock =
    (tag: 'p' | 'h2' | 'h3' | 'pre'): RichOperation =>
    (root) => {
        const selected = selectedLeaves(root).map(({ node }) => (node.tag === 'li' ? liftItem(root, node) : node));
        for (const node of selected) {
            if (node.tag === 'pre' && tag !== 'pre') node.children = fromCode(node.children);
            if (node.tag !== 'pre' && tag === 'pre') {
                node.children = toCode(node.children);
                node.attrs = {};
            }
            node.tag = tag;
        }
        // Varios párrafos elegidos son un solo bloque de código.
        if (tag === 'pre') {
            for (let i = selected.length - 1; i > 0; i--) {
                const parent = pathTo(root, selected[i]!).at(-1)!;
                const before = selected[i - 1]!;
                if (parent.children[parent.children.indexOf(selected[i]!) - 1] !== before) continue;
                before.children = [`${textOf(before.children)}\n${textOf(selected[i]!.children)}`];
                replace(parent, selected[i]!);
            }
        }
        return selected.length > 0;
    };

export const toggleList =
    (tag: 'ul' | 'ol'): RichOperation =>
    (root) => {
        const selected = selectedLeaves(root);
        const listOf = (leaf: Leaf): RichElement | undefined => leaf.parents.findLast(isList);
        if (!selected.length) return false;
        if (selected.every((leaf) => listOf(leaf)?.tag === tag)) {
            for (const { node } of selected) if (node.tag === 'li') liftItem(root, node);
            return true;
        }
        const fresh = new Set<RichElement>();
        for (const leaf of selected) {
            const list = listOf(leaf);
            if (list) {
                list.tag = tag;
                list.attrs = {};
            }
            else {
                const { node } = leaf;
                const made = el(tag, [el('li', node.tag === 'pre' ? fromCode(node.children) : node.children, node.attrs)]);
                replace(parentOf(leaf), node, made);
                fresh.add(made);
            }
        }
        // Se une a la lista de al lado, como si se hubiera seguido escribiendo en ella.
        const join = (parent: RichElement): void => {
            for (let i = parent.children.length - 1; i > 0; i--) {
                const [before, node] = [parent.children[i - 1], parent.children[i]];
                if (!isList(before) || !isList(node) || before.tag !== node.tag || !(fresh.has(before) || fresh.has(node))) continue;
                before.children.push(...node.children);
                fresh.add(before);
                parent.children.splice(i, 1);
            }
            parent.children.filter(isBlock).forEach(join);
        };
        join(root);
        return true;
    };

export const toggleQuote: RichOperation = (root) => {
    const selected = selectedLeaves(root);
    if (!selected.length) return false;
    if (selected.every((leaf) => closest(leaf, 'blockquote'))) {
        const lifted = new Set<RichElement>();
        for (const { node } of selected) {
            const path = [...pathTo(root, node), node];
            const at = path.findLastIndex((p) => p.tag === 'blockquote');
            const child = path[at + 1]!;
            if (at < 1 || lifted.has(child)) continue;
            lifted.add(child);
            unwrap(path[at - 1]!, path[at]!, child, child);
        }
        return true;
    }
    const tops = [...new Set(selected.map(({ node, parents }) => parents[1] ?? node))];
    const at = root.children.indexOf(tops[0]!);
    root.children.splice(at, tops.length, el('blockquote', tops.flatMap((t) => (t.tag === 'blockquote' ? t.children : [t]))));
    return true;
};

export const indentList: RichOperation = (root) => {
    let changed = false;
    for (const item of topItems(root)) {
        const list = pathTo(root, item).at(-1)!;
        const previous = list.children[list.children.indexOf(item) - 1] as RichElement | undefined;
        if (!previous) continue;
        list.children.splice(list.children.indexOf(item), 1);
        const nested = previous.children.at(-1);
        if (isList(nested)) nested.children.push(item);
        else previous.children.push(el(list.tag, [item]));
        changed = true;
    }
    return changed;
};

export const outdentList: RichOperation = (root) => {
    // Del último al primero: cada uno se lleva por dentro a los que le siguen.
    const items = topItems(root).reverse();
    items.forEach((item) => outdentItem(root, item));
    return items.length > 0;
};

export const alignBlock =
    (align: RichAlign, natural: RichAlign = 'left'): RichOperation =>
    (root) => {
        const selected = selectedLeaves(root).filter(({ node }) => node.tag !== 'pre');
        const name = ALIGN_CLASS[align];
        const off = align === natural || selected.every(({ node }) => node.attrs.class === name);
        for (const { node } of selected) node.attrs = off ? {} : { class: name };
        return selected.length > 0;
    };

/** Pone o quita un formato en lo elegido. Sin selección, sale de él. */
export const toggleInline =
    (tag: string): RichOperation =>
    (root) => {
        // Un título ya es grueso.
        const leaves = selectedLeaves(root).filter(({ node }) => node.tag !== 'pre' && !(tag === 'strong' && /^h\d$/.test(node.tag)));
        const collapsed = leaves.some(({ node }) => textOf(node.children).includes(CARET));
        if (collapsed) {
            const [{ node }] = leaves as [Leaf];
            const inside = findInline(node, tag);
            if (!inside) return false;
            const { parent, child } = inside;
            const [left, right] = splitAtCaret(child.children);
            // Al final del código el navegador seguiría escribiendo dentro: hace falta algo fuera.
            if (!withoutMarkers(textOf(right))) replace(parent, child, { ...child, children: left }, `&nbsp;${CARET}`);
            else replace(parent, child, ...left, CARET, ...right);
            return true;
        }
        const on = !leaves.every(({ node }) => rangeHas(node, tag));
        for (const { node } of leaves) node.children = [...inlineOf(paint(node, tag, on)), ...node.children.filter(isBlock)];
        return leaves.length > 0;
    };

/** Enlaza lo elegido. Lo que ya estuviera enlazado cambia de dirección. */
export const linkSelected =
    (href: string): RichOperation =>
    (root) => {
        const leaves = selectedLeaves(root).filter(({ node }) => node.tag !== 'pre');
        for (const { node } of leaves) node.children = [...inlineOf(paint(node, 'a', true, { href })), ...node.children.filter(isBlock)];
        return leaves.length > 0;
    };

export const clearFormats: RichOperation = (root) => {
    const leaves = selectedLeaves(root).filter(({ node }) => node.tag !== 'pre');
    if (leaves.some(({ node }) => textOf(node.children).includes(CARET))) return false;
    for (const tag of INLINE) {
        if (tag === 'a') continue;
        for (const { node } of leaves) node.children = [...inlineOf(paint(node, tag, false)), ...node.children.filter(isBlock)];
    }
    return leaves.length > 0;
};

function findInline(node: RichElement, tag: string): { parent: RichElement; child: RichElement } | null {
    for (const child of node.children) {
        if (!isElement(child) || BLOCK.has(child.tag) || !has(child.children, START)) continue;
        return child.tag === tag ? { parent: node, child } : findInline(child, tag);
    }
    return null;
}

/** Los trozos de texto de un bloque, con las etiquetas que los rodean y si están elegidos. */
interface Run {
    node: RichNode;
    marks: RichElement[];
    selected: boolean;
}

function runsOf(leaf: RichElement): Run[] {
    const runs: Run[] = [];
    // Si la marca de inicio no está aquí, la selección viene de un bloque anterior.
    let selected = !has(inlineOf(leaf), START);
    const walk = (nodes: readonly RichNode[], marks: RichElement[]): void => {
        for (const node of nodes) {
            if (typeof node === 'string') {
                for (const piece of node.split(/([\ufdd0\ufdd1])/)) {
                    if (piece === START) selected = true;
                    if (piece) runs.push({ node: piece, marks, selected });
                    if (piece === END) selected = false;
                }
            } else if (INLINE.has(node.tag)) walk(node.children, [...marks, node]);
            else runs.push({ node, marks, selected });
        }
    };
    walk(inlineOf(leaf), []);
    return runs;
}

const isText = ({ node }: Run): boolean => isElement(node) ? node.tag !== 'br' : withoutMarkers(decodeEntities(node)).trim() !== '';

const rangeHas = (leaf: RichElement, tag: string): boolean =>
    runsOf(leaf).filter((run) => run.selected && isText(run)).every(({ marks }) => marks.some((m) => m.tag === tag));

function paint(leaf: RichElement, tag: string, on: boolean, attrs: Record<string, string> = {}): RichElement {
    const children = runsOf(leaf).map(({ node, marks, selected }) => {
        const kept = selected ? marks.filter((m) => m.tag !== tag) : marks;
        const all = selected && on && node !== START && node !== END ? [...kept, el(tag, [], attrs)] : kept;
        return all.reduceRight<RichNode>((inner, mark) => ({ ...mark, children: [inner] }), node);
    });
    return el('', children);
}

/** Lo pegado. El cursor tiene que estar suelto. */
export const insertBlocks =
    (blocks: RichNode[]): RichOperation =>
    (root) => {
        const leaf = selectedLeaves(root)[0];
        const nodes = blocks.filter(isElement);
        if (!leaf || !nodes.length) return false;
        const { node } = leaf;
        const own = node.children.filter(isBlock);
        const [left, right] = splitAtCaret(inlineOf(node));

        if (node.tag === 'pre') {
            node.children = [...left, nodes.map((n) => textBlocks(n)).join('\n'), CARET, ...right];
            return true;
        }
        // Un solo párrafo se mete en la frase, sin partirla.
        if (nodes.length === 1 && nodes[0]!.tag === 'p') {
            const { children } = nodes[0]!;
            const last = children.at(-1);
            // Un espacio al final de la línea no se vería.
            if (!withoutMarkers(textOf(right)) && typeof last === 'string' && last.endsWith(' ')) children[children.length - 1] = `${last.slice(0, -1)}&nbsp;`;
            // Si no trae formato, toma el de donde cae: pegar una palabra dentro de un enlace no lo parte.
            if (fitsInside(children, node)) {
                node.children = atCaret(node.children, CARET, [...children, CARET]);
                return true;
            }
            node.children = [...left, ...nodes[0]!.children, CARET, ...right, ...own];
            return true;
        }

        const inserted = node.tag === 'li' ? nodes.flatMap(asItems) : [...nodes];
        const first = inserted[0]!;
        const keepsLeft = !isBlank(left) || own.length > 0;
        if (keepsLeft && (first.tag === 'p' || (first.tag === 'li' && isBlank(left)))) {
            inserted.shift();
            node.children = [...left, ...inlineOf(first), ...own, ...first.children.filter(isBlock)];
        } else node.children = [...left, ...own];

        const last = lastLeaf(inserted.at(-1) ?? node);
        if (!isBlank(right) && last.tag !== 'p' && last !== node && node.tag !== 'li') {
            last.children.push(CARET);
            inserted.push(el(node.tag, right, node.attrs));
        } else {
            const at = last.children.findIndex(isBlock);
            last.children.splice(at === -1 ? last.children.length : at, 0, CARET, ...right);
        }
        replace(parentOf(leaf), node, ...(keepsLeft ? [node] : []), ...inserted);
        return true;
    };

/** Sin formato propio, o un enlace que no cae dentro de otro. */
const fitsInside = (nodes: readonly RichNode[], leaf: RichElement): boolean => {
    const marks = nodes.filter((n) => isElement(n) && INLINE.has(n.tag)) as RichElement[];
    return marks.every((n) => n.tag === 'a' && !n.children.some(isElement)) && !(marks.length && findInline(leaf, 'a'));
};

const textBlocks = (node: RichElement): string => (LEAF.has(node.tag) ? textOf(node.children) : [textOf(inlineOf(node)), ...node.children.filter(isBlock).map(textBlocks)].filter(Boolean).join('\n'));

function lastLeaf(node: RichElement): RichElement {
    const inner = node.children.findLast(isBlock);
    return inner ? lastLeaf(inner) : node;
}

const asItems = (node: RichElement): RichElement[] => {
    if (node.tag === 'ul' || node.tag === 'ol') return node.children as RichElement[];
    if (node.tag === 'blockquote') return node.children.filter(isBlock).flatMap(asItems);
    return [el('li', node.tag === 'pre' ? fromCode(node.children) : node.children, node.attrs)];
};

/** Intro. `false` deja actuar al navegador. */
export const breakBlock: RichOperation = (root) => {
    const leaf = selectedLeaves(root)[0];
    if (!leaf) return false;
    const { node } = leaf;
    const text = textOf(inlineOf(node));

    if (node.tag === 'pre') {
        const [left, right] = splitAtCaret(node.children);
        const before = textOf(left);
        // Una línea en blanco al final es la forma de salir.
        if (!withoutMarkers(textOf(right)).trim() && (before.endsWith('\n') || !before)) {
            const code = before.replace(/\n+$/, '');
            replace(parentOf(leaf), node, ...(code ? [el('pre', [code])] : []), el('p', [CARET]));
        } else node.children = [`${before}\n${CARET}${textOf(right)}`];
        return true;
    }
    if (/^`{3}$/.test(withoutMarkers(text)) && node.tag === 'p') {
        node.children = [CARET];
        return setBlock('pre')(root);
    }
    if (!isBlank(inlineOf(node)) || node.children.some((c) => isBlock(c))) return false;
    if (node.tag === 'li') return outdentItem(root, node);
    return closest(leaf, 'blockquote') && parentOf(leaf).children.at(-1) === node ? toggleQuote(root) : false;
};

/** Borrar al principio de un bloque: antes de unirlo al anterior, pierde su formato. */
export const eraseBlock: RichOperation = (root) => {
    const leaf = selectedLeaves(root)[0];
    if (!leaf || !textOf(inlineOf(leaf.node)).startsWith(CARET)) return false;
    const { node } = leaf;
    if (node.tag === 'li') return outdentItem(root, node);
    if (node.tag !== 'p') return setBlock('p')(root);
    const quote = parentOf(leaf);
    return quote.tag === 'blockquote' && quote.children[0] === node ? toggleQuote(root) : false;
};

const PREFIXES: [RegExp, RichOperation, string][] = [
    [/^#$/, setBlock('h2'), 'h2'],
    [/^#{2,3}$/, setBlock('h3'), 'h3'],
    [/^[-*+]$/, toggleList('ul'), 'ul'],
    [/^1[.)]$/, toggleList('ol'), 'ol'],
    [/^>$/, toggleQuote, 'quote'],
];

/** `## ` al principio de un párrafo, ya escrito el espacio. */
export const autoformat =
    (allows: (format: string) => boolean): RichOperation =>
    (root) => {
        const leaf = selectedLeaves(root)[0];
        if (leaf?.node.tag !== 'p' || closest(leaf, 'li')) return false;
        const [left, right] = splitAtCaret(leaf.node.children);
        const typed = /^(\S+)\s$/.exec(decodeEntities(textOf(left)))?.[1] ?? '';
        const rule = PREFIXES.find(([pattern]) => pattern.test(typed));
        if (!rule || !allows(rule[2]) || (rule[2] === 'quote' && closest(leaf, 'blockquote'))) return false;
        // Era sintaxis, no texto.
        leaf.node.children = [CARET, ...right];
        return rule[1](root);
    };
