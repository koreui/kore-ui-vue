# KoreSpeedDial

Botón de acción flotante que despliega un menú de acciones rápidas. Sirve para reunir en un solo botón las acciones principales de una pantalla.

## Uso básico

```vue
<script setup lang="ts">
import { KoreSpeedDial, type KoreSpeedDialItem } from '@kore-ui/vue';
import { Plus, Users } from '@lucide/vue';

const acciones: KoreSpeedDialItem[] = [
    { label: 'Nuevo pedido', icon: Plus, onClick: () => crear() },
    { label: 'Clientes', icon: Users, href: '/clientes' },
];
</script>

<template>
    <KoreSpeedDial :items="acciones" />
</template>
```

El botón principal abre y cierra el menú; también se cierra al elegir una acción, al pulsar fuera, al navegar o con Escape. Con `v-model:open` lo manejas desde fuera.

## Estructura de items

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Obligatoria. Nombre de la acción. Se ve al pasar el ratón o con el foco |
| `icon` | `Component \| string` | — | Obligatoria. Icono del botón |
| `href` | `string` | — | La acción es un enlace. Una dirección que ejecute código se queda sin enlace |
| `target` | `string` | — | El `target` del enlace |
| `color` | `KoreColor` | `secondary` | Color del icono |
| `disabled` | `boolean` | `false` | No se puede elegir |
| `onClick` | `(event: MouseEvent) => unknown` | — | Al elegirla |

## Direcciones

`direction` es `up` (la de fábrica), `down`, `left` o `right`. En las esquinas de arriba, sin decir nada, las acciones salen hacia abajo. El nombre de cada acción sale a un lado en vertical y arriba en horizontal.

## Color, tamaño e icono

`color` es `primary`, `secondary`, `success`, `warning`, `destructive` o `info`; `size`, `sm`, `md` o `lg`; `icon` cambia el icono del botón principal.

```vue
<KoreSpeedDial size="lg" color="destructive" :icon="Settings" :items="acciones" />
```

## Posición fija

Sin `position`, el componente ocupa su sitio en la página. Con ella se fija a una esquina de la ventana, a 1.5 rem de cada borde.

```vue
<KoreSpeedDial position="bottom-right" :items="acciones" />
```

## Nombres siempre a la vista

```vue
<KoreSpeedDial labels :items="acciones" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `KoreSpeedDialItem[]` | `[]` | Las acciones |
| `v-model:open` | `boolean` | `false` | Abierto |
| `icon` | `Component \| string` | — | Icono del botón principal. Sin él, `ui.speedDial.icon` o un `+` |
| `direction` | `up \| down \| left \| right` | — | Hacia dónde salen. Sin ella, `ui.speedDial.direction` (`up`) |
| `position` | `bottom-right \| bottom-left \| top-right \| top-left` | — | Fijo en esa esquina de la ventana |
| `color` | `KoreColor` | `primary` | Color del botón principal |
| `size` | `sm \| md \| lg` | — | Tamaño de los botones. Sin ella, `ui.speedDial.size` (`sm`) |
| `labels` | `boolean` | `false` | Los nombres siempre a la vista |
| `disabled` | `boolean` | `false` | No se puede abrir |
| `ariaLabel` | `string` | — | Nombre del botón y del menú. Sin él, «Acciones rápidas» |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:open` | `boolean` | Se ha abierto o cerrado |

## Configuración

```ts
createKoreUi({
    ui: { speedDial: { icon: null, direction: 'up', size: 'sm' } },
});
```

## Teclado

| Tecla | Qué hace |
|---|---|
| Intro, Espacio | En el botón, abre el menú y enfoca la primera acción |
| Flecha hacia donde salen | En el botón, abre; dentro, va a la siguiente |
| Flecha contraria | Va a la anterior |
| Inicio, Fin | Primera y última |
| Escape | Cierra y devuelve el foco al botón |
| Tab | Cierra |

## Accesibilidad

- El botón principal lleva `aria-haspopup` y `aria-expanded`. Su nombre, y el del menú, sale de `ariaLabel` o de `messages.ui.speed_dial`.
- El menú es un `role="menu"` y cada acción un `role="menuitem"` con su `label` como nombre.
- Dentro de un modal, Escape cierra solo el menú.
