# KoreTooltip

```vue
<KoreTooltip text="Más opciones">
    <KoreButton icon="ellipsis" aria-label="Más" />
</KoreTooltip>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `text` | `string \| null` | — | Vacío, no hay tooltip |
| `position` | `top`, `right`, `bottom`, `left`… | `ui.tooltip.position` | |
| `delay` | `number` | `ui.tooltip.delay` (200) | Milisegundos |
| `animated` | `boolean` | `true` | |

Sale con el ratón y con el foco del teclado; se va al salir, al pulsar y con Escape. En una pantalla táctil sale al mantener el dedo, y al soltar no se pulsa lo de dentro. El texto se une al control con `aria-describedby`, junto a lo que ya tuviera.

**Pon algo enfocable dentro.** Con texto suelto no lo ve quien usa el teclado. Y no sustituye al nombre: un botón de solo icono necesita su `aria-label`.
