# KoreTimePicker

Campo para elegir una hora, sin fecha, con botones para subir y bajar horas y minutos. Para fecha y hora, usa [KoreDatepicker](datepicker.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreTimePicker } from '@kore-ui/vue';
import { ref } from 'vue';

const apertura = ref<string | null>(null);
</script>

<template>
    <KoreTimePicker v-model="apertura" name="apertura" label="Apertura" clearable />
</template>
```

El `v-model` es `'HH:mm'` en 24 horas, se enseñe como se enseñe, o `null`. También lee `HH:mm:ss`, que es como lo devuelven Rust y las columnas `TIME`. En Laravel para Rust se recibe con `laravel::time::civil::Time`.

## Formato de 12 horas

`time-format="12"` añade el botón AM/PM.

```vue
<KoreTimePicker v-model="salida" label="Salida" time-format="12" />
```

## Paso, límites y hora inicial

```vue
<KoreTimePicker v-model="cita" label="Cita" :minute-step="15" min-time="09:00" max-time="18:00" default-time="09:00" />
```

`defaultTime` es la hora que pone la primera pulsación cuando el campo está vacío.

## Hora actual y escritura a mano

`now` añade un botón con la hora actual. `manualInput` permite escribirla en el campo (`9:05`, `0905`, `9:05 pm`); el valor cambia al salir o con `Intro`.

```vue
<KoreTimePicker v-model="llegada" label="Llegada" manual-input now />
```

## Estados

```vue
<KoreTimePicker v-model="hora" label="Hora" disabled />
<KoreTimePicker v-model="hora" label="Hora" readonly />
<KoreTimePicker v-model="hora" label="Hora" required />
<KoreTimePicker v-model="hora" label="Hora" error="Este campo es obligatorio." />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| null` | — | La hora, `HH:mm` |
| `placeholder` | `string` | — | Texto sin hora elegida |
| `clearable` | `boolean` | `false` | Botón de limpiar |
| `timeFormat` | `24 \| 12` | `24` | Cómo se enseña. Sale de `form.datepicker.timeFormat` |
| `minuteStep` | `number` | `1` | Minutos por pulsación |
| `minTime` | `string` | — | La hora más temprana, `HH:mm` |
| `maxTime` | `string` | — | La hora más tardía, `HH:mm` |
| `defaultTime` | `string` | `00:00` | La hora de la primera pulsación |
| `now` | `boolean` | `false` | Botón con la hora actual |
| `manualInput` | `boolean` | `false` | Permite escribir la hora |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave del error |
| `id` | `string` | generado | El del control |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Tamaño |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | No abre el panel, pero se envía |
| `required` | `boolean` | `false` | El formulario no se envía sin hora |
| `animated` | `boolean` | `true` | `false` apaga las transiciones del campo y del panel |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el campo |
| `open()` | Abre el panel |
| `close()` | Lo cierra |

## Teclado

`↓` abre el panel y lleva a la hora. Dentro, `↑` y `↓` suman y restan, y también se pueden teclear las cifras: al completar la hora se pasa a los minutos. `Intro` y `Escape` cierran. Los botones, mantenidos, repiten. En pantallas táctiles, abrir el panel no saca el teclado: aparece al tocar una cifra.

## Accesibilidad

- El panel tiene `role="dialog"` y se nombra con `messages.form.choose_time`.
- Los botones de horas, minutos, AM/PM y limpiar tienen nombre en el idioma de la aplicación (`messages.form`).
