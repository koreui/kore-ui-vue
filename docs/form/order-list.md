# KoreOrderList

Lista cuyos elementos se ordenan arrastrándolos o con botones de subir y bajar. Sirve para prioridades, pasos de un flujo o cualquier secuencia que decide quien la usa. Es un campo de formulario; para ordenar objetos completos fuera de un formulario, usa [KoreSortable](../ui/sortable.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreOrderList } from '@kore-ui/vue';
import { ref } from 'vue';

const turnos = ref<string[]>([]);
</script>

<template>
    <KoreOrderList v-model="turnos" name="turnos" label="Turnos" :items="{ m: 'Mañana', t: 'Tarde', n: 'Noche' }" />
</template>
```

El `v-model` es la lista de valores en orden. Lo que esté en `items` y no en él sale al final, y lo que ya no exista no se enseña; el `v-model` no cambia hasta que se mueve algo. Con `name`, el formulario envía siempre el orden que se ve, como `nombre[]`.

## Opciones

`items` admite los mismos formatos que las opciones de [KoreSelect](select.md#formato-de-las-opciones). Con otras claves que `value` y `label`, dilas en `option-value` y `option-label`:

```vue
<KoreOrderList v-model="orden" :items="pasos" option-value="id" option-label="nombre" />
```

## Sin arrastre

`:reorderable="false"` quita el asa y el arrastre; quedan los botones de subir y bajar. Para que el orden no se pueda cambiar, usa `readonly` o `disabled`.

```vue
<KoreOrderList v-model="pasos" label="Pasos de aprobación" :items="opciones" :reorderable="false" />
```

## Contenido de cada fila

El slot `item` sustituye a la etiqueta:

```vue
<KoreOrderList v-model="orden" :items="personas">
    <template #item="{ item, label, index }">{{ index + 1 }}. {{ label }} · {{ item.cargo }}</template>
</KoreOrderList>
```

## Estados

```vue
<KoreOrderList v-model="orden" :items="pasos" label="Pasos" readonly />
<KoreOrderList v-model="orden" :items="pasos" label="Pasos" disabled />
<KoreOrderList v-model="orden" :items="pasos" label="Pasos" error="Deja el cierre al final." />
```

Siempre tiene un valor, así que `required` solo pone el asterisco en la etiqueta.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `array \| null` | — | Los valores, en orden |
| `items` | `array \| object` | — | Las opciones |
| `optionValue` | `string` | — | Clave del valor. Sin ella, `value` |
| `optionLabel` | `string` | `label` | Clave de la etiqueta |
| `reorderable` | `boolean` | `true` | Con `false` no se arrastra: quedan los botones |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave con la que se busca su error |
| `id` | `string` | — | El de la lista. Sin él se genera uno |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error |
| `size` | `sm \| md \| lg` | — | Tamaño de la letra. Sin él, `form.size` (`md`) |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se ve y se envía, pero no se cambia |
| `required` | `boolean` | `false` | Marca la etiqueta con un asterisco |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `item` | `item`, `label`, `index` | El contenido de cada fila |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el primer botón de la lista |

## Teclado

- Los botones de subir y bajar ordenan la lista sin ratón. El foco sigue al botón y la posición nueva se anuncia.
- Con arrastre, cada asa también se usa con el teclado: flechas arriba y abajo, Inicio y Fin.

## Accesibilidad

- El asa y los dos botones tienen nombre propio con la etiqueta de su fila, en el idioma de la aplicación.
- En la primera fila el botón de subir está desactivado, y en la última, el de bajar.
