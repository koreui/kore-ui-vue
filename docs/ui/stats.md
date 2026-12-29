# KoreStats

```vue
<KoreStats
    label="Ventas"
    :value="48250"
    :previous-value="40000"
    :format="{ style: 'currency', currency: 'MXN' }"
    icon="wallet"
/>
```

Un número cuenta hasta su valor la primera vez que se ve, y va de uno a otro cuando cambia. En una página que ya llega pintada del servidor no cuenta al cargar: el número está a la vista. Un texto se deja como está.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | |
| `value` | `number \| string \| null` | — | |
| `format` | opciones de `Intl.NumberFormat` o función | según el idioma | |
| `previousValue` | `number` | — | De aquí sale el porcentaje |
| `change` | `number` | — | El porcentaje, si ya lo tienes |
| `trend` | `auto \| up \| down \| none` | `auto` | Con `auto`, un cambio de 0 % va en gris y sin flecha |
| `invertTrend` | `boolean` | `false` | Bajar es bueno: gastos, quejas |
| `icon`, `color`, `href` | | | |
| `variant` | `default \| compact` | `ui.stats.variant` | |
| `animated` | `boolean` | `ui.stats.animated` | |
| `skeleton` | `boolean` | `false` | |
| `bordered`, `shadow`, `padding` | `boolean` | [aspecto](look.md) | |

El slot va debajo, para un gráfico pequeño.

## Novedades frente a kore-ui

`format`, `change` y la animación al cambiar el valor.
