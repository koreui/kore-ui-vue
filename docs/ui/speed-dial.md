# KoreSpeedDial

Un botón que despliega acciones.

```vue
<KoreSpeedDial
    position="bottom-right"
    :items="[
        { label: 'Nuevo pedido', icon: 'plus', onClick: crear },
        { label: 'Clientes', icon: 'users', href: '/clientes' },
    ]"
/>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `KoreSpeedDialItem[]` | `[]` | `label`, `icon`, `href`, `target`, `color`, `disabled` y `onClick` |
| `v-model:open` | `boolean` | `false` | |
| `position` | `bottom-right \| bottom-left \| top-right \| top-left` | — | Fijo en esa esquina de la pantalla. Sin ella, donde lo escribas |
| `direction` | `up \| down \| left \| right` | `ui.speedDial.direction` | Hacia dónde salen |
| `icon` | nombre o componente | un `+` | |
| `color`, `size` | | `primary`, `ui.speedDial.size` | |
| `labels` | `boolean` | `false` | Los nombres siempre a la vista. Sin ella, al pasar el ratón o con el foco |
| `disabled` | `boolean` | `false` | |
| `ariaLabel` | `string` | — | |
| `animated` | `boolean` | `true` | |

Es un menú para el teclado: Intro lo abre, las flechas lo recorren y Escape devuelve el foco al botón.
