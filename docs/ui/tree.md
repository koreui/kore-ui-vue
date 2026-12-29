# KoreTree

```vue
<KoreTree :nodes="carpetas" node-key="id" node-label="name" aria-label="Carpetas" @node-click="abrir" />
```

Los nodos son `{ key, label, children?, icon?, disabled? }`. Con otros nombres (un modelo de Eloquent, por ejemplo) se dicen en `node-key`, `node-label` y `node-children`.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `nodes` | `T[]` | — | |
| `v-model:expanded` | `(string \| number)[]` | `[]` | Las ramas abiertas |
| `v-model:selected` | `(string \| number)[]` | `[]` | Los elegidos. Siempre una lista, también con `single` |
| `selectable` | `boolean` | `false` | |
| `selectionMode` | `single \| multiple \| checkbox` | `single` | |
| `cascade` | `boolean` | `false` | Con casillas: marcar una rama marca lo que cuelga, y a medias queda mixta. No toca lo deshabilitado ni lo que cuelga de ello |
| `expandOnClick` | `boolean` | `true` | Pulsar una rama la abre, además de elegirla |
| `loadChildren` | `(node) => Promise<T[]>` | — | Pide los hijos la primera vez que se abre una rama |
| `filter`, `v-model:filterText`, `filterPlaceholder` | | | Buscador, sin distinguir tildes ni mayúsculas |
| `ariaLabel`, `animated` | | | |

Slots `node` (`node`, `label`, `level`, `expanded`, `selected`) y `empty`. Pulsar un botón, un enlace o un campo del slot no elige ni abre la fila. Eventos `nodeClick` y `loadError`. Con una `ref`: `expandAll()`, `collapseAll()` y `reload(clave?)`.

## Hijos bajo demanda

```vue
<script setup lang="ts">
const hijos = async (n: Carpeta): Promise<Carpeta[]> => {
    const respuesta = await fetch(`/carpetas/${n.key}`, { headers: { Accept: 'application/json' } });
    if (!respuesta.ok) throw new Error(String(respuesta.status));
    return respuesta.json();
};
</script>

<template>
    <KoreTree :nodes="raices" :load-children="hijos" />
</template>
```

Se llama con los nodos que no traen `children`. Un nodo sin hijos es `children: []`. Si la petición falla, o lo que llega no es una lista, la rama lo dice y deja reintentar. En cascada, lo que aún no se ha pedido no se añade a la selección: solo está la clave de la rama. Y lo que ya estuviera elegido dentro se conserva.

`reload(clave)` vuelve a pedir los hijos: ya, si la rama está abierta, o al abrirla.

## Teclado

Flechas para moverse, abrir y cerrar; Inicio y Fin; Intro o espacio para elegir; y escribir el principio del nombre.

## Novedades frente a kore-ui

`cascade`, `loadChildren`, `expandOnClick`, claves propias, búsqueda por letras y solo se pintan las ramas abiertas.
