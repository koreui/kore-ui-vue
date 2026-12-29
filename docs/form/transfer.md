# KoreTransfer

```vue
<KoreTransfer v-model="form.permisos" name="permisos" label="Permisos" :items="permisos" />
```

`items` admite los mismos formatos que las opciones de [KoreSelect](select.md). El `v-model` es la lista de valores elegidos; uno que no esté en `items` se conserva.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items`, `optionValue`, `optionLabel`, `optionDisabled` | | | |
| `searchable` | `boolean` | `ui.transfer.searchable` (`true`) | Un buscador por lista |
| `titles` | `[string, string]` | Disponibles, Seleccionados | |

Además, las [props comunes](input.md) de los campos. Slot `item` (`item`, `label`, `selected`). Evento `transfer` con los valores movidos y `source` o `target`. Desde una ref: `focus()`.

- «Mover todo» mueve lo que se ve: con el buscador escrito, solo los resultados. Lo deshabilitado se queda donde está.
- Doble clic mueve uno.
- **Teclado:** flechas, espacio para marcar, Mayús y flecha para marcar seguidos, Ctrl+A para todos e Intro para moverlos. Intro y el botón mueven todo lo marcado, también lo que el buscador no enseña.
- Se envía como `nombre[]`.

## Novedades frente a kore-ui

Marcar todos, doble clic, teclado, opciones deshabilitadas, slot `item`, y en el móvil una lista encima de otra.
