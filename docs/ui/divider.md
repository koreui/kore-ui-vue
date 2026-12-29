# KoreDivider

```vue
<KoreDivider />
<KoreDivider label="o" type="dashed" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label`, `icon` | | — | O el slot |
| `align` | `left \| center \| right` | `center` | |
| `orientation` | `horizontal \| vertical` | `horizontal` | |
| `type` | `solid \| dashed \| dotted` | `ui.divider.type` | |

## Diferencias con el original

- `align="left"` deja el texto a la izquierda y `right` a la derecha. En el original salen al revés.
