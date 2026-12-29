# KoreBoolean

Un sí o un no como icono, por ejemplo en una tabla.

```vue
<KoreBoolean :value="usuario.activo" />
<KoreBoolean :value="factura.pagada" show-label true-label="Pagada" false-label="Pendiente" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `value` | `boolean \| number \| null` | — | `null` es «no se sabe» y sale como una raya |
| `trueIcon`, `falseIcon` | icono | `ui.boolean` | |
| `trueColor`, `falseColor` | color | `ui.boolean` | |
| `trueLabel`, `falseLabel` | `string` | Sí / No | Lo que lee un lector de pantalla |
| `showLabel` | `boolean` | `false` | Escribe ese texto al lado |
| `size` | `sm \| md \| lg` | `md` | |

## Novedades frente a kore-ui

`null` y `showLabel`. El icono va centrado con el texto, y la fila de una tabla mide unos píxeles menos.
