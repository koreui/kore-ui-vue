# KoreChip

```vue
<KoreChip v-for="e in etiquetas" :key="e" :label="e" removable @remove="quitar(e)" />
<KoreChip v-model:selected="soloMios" label="Solo míos" selectable />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | O el slot |
| `icon`, `image` | | — | Delante del texto |
| `color`, `variant` | | `muted`, `ui.chip.variant` | Los de [`KoreBadge`](badge.md) |
| `size` | `sm \| md` | `md` | |
| `removable` | `boolean` | `false` | Botón de quitar, y las teclas Supr y Retroceso |
| `selectable` | `boolean` | `false` | Se marca al pulsar: `v-model:selected` |
| `disabled` | `boolean` | `false` | |
| `animated` | `boolean` | `true` | |

Al quitarla emite `remove` y desaparece; `v-model:open` permite volver a enseñarla. El foco pasa a la siguiente que se pueda quitar, también si cada una va en un `<li>`. Mantener pulsada la tecla quita solo una.

## Novedades frente a kore-ui

`selectable`, el teclado y el paso del foco.
