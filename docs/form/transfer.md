# KoreTransfer

Selector de doble lista que mueve elementos entre un panel de disponibles y otro de elegidos. Sirve para asignar permisos, elegir columnas visibles o definir los miembros de un grupo.

## Uso básico

```vue
<script setup lang="ts">
import { KoreTransfer } from '@kore-ui/vue';
import { ref } from 'vue';

const roles = ref(['edit']);
const permisos = [
    { value: 'create', label: 'Crear' },
    { value: 'edit', label: 'Editar' },
    { value: 'delete', label: 'Eliminar' },
];
</script>

<template>
    <KoreTransfer v-model="roles" name="permisos" label="Permisos" :items="permisos" />
</template>
```

El `v-model` es la lista de valores elegidos; su valor inicial es la selección inicial, y uno que no esté en `items` se conserva. Los dos paneles enseñan los elementos en el orden de `items`, sea cual sea el orden en que se movieron. Con `name`, el formulario envía `nombre[]`.

## Opciones

`items` admite los mismos formatos que las opciones de [KoreSelect](select.md#formato-de-las-opciones). `option-value`, `option-label` y `option-disabled` dicen qué claves leer. Una opción deshabilitada no se mueve.

```vue
<KoreTransfer v-model="miembros" :items="personas" option-value="id" option-label="nombre" option-disabled="baja" />
```

## Mover elementos

Se marcan elementos en cualquiera de los dos paneles y se mueven con los botones del centro: dos mueven los marcados, en un sentido y en el otro, y dos mueven todos. Un doble clic mueve uno. En una pantalla estrecha, los paneles van uno encima del otro.

«Mover todo» mueve lo que se ve: con el buscador escrito, solo los resultados.

## Títulos y buscador

Cada panel tiene su buscador, que filtra por la etiqueta. `:searchable="false"` lo quita. `titles` cambia los nombres de los paneles.

```vue
<KoreTransfer v-model="columnas" :items="opciones" :titles="['Ocultas', 'Visibles']" :searchable="false" />
```

## Contenido de cada fila

```vue
<KoreTransfer v-model="miembros" :items="personas">
    <template #item="{ item, label, selected }">{{ label }} · {{ item.cargo }}</template>
</KoreTransfer>
```

## Estados

```vue
<KoreTransfer v-model="roles" :items="permisos" label="Permisos" readonly />
<KoreTransfer v-model="roles" :items="permisos" label="Permisos" disabled />
<KoreTransfer v-model="roles" :items="permisos" label="Permisos" required />
```

Con `readonly` las listas se leen y se filtran, pero no se marca ni se mueve nada.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `array \| null` | — | Los valores del panel de elegidos |
| `items` | `array \| object` | — | Las opciones |
| `optionValue` | `string` | — | Clave del valor. Sin ella, `value` |
| `optionLabel` | `string` | `label` | Clave de la etiqueta |
| `optionDisabled` | `string` | `disabled` | Clave que deshabilita una opción |
| `searchable` | `boolean` | — | Un buscador en cada panel. Sin ella, `ui.transfer.searchable` (`true`) |
| `titles` | `[string, string]` | — | Nombres de los paneles. Sin ella, «Disponibles» y «Seleccionados», en el idioma de la aplicación |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave con la que se busca su error |
| `id` | `string` | — | El del grupo. Sin él se genera uno |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error |
| `size` | `sm \| md \| lg` | — | Tamaño de las filas. Sin él, `form.size` (`md`) |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se lee y se envía, pero no se cambia |
| `required` | `boolean` | `false` | El formulario no se envía sin ningún elegido |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `item` | `item`, `label`, `selected` | El contenido de cada fila |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `transfer` | `valores`, `'source' \| 'target'` | Se han movido valores: a disponibles (`source`) o a elegidos (`target`) |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el panel de disponibles |

## Teclado

El tabulador entra una vez en cada panel. Dentro:

| Tecla | Qué hace |
|---|---|
| Flechas arriba y abajo | Cambia de fila |
| Mayús + flecha | Marca filas seguidas |
| Inicio, Fin | Primera y última |
| Espacio | Marca o desmarca |
| Ctrl + A (Cmd + A) | Marca todas, o las desmarca |
| Intro | Mueve lo marcado, también lo que el buscador no enseña. Sin nada marcado, la fila actual |
| Una letra | Salta a la opción que empieza así |

## Accesibilidad

- Cada panel es una lista de selección múltiple con el nombre de su título, y cada fila dice si está marcada.
- Los buscadores y los botones de mover tienen nombre propio en el idioma de la aplicación (`messages.ui.transfer_*`).
- La casilla de la cabecera marca todo lo que se ve del panel.
