# KoreSortable

Lista cuyos elementos se reordenan arrastrándolos o con el teclado, y que puede pasarlos a otra lista. Para un campo de formulario que solo ordena valores, usa [KoreOrderList](../form/order-list.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreSortable } from '@kore-ui/vue';
import { ref } from 'vue';

const tareas = ref([
    { id: 1, label: 'Diseñar wireframes' },
    { id: 2, label: 'Revisión de código' },
]);
</script>

<template>
    <KoreSortable v-model="tareas" aria-label="Tareas" />
</template>
```

El `v-model` recibe una lista nueva; la que pasas no se toca. Cada elemento se identifica con `item-key` (`id` de fábrica) y se nombra con `item-label` (`label`). Los textos y números sueltos se identifican solos: no los repitas.

El slot por defecto pinta cada fila:

```vue
<KoreSortable v-model="tareas" item-label="titulo">
    <template #default="{ item, index }">{{ index + 1 }}. {{ item.titulo }}</template>
</KoreSortable>
```

## Guardar el orden

`moved` llega a la lista **donde cae** el elemento, con `{ item, from, to, fromList, toList }`, cuando las listas ya han cambiado:

```vue
<script setup lang="ts">
import { KoreSortable, type KoreSortMove } from '@kore-ui/vue';
import { router } from '@inertiajs/vue3';

function guardar({ item, to }: KoreSortMove<Tarea>): void {
    router.patch(`/tareas/${item.id}/orden`, { posicion: to }, { preserveScroll: true });
}
</script>

<template>
    <KoreSortable v-model="tareas" @moved="guardar" />
</template>
```

## Con tirador

Con `handle` cada fila lleva un asa a la izquierda y solo se arrastra desde ella. El resto queda libre para botones, enlaces u otros controles.

```vue
<KoreSortable v-model="tareas" handle />
```

## Entre listas

Las listas con el mismo `group` se pasan elementos. `accepts` decide si una admite uno que viene de otra, y `list-id` las distingue en `moved`.

```vue
<KoreSortable v-model="pendientes" group="tareas" list-id="pendientes" aria-label="Por hacer" />
<KoreSortable v-model="hechas" group="tareas" list-id="hechas" aria-label="Hecho" :accepts="(tarea) => tarea.revisada" />
```

El slot `empty` se ve cuando la lista no tiene elementos.

## En fila o en rejilla

```vue
<KoreSortable v-model="fotos" class="grid grid-cols-3" variant="plain" />
<KoreSortable v-model="etiquetas" class="flex-row flex-wrap" />
```

`variant="plain"` quita la caja de cada elemento, para pintarla en el slot.

## Cómo se mueve

- **Ratón:** desde cualquier parte menos sus botones y campos. Un enlace se puede arrastrar y soltar sin que se abra. Con `handle`, solo desde el asa.
- **Dedo:** con asa, al momento; sin ella, manteniendo pulsado, para que deslizar siga desplazando la página.
- Escape lo cancela, y cerca de un borde se desplaza la lista y, al llegar a su tope, la página.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `T[] \| null` | — | Los elementos, en orden |
| `itemKey` | `string \| (item) => string \| number` | `id` | Lo que identifica a cada uno |
| `itemLabel` | `string \| (item, index) => string` | `label` | Cómo lo nombra un lector de pantalla y lo que se ve sin slot |
| `group` | `string` | — | Entre las listas con el mismo grupo se pasan elementos |
| `listId` | `string \| number` | — | Identifica la lista en `moved` |
| `handle` | `boolean` | — | Solo se arrastra desde el asa. Sin ella, `ui.sortable.handle` (`false`) |
| `disabled` | `boolean` | `false` | No se puede reordenar |
| `accepts` | `(item) => boolean` | — | Si admite uno que viene de otra lista |
| `variant` | `row \| plain` | `row` | `plain`: sin caja |
| `tag` | `string` | `div` | Etiqueta de la lista |
| `itemTag` | `string` | `div` | Etiqueta de cada elemento |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `default` | `item`, `index` | El contenido de cada fila |
| `empty` | — | Lo que se ve con la lista vacía |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:modelValue` | `T[]` | La lista en su orden nuevo |
| `moved` | `KoreSortMove` | Un elemento ha cambiado de sitio o ha llegado a esta lista |

## Configuración

```ts
createKoreUi({
    ui: { sortable: { handle: false } },
});
```

## Teclado

Cada elemento tiene su asa, también sin `handle`: entonces no se ve hasta que recibe el foco.

| Tecla | Qué hace |
|---|---|
| Flechas arriba y abajo | Mueve el elemento. En una rejilla, salta una línea |
| Flechas a los lados | En una columna, lo pasa a la lista de al lado. En fila o en rejilla, lo mueve un sitio |
| Inicio, Fin | Al principio o al final |

En una fila, arriba y abajo lo pasan a otra lista.

## Accesibilidad

- La lista es `role="list"`. Con `group`, ponle un `aria-label`: se usa al anunciar que un elemento ha llegado a ella.
- El asa se llama «Mover» y el nombre del elemento, y cada movimiento se anuncia.
