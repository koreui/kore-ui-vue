# KoreDatepicker

Selector de fechas con calendario: una fecha, un rango o varias sueltas, con hora opcional. También elige meses y años.

## Uso básico

```vue
<script setup lang="ts">
import { KoreDatepicker } from '@kore-ui/vue';
import { ref } from 'vue';

const entrega = ref<string | null>(null);
</script>

<template>
    <KoreDatepicker v-model="entrega" name="entrega" label="Entrega" clearable />
</template>
```

El texto del campo se escribe con `Intl.DateTimeFormat` según `locale`, y `format` cambia sus opciones.

## Valor

El `v-model` es siempre texto, sin zona horaria: un día es un día.

| Caso | `v-model` |
|---|---|
| Un día | `'2026-03-05'` |
| `with-time` | `'2026-03-05 14:30'` |
| `unit="month"`, `unit="year"` | `'2026-03'`, `'2026'` |
| `mode="range"` | `['2026-03-02', '2026-03-06']` |
| `mode="multiple"` | `['2026-03-02', '2026-03-10']`, en orden |
| Nada elegido | El mismo vacío que recibió: `null`, `''` o `[]`; así `isDirty` de Inertia no da el formulario por tocado |

También lee `2026-03-05T14:30:00`, que es como lo devuelven Rust y PHP. **La hora se toma tal cual, sin convertir de zona**: si el servidor manda UTC (`…Z`), conviértela antes.

En un formulario sin `v-model` viaja en campos ocultos con el `name`; un rango o varios días se envían como `nombre[]`. En Laravel para Rust se reciben con `laravel::time::civil`: `Date`, `DateTime` o `Vec<Date>`.

## Rango de fechas

Con `mode="range"` se eligen el inicio y el fin. El `v-model` cambia al elegir el segundo día; mientras, el campo enseña `10 mar 2026 – …`. Cerrar a medias deja el valor que había. Pulsar un día anterior al primero empieza otro rango. `min-days` y `max-days` acotan su longitud, contando los dos extremos.

## Varias fechas

`mode="multiple"` elige días sueltos, y `multiple-max` limita cuántos.

## Meses y años

`unit="month"` y `unit="year"` eligen un mes o un año en lugar de un día.

```vue
<KoreDatepicker v-model="mes" unit="month" label="Mes de facturación" />
```

## Fecha y hora

`with-time` añade un reloj bajo el calendario; en un rango, uno por extremo. No se aplica a `multiple`. `time-format="12"` usa AM/PM, `minute-step` fija el salto de los minutos, `min-time` y `max-time` acotan la hora y `default-time` es la que toma un día recién elegido.

## Rangos predefinidos

`presets` añade periodos de un clic a un rango. Con `true` salen Hoy, Últimos 7 días, Últimos 30 días, Este mes, Mes pasado y Este año. También admite una lista propia:

```vue
<KoreDatepicker
    v-model="periodo"
    mode="range"
    label="Trimestre"
    :presets="[
        { label: 'Primer trimestre', start: '2026-01-01', end: '2026-03-31' },
        { label: 'Segundo trimestre', start: '2026-04-01', end: '2026-06-30' },
    ]"
/>
```

## Botones Ayer, Hoy y Mañana

`helpers` añade fechas de un clic con `mode="single"`. Con `true` son ayer, hoy y mañana; también admite una lista de `{ label, date }`. No sale el que caiga en una fecha deshabilitada.

## Varios meses

`months` enseña varios meses uno junto a otro. Por debajo de 768 px se ve uno solo, salvo con `:responsive="false"`.

## Calendario en línea

Con `inline` el calendario queda siempre a la vista, sin campo ni desplegable.

## Restricciones

```vue
<KoreDatepicker label="Solo este año" min-date="2026-01-01" max-date="2026-12-31" />
<KoreDatepicker label="Días hábiles" weekdays-only />
<KoreDatepicker label="Reserva" :disabled-dates="['2026-12-25', ['2026-08-01', '2026-08-15']]" />
<KoreDatepicker label="Entrega" :disabled-weekdays="[0, 3]" />
```

`disabledDates` admite días, tramos `[desde, hasta]` o una función `(fecha) => boolean`. Impide empezar o acabar un rango en un día apagado, no que el rango pase por encima. En `disabledWeekdays`, 0 es domingo.

## Números de semana

`show-week-numbers` añade una columna con la semana ISO 8601.

## Entrada manual

Con `manual-input`, y `mode="single"`, la fecha también se escribe en el campo: como `2026-03-05` o en el orden del idioma (en `es`, `5/3/2026`, `5-3-26` o `05032026`; en `en-US`, primero el mes). El valor cambia al salir del campo o con `Intro`. Una fecha que no existe o está fuera de los límites no cambia el valor: se queda escrita, con el campo marcado, y el formulario no se envía hasta corregirla. Con el dedo, el calendario se abre desde el icono.

## Confirmación

Con `requires-confirmation` la fecha no se aplica hasta pulsar «Aplicar»; «Cancelar» la descarta.

## Estados

```vue
<KoreDatepicker label="Deshabilitado" disabled placeholder="No disponible" />
<KoreDatepicker label="Obligatorio" required />
<KoreDatepicker label="Con error" error="Selecciona una fecha" />
<KoreDatepicker label="Grande" size="lg" />
```

Con `readonly` no se abre el calendario, pero el valor se envía.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| string[] \| null` | — | Ver [Valor](#valor) |
| `mode` | `single \| range \| multiple` | — | Sin ella, `single` |
| `unit` | `date \| month \| year` | `date` | Qué se elige |
| `multipleMax` | `number` | — | Máximo de días con `multiple` |
| `minDate` | `string` | — | `YYYY-MM-DD`; con `with-time` admite hora |
| `maxDate` | `string` | — | Como `minDate` |
| `disabledDates` | lista o función | — | Días, tramos o `(fecha) => boolean` |
| `disabledWeekdays` | `number[]` | — | 0 es domingo |
| `weekdaysOnly` | `boolean` | `false` | Solo de lunes a viernes |
| `weekendsOnly` | `boolean` | `false` | Solo sábados y domingos |
| `minDays` | `number` | — | Longitud mínima de un rango |
| `maxDays` | `number` | — | Longitud máxima de un rango |
| `initialDate` | `string` | — | Por dónde se abre si no hay valor. Sin ella, hoy |
| `locale` | `string` | — | Etiqueta BCP 47. Sin ella, `form.datepicker.locale` |
| `startOfWeek` | `number` | — | 0 es domingo. Sin ella, `form.datepicker.startOfWeek` |
| `format` | `Intl.DateTimeFormatOptions` | — | Cómo se lee la fecha elegida |
| `placeholder` | `string` | — | Texto sin fecha elegida |
| `clearable` | `boolean` | `false` | Botón para quitar la fecha |
| `inline` | `boolean` | `false` | Calendario siempre a la vista |
| `months` | `number` | `1` | Meses a la vez |
| `responsive` | `boolean` | `true` | Un solo mes por debajo de 768 px |
| `showWeekNumbers` | `boolean` | `false` | Semanas ISO |
| `withTime` | `boolean` | `false` | Añade la hora |
| `timeFormat` | `24 \| 12` | — | Sin ella, `form.datepicker.timeFormat` |
| `minuteStep` | `number` | `1` | Salto de los minutos |
| `minTime` | `string` | — | `HH:mm`, para todos los días |
| `maxTime` | `string` | — | `HH:mm`, para todos los días |
| `defaultTime` | `string` | `00:00` | La hora de un día recién elegido |
| `presets` | `boolean` o lista | `false` | Periodos de un clic, en un rango |
| `helpers` | `boolean` o lista | `false` | Fechas de un clic, con `single` |
| `manualInput` | `boolean` | `false` | Permite escribir la fecha, con `single` |
| `requiresConfirmation` | `boolean` | `false` | El valor no cambia hasta pulsar «Aplicar» |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave con la que se busca su error |
| `id` | `string` | generado | El del control |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | — | Tamaño. Sin ella, el de `form.size` |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se lee y se envía, pero no se cambia |
| `required` | `boolean` | `false` | Asterisco en la etiqueta y el formulario no se envía vacío |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Configuración

En `createKoreUi({ form: { datepicker: { … } } })`. Los comparte [`KoreTimePicker`](time-picker.md).

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.datepicker.locale` | `string` | `es` o `en` | El de `form.number.locale` y, sin él, el idioma de la librería |
| `form.datepicker.startOfWeek` | `number` | `1` | Primer día de la semana. 0 es domingo |
| `form.datepicker.timeFormat` | `24 \| 12` | `24` | Formato de la hora |

Los textos de los botones y de los rangos predefinidos salen de `messages.form` y `messages.vue`.

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `day` | `date`, `day`, `selected`, `disabled`, `today`, `outside`, `inRange` | El contenido de cada día |
| `footer` | `close` | Debajo del calendario |

```vue
<KoreDatepicker v-model="noche" inline label="Noche">
    <template #day="{ date, day, outside }">
        <span>{{ day }}</span>
        <span v-if="!outside" class="text-[9px]">{{ precio(date) }}</span>
    </template>
</KoreDatepicker>
```

El lector de pantalla sigue oyendo la fecha completa, y después lo que añada el slot.

## Métodos

Con una `ref`: `focus()`, `open()`, `close()` y `show('2026-07')`, que lleva el calendario hasta ahí sin elegir.

## Teclado

| Tecla | Acción |
|---|---|
| `↓` en el campo | Abre |
| Flechas | Un día; arriba y abajo, una semana |
| `Inicio`, `Fin` | Principio y final de la semana |
| `Re Pág`, `Av Pág` | Un mes; con `Mayús`, un año |
| `Intro`, `Espacio` | Elige |
| `Escape` | De los meses o los años vuelve a los días; ahí, cierra |

El título del calendario sube a los meses y, de ahí, a los años.

## Accesibilidad

- Sin `manual-input`, el campo es un botón con `role="combobox"` que abre un `role="dialog"`.
- Los días se anuncian con la fecha completa.
- Con error, el campo lleva `aria-invalid` y el mensaje se anuncia.
