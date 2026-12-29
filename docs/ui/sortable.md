# KoreSortable

```vue
<KoreSortable v-model="tareas" item-label="titulo" aria-label="Tareas" @moved="guardar">
    <template #default="{ item, index }">{{ item.titulo }}</template>
</KoreSortable>
```

El `v-model` recibe una lista nueva; la que pasas no se toca.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `T[]` | — | |
| `itemKey` | `string \| (item) => string \| number` | `id` | Lo que identifica a cada uno. Los textos sueltos se identifican solos: no los repitas |
| `itemLabel` | `string \| (item, index) => string` | `label` | Cómo lo nombra un lector de pantalla |
| `handle` | `boolean` | `ui.sortable.handle` (`false`) | Solo se arrastra desde el asa |
| `group` | `string` | — | Entre las listas con el mismo grupo se pasan elementos |
| `listId` | `string \| number` | — | Identifica la lista en `moved` |
| `accepts` | `(item) => boolean` | — | Si admite uno que viene de otra lista |
| `variant` | `row \| plain` | `row` | `plain`: sin caja |
| `disabled`, `tag`, `itemTag`, `animated` | | | |

`moved` llega a la lista **donde cae**, con `{ item, from, to, fromList, toList }`, y ya con las dos listas cambiadas. Si la de destino no se queda con el elemento, no llega y sigue donde estaba. Slot `empty` para la lista vacía.

## En fila o en rejilla

```vue
<KoreSortable v-model="fotos" class="grid grid-cols-3" variant="plain" />
<KoreSortable v-model="etiquetas" class="flex-row flex-wrap" />
```

Con las teclas, a los lados se va de uno en uno; en una rejilla, arriba y abajo saltan una línea.

## Cómo se mueve

- **Ratón:** desde cualquier parte menos sus botones y campos. Un enlace se puede arrastrar y soltar sin que se abra. Con `handle`, solo desde el asa.
- **Dedo:** con asa, al momento; sin ella, manteniendo pulsado, para que deslizar siga desplazando la página.
- **Teclado:** cada elemento tiene su asa. Sin `handle` no se ve hasta que recibe el foco. Arriba y abajo, Inicio y Fin, y a los lados para cambiar de lista (en fila, al revés).
- Escape lo cancela, y cerca de un borde se desplaza la lista y, al llegar a su tope, la página.

## Diferencias con kore-ui

No hay `mode` ni `handler`: el orden está en el `v-model` y se guarda desde `moved`. El elemento es un slot, no `sortable.item`. `accepts` y el teclado son nuevos.
