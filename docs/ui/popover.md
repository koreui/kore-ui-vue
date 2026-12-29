# KorePopover

Panel con cualquier contenido, junto a un botón. Para una lista de acciones usa [KoreDropdown](dropdown.md); si hay que atenderlo antes de seguir, `KoreModal`.

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton, KoreInput, KorePopover } from '@kore-ui/vue';
import { ref } from 'vue';

const cliente = ref('');
</script>

<template>
    <KorePopover label="Filtros" title="Filtrar pedidos" width="md">
        <template #default="{ close }">
            <KoreInput v-model="cliente" label="Cliente" />
            <KoreButton label="Aplicar" @click="close" />
        </template>
    </KorePopover>
</template>
```

## Disparador, posición y ancho

El slot `trigger` sustituye al botón y recibe `open`. `position` es el lado y la alineación; si no cabe, sale por el otro lado. Con `width="auto"` mide lo que su contenido y, con un campo dentro, como poco 16 rem. `:padding="false"` quita el relleno.

## Abrir y cerrar

El foco entra en el panel y vuelve al botón al cerrar con Escape o con `close`. Un select o un calendario dentro no lo cierran, y un modal o una confirmación abiertos desde él salen por encima.

Para abrirlo y cerrarlo con un botón de fuera, ponle `persistent`: si no, al pulsar ese botón se cierra y se vuelve a abrir.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `false` | Abierto |
| `label` | `string` | — | Texto del botón. Sin él, «Contenido» |
| `title` | `string` | — | Título del panel y su nombre |
| `position` | `bottom-start \| bottom-end \| top \| …` | `bottom-start` | Dónde se abre |
| `width` | `auto \| sm \| md \| lg \| number` | `auto` | Un número son píxeles |
| `persistent` | `boolean` | `false` | No se cierra al pulsar fuera |
| `disabled` | `boolean` | `false` | No se abre |
| `ariaLabel` | `string` | — | Nombre del panel. Manda sobre `title` |
| `padding` | `boolean` | `true` | Relleno interior |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `trigger` | El disparador. Recibe `open` |
| `default` | El contenido. Recibe `close` |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:open` | `boolean` | Se ha abierto o cerrado |

## Métodos

| Método | Descripción |
|---|---|
| `show()` | Abre el panel |
| `hide()` | Lo cierra |

## Accesibilidad

- Es un `role="dialog"` con el nombre de `ariaLabel`, `title` o `label`.
- El disparador lleva `aria-expanded` y `aria-haspopup`.
