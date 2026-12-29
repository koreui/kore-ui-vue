# KoreOrderList

```vue
<KoreOrderList v-model="form.turnos" name="turnos" label="Turnos" :items="{ m: 'Mañana', t: 'Tarde', n: 'Noche' }" />
```

El `v-model` es la lista de valores en orden. Lo que esté en `items` y no en él sale al final, y lo que ya no exista no se enseña; el `v-model` no cambia hasta que se mueve algo. Con `name`, el formulario envía siempre el orden que se ve.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items`, `optionValue`, `optionLabel` | | | Los mismos formatos que las opciones de [KoreSelect](select.md) |
| `reorderable` | `boolean` | `true` | Con `false` no se arrastra: quedan los botones |

Además, las [props comunes](input.md) de los campos. Slot `item` (`item`, `label`, `index`). Para ordenar objetos completos fuera de un formulario, usa [KoreSortable](../ui/sortable.md).
`size` cambia el de la letra. Desde una ref: `focus()`.
