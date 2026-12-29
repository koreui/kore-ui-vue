# KoreBreadcrumbs

```vue
<KoreBreadcrumbs :items="[{ label: 'Inicio', href: '/', icon: 'home' }, { label: 'Pedidos', href: '/pedidos' }, { label: '#1042' }]" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `KoreBreadcrumb[]` | — | `label`, `href` (o `url`), `icon`, `tooltip` y `current` |
| `separator` | `string \| Component` | un ángulo | |
| `separatorClass` | `string` | — | |
| `size` | `xs \| sm \| md \| lg` | `md` | |
| `maxItems` | `number` | — | Con más, las de en medio se pliegan tras unos puntos, que cuentan como una. Mínimo 3 |
| `jsonLd` | `boolean \| string` | `false` | Datos para buscadores. Como texto, el dominio con el que completar las direcciones |
| `animated` | `boolean` | `true` | |

La actual es la que lleve `current`, o la última. Slots `left`, `right` e `item` (`item`, `current`). Los valores de fábrica están en `breadcrumbs` de la configuración.

El botón de los puntos mide 24 px, lo mínimo para el dedo; en kore-ui, 20.

En kore-ui las migas se registran en PHP por nombre de ruta. Aquí llegan como datos: compártelas desde el servidor o calcúlalas en el layout.
