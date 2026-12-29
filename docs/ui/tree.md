# KoreTree

Árbol de nodos anidados que se abren y se cierran, con selección y filtro opcionales. Sirve para carpetas, categorías o cualquier estructura con niveles.

## Uso básico

```vue
<script setup lang="ts">
import { KoreTree, type KoreTreeNode } from '@kore-ui/vue';
import { ref } from 'vue';

const carpetas: KoreTreeNode[] = [
    { key: 'docs', label: 'Documentos', children: [{ key: 'readme', label: 'README.md' }] },
];
const abiertas = ref(['docs']);
</script>

<template>
    <KoreTree v-model:expanded="abiertas" :nodes="carpetas" aria-label="Carpetas" />
</template>
```

## Estructura de un nodo

| Clave | Tipo | Descripción |
|---|---|---|
| `key` | `string \| number` | Obligatoria. Identificador, único en todo el árbol |
| `label` | `string` | Obligatoria. Texto del nodo, sobre el que busca el filtro |
| `children` | `KoreTreeNode[]` | Nodos hijos. Sin ellos, o con `[]`, es una hoja |
| `icon` | `Component \| string` | Icono antes del texto |
| `disabled` | `boolean` | No se puede elegir. Abrirlo, sí |

Con otros nombres (los de un modelo de Eloquent, por ejemplo) se dicen en `node-key`, `node-label` y `node-children`.

## Selección

Con `selectable` los nodos se eligen. `selectionMode` es `single` (de fábrica), `multiple` o `checkbox`, que pinta una casilla. `v-model:selected` es siempre una lista de claves, también con `single`.

Con `cascade` y casillas, marcar una rama marca lo que cuelga de ella, y una rama a medias queda mixta. No toca lo deshabilitado ni lo que cuelga de ello.

## Filtro

`filter` pinta un buscador encima del árbol. Deja a la vista los nodos que contienen el texto, sin distinguir tildes ni mayúsculas, y las ramas que los contienen, que se abren solas.

## Hijos bajo demanda

```ts
async function hijos(carpeta: Carpeta): Promise<Carpeta[]> {
    const respuesta = await fetch(`/carpetas/${carpeta.key}`, { headers: { Accept: 'application/json' } });
    if (!respuesta.ok) throw new Error(String(respuesta.status));
    return respuesta.json();
}
```

```vue
<KoreTree :nodes="raices" :load-children="hijos" />
```

`loadChildren` se llama la primera vez que se abre una rama sin `children`. Un nodo sin hijos es `children: []`. Si la petición falla, o lo que llega no es una lista, la rama lo dice y deja reintentar. En cascada, lo que aún no se ha pedido no se añade a la selección: solo está la clave de la rama. Lo que ya estuviera elegido dentro se conserva.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `nodes` | `T[]` | obligatoria | Los nodos |
| `v-model:expanded` | `(string \| number)[]` | `[]` | Las ramas abiertas |
| `v-model:selected` | `(string \| number)[]` | `[]` | Los elegidos |
| `v-model:filterText` | `string` |  | El texto del buscador |
| `nodeKey` | `string` | `key` | Propiedad con la clave |
| `nodeLabel` | `string` | `label` | Propiedad con el texto |
| `nodeChildren` | `string` | `children` | Propiedad con los hijos |
| `selectable` | `boolean` | `false` | Se puede elegir |
| `selectionMode` | `single \| multiple \| checkbox` | `single` | Uno, varios o con casillas |
| `cascade` | `boolean` | `false` | Con casillas, una rama arrastra lo que cuelga |
| `expandOnClick` | `boolean` | `true` | Pulsar una rama la abre, además de elegirla |
| `loadChildren` | `(node) => Promise<T[]>` | — | Pide los hijos de una rama |
| `filter` | `boolean` | `false` | Pinta el buscador |
| `filterPlaceholder` | `string` | — | Texto de ayuda y nombre del buscador. Sin él, «Filtrar…» |
| `ariaLabel` | `string` | — | Nombre del árbol. Sin él, «Árbol» |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `node` | El contenido de una fila. Recibe `node`, `label`, `level`, `expanded` y `selected`. Pulsar un botón, un enlace o un campo de dentro no elige ni abre la fila |
| `empty` | Cuando no hay nodos que enseñar |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:expanded` | `(string \| number)[]` | Se ha abierto o cerrado una rama |
| `update:selected` | `(string \| number)[]` | Ha cambiado la selección |
| `update:filterText` | `string` | Se escribe en el buscador |
| `nodeClick` | `node` | Se ha pulsado una fila |
| `loadError` | `error, node` | `loadChildren` ha fallado |

## Métodos

Con una `ref`:

| Método | Descripción |
|---|---|
| `expandAll()` | Abre las ramas que ya tienen sus hijos |
| `collapseAll()` | Cierra todas |
| `reload(clave?)` | Vuelve a pedir los hijos de una rama, o de todas: ya si está abierta, y si no, al abrirla |

## Configuración

El árbol no tiene sección propia. Sus textos son `tree`, `tree_expand`, `tree_collapse` y `tree_filter`, en `messages.ui`.

```ts
createKoreUi({
    messages: { ui: { tree: 'Árbol', tree_filter: 'Filtrar…' } },
});
```

## Teclado

| Tecla | Qué hace |
|---|---|
| Arriba, abajo | Nodo visible anterior o siguiente |
| Derecha | Abre la rama; si ya está abierta, pasa a su primer hijo |
| Izquierda | Cierra la rama; si está cerrada o es una hoja, sube al padre |
| Inicio, Fin | Primer o último nodo visible |
| Intro, espacio | Lo mismo que pulsar la fila |
| Letras | Va al nodo que empieza por lo escrito |

## Accesibilidad

- Es un `tree` con nombre, y cada nodo un `treeitem` con `aria-level`, `aria-expanded` en las ramas y `aria-selected` o `aria-checked` cuando se puede elegir.
- Cada nodo lleva `aria-setsize` y `aria-posinset`; con un filtro cuentan los que quedan.
- El árbol es una sola parada del tabulador: el foco entra en el último nodo que lo tuvo, o en el primero.
