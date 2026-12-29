# KoreDropdown

Menú de acciones que se abre junto a un botón. Las opciones son `KoreDropdownItem`; `KoreDropdownHeader` y `KoreDropdownSeparator` las agrupan.

## Uso básico

```vue
<script setup lang="ts">
import { KoreDropdown, KoreDropdownHeader, KoreDropdownItem, KoreDropdownSeparator } from '@kore-ui/vue';
import { Pencil, Trash2 } from '@lucide/vue';
</script>

<template>
    <KoreDropdown label="Acciones">
        <KoreDropdownHeader label="Pedido" />
        <KoreDropdownItem label="Editar" :icon="Pencil" shortcut="E" />
        <KoreDropdownItem label="Ver" href="/pedidos/1" />
        <KoreDropdownSeparator />
        <KoreDropdownItem label="Eliminar" :icon="Trash2" color="destructive" />
    </KoreDropdown>
</template>
```

## Otro disparador

El slot `trigger` recibe `open`. El menú se abre desde lo primero enfocable que haya en él; si no hay nada, como en un avatar, el envoltorio hace de botón. Sin texto, dale un `aria-label`.

```vue
<KoreDropdown aria-label="Cuenta" position="bottom-end">
    <template #trigger><KoreAvatar name="Ana Ruiz" /></template>
    <KoreDropdownItem label="Salir" />
</KoreDropdown>
```

## Posición y tamaño

`position` es el lado y la alineación (`bottom-start`, `bottom-end`, `top`, `right-start`…); si no cabe, sale por el otro lado. `width` es `auto`, `sm`, `md`, `lg` o píxeles: `auto` mide lo que su contenido, como poco lo que el disparador y como mucho 24 rem. `maxHeight` es el alto a partir del cual hay scroll.

```ts
createKoreUi({ ui: { dropdown: { position: 'bottom-end', width: 'md' } } });
```

## Opciones marcables

Con `v-model:checked`, la opción se marca y el menú sigue abierto.

```vue
<KoreDropdownItem v-model:checked="verArchivados" label="Ver archivados" />
```

## Enlaces

Con `href` la opción es un enlace; con `createKoreUi({ link: Link })`, de Inertia.

## Controlarlo desde el código

`v-model:open`, o una `ref` con `show()` y `hide()`. El slot por defecto recibe `close`, para contenido que no sea una opción.

## Props

### KoreDropdown

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `false` | Abierto |
| `label` | `string` | — | Texto del botón y nombre del menú. Sin él, «Menú» |
| `position` | `bottom-start \| bottom-end \| top \| …` | — | Sin ella, `ui.dropdown.position`, que de fábrica es `bottom-start` |
| `width` | `auto \| sm \| md \| lg \| number` | — | Sin él, `ui.dropdown.width`, que de fábrica es `auto` |
| `maxHeight` | `string` | — | De fábrica, `18rem`. Nunca más que la ventana |
| `persistent` | `boolean` | `false` | No se cierra al pulsar fuera |
| `disabled` | `boolean` | `false` | No se abre |
| `ariaLabel` | `string` | — | Nombre del menú |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreDropdownItem

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:checked` | `boolean` | — | La opción se marca y se desmarca |
| `label` | `string` | — | Texto |
| `description` | `string` | — | Segunda línea |
| `icon` | `Component \| string` | — | Icono |
| `href` | `string` | — | La opción es un enlace |
| `target` | `string` | — | El `target` del enlace |
| `color` | `primary \| success \| warning \| destructive \| info` | — | Color del texto |
| `shortcut` | `string` | — | Atajo que se enseña a la derecha. No lo programa |
| `keepOpen` | `boolean` | — | El menú sigue abierto al pulsarla. De fábrica, solo las marcables |
| `disabled` | `boolean` | `false` | No se puede elegir |

### KoreDropdownHeader

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Título de un grupo de opciones |

`KoreDropdownSeparator` no tiene props.

## Slots

| Slot | Descripción |
|---|---|
| `trigger` | En `KoreDropdown`, el disparador. Recibe `open` |
| `default` | Las opciones (recibe `close`), o el texto de una opción o de un título |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:open` | `boolean` | Se ha abierto o cerrado |
| `update:checked` | `boolean` | En `KoreDropdownItem`, se ha marcado o desmarcado |

Una opción se escucha con `@click`.

## Métodos

| Método | Descripción |
|---|---|
| `show()` | Abre el menú con el foco en la primera opción |
| `hide()` | Lo cierra |

## Teclado

Flechas, Inicio y Fin; escribir lleva a la opción que empieza así, también con espacios; Intro o Espacio eligen; Escape cierra y devuelve el foco; Tab cierra y sigue desde el botón. Flecha arriba sobre el botón abre por la última.

Un campo de texto o de búsqueda dentro del menú recibe lo que se escribe, y con las flechas se pasa a las opciones.

## Accesibilidad

- El panel es un `role="menu"` y cada opción un `menuitem`, o `menuitemcheckbox` con `aria-checked`.
- El disparador lleva `aria-expanded` y `aria-haspopup`.
