# KoreBadge

```vue
<KoreBadge label="Activo" color="success" />
<KoreBadge :label="mensajes" :max="99" color="destructive" />
<KoreBadge dot color="success" label="En línea" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string \| number` | — | O el slot |
| `max` | `number` | — | Un número mayor se escribe `99+` |
| `icon` | icono | — | |
| `size` | `sm \| md \| lg` | `md` | |
| `variant` | `soft \| solid \| outline` | `ui.badge.variant` | |
| `color` | `primary \| secondary \| success \| warning \| destructive \| info \| muted` | `primary` | |
| `dot` | `boolean` | `false` | Solo un punto. `label` pasa a ser su nombre para lectores de pantalla |

## Novedades frente a kore-ui

`max`, y el punto puede tener nombre.
