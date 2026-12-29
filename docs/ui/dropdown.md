# KoreDropdown

```vue
<KoreDropdown label="Acciones">
    <KoreDropdownHeader label="Pedido" />
    <KoreDropdownItem label="Editar" icon="pencil" shortcut="E" @click="editar" />
    <KoreDropdownItem label="Ver" href="/pedidos/1" />
    <KoreDropdownSeparator />
    <KoreDropdownItem label="Eliminar" icon="trash" color="destructive" @click="eliminar" />
</KoreDropdown>
```

Con otro disparador:

```vue
<KoreDropdown aria-label="Cuenta" position="bottom-end">
    <template #trigger="{ open }"><KoreAvatar name="Ana Ruiz" /></template>
    …
</KoreDropdown>
```

El menú se abre con lo primero enfocable del slot. Si no hay nada, como en un avatar, el propio envoltorio hace de botón.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `false` | |
| `label` | `string` | «Menú» | El texto del botón, y el nombre del menú |
| `position` | `bottom-start`, `top-end`… | `ui.dropdown.position` | Si no cabe, sale por el otro lado |
| `width` | `auto \| sm \| md \| lg \| number` | `ui.dropdown.width` | `auto`: el de su contenido, como poco el del disparador y como mucho 24 rem |
| `maxHeight` | `string` | `18rem` | Con scroll. Nunca más que la ventana |
| `persistent` | `boolean` | `false` | No se cierra al pulsar fuera |
| `disabled`, `ariaLabel`, `animated` | | | |

El slot recibe `close`. Expone `show()` y `hide()`.

## KoreDropdownItem

| Prop | Tipo | Descripción |
|---|---|---|
| `label`, `description`, `icon` | | El slot sustituye o amplía el texto |
| `href`, `target` | `string` | Un enlace; con `createKoreUi({ link: Link })`, de Inertia |
| `color` | `primary \| success \| warning \| destructive \| info` | |
| `shortcut` | `string` | Solo se enseña: el atajo lo programas tú |
| `v-model:checked` | `boolean` | Una opción que se marca. El menú sigue abierto |
| `keepOpen` | `boolean` | Si el menú sigue abierto al pulsarla |
| `disabled` | `boolean` | |

## Teclado

Flechas, Inicio y Fin; escribir lleva a la opción que empieza así, también con espacios; Intro o espacio eligen; Escape cierra y devuelve el foco; Tab cierra y sigue desde el botón.

Un campo de búsqueda dentro del menú recibe lo que se escribe, y con las flechas se pasa a las opciones.

## Novedades frente a kore-ui

`label` sin slot, `v-model:open`, opciones marcables, `color`, `shortcut`, búsqueda por letras, Inicio y Fin. `width="auto"` ya no recorta las opciones al ancho del botón, y elegir un enlace también cierra el menú.
