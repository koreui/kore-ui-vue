# KoreDatepicker

```vue
<KoreDatepicker v-model="form.entrega" name="entrega" label="Entrega" clearable />
<KoreDatepicker v-model="form.periodo" mode="range" label="Periodo" :months="2" presets />
<KoreDatepicker v-model="form.turnos" mode="multiple" :multiple-max="5" label="Turnos" />
<KoreDatepicker v-model="form.cita" with-time label="Cita" />
<KoreDatepicker v-model="form.mes" unit="month" label="Mes de facturación" />
```

## Valor

Siempre texto, sin zona horaria: un día es un día.

| | `v-model` |
|---|---|
| Un día | `'2026-03-05'` |
| `with-time` | `'2026-03-05 14:30'` |
| `unit="month"`, `unit="year"` | `'2026-03'`, `'2026'` |
| `mode="range"` | `['2026-03-02', '2026-03-06']` |
| `mode="multiple"` | `['2026-03-02', '2026-03-10']`, en orden |
| Nada elegido | El mismo vacío que recibió: `null`, `''` o `[]`; así `isDirty` no da el formulario por tocado |

También lee `2026-03-05T14:30:00`, que es como lo devuelven Rust y PHP. **La hora se toma tal cual, sin convertir de zona**: si el servidor manda UTC (`…Z`), conviértela antes.

En Laravel para Rust se recibe con `laravel::time::civil`: `Date`, `DateTime` o `Vec<Date>` en un rango. En un formulario sin `v-model`, un rango o varios días se envían como `nombre[]`.

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `mode` | `single \| range \| multiple` | `single` | |
| `unit` | `date \| month \| year` | `date` | Qué se elige |
| `multipleMax` | `number` | — | Máximo de días con `multiple` |
| `minDate`, `maxDate` | `string` | — | `YYYY-MM-DD`; con `with-time` admiten hora |
| `disabledDates` | lista o función | — | Días, tramos `[desde, hasta]` o `(fecha) => boolean` |
| `disabledWeekdays` | `number[]` | — | 0 es domingo |
| `weekdaysOnly`, `weekendsOnly` | `boolean` | `false` | |
| `minDays`, `maxDays` | `number` | — | Longitud de un rango, contando los dos extremos |
| `initialDate` | `string` | hoy | Por dónde se abre si no hay valor |
| `locale` | `string` | `es` o `en` | Sale de `form.datepicker.locale` |
| `startOfWeek` | `number` | `1` | 0 es domingo. Sale de `form.datepicker.startOfWeek` |
| `format` | `Intl.DateTimeFormatOptions` | — | Cómo se lee la fecha elegida |
| `inline` | `boolean` | `false` | Calendario siempre a la vista |
| `months` | `number` | `1` | Meses a la vez |
| `responsive` | `boolean` | `true` | Un solo mes por debajo de 768 px |
| `showWeekNumbers` | `boolean` | `false` | Semanas ISO |
| `withTime` | `boolean` | `false` | Un reloj; en un rango, dos. No se aplica a `multiple` |
| `timeFormat` | `24 \| 12` | `24` | Sale de `form.datepicker.timeFormat` |
| `minuteStep` | `number` | `1` | |
| `minTime`, `maxTime` | `string` | — | `HH:mm`, para todos los días |
| `defaultTime` | `string` | `00:00` | La hora de un día recién elegido |
| `presets` | `boolean` o lista | `false` | Periodos de un clic, en un rango: `{ label, start, end }` |
| `helpers` | `boolean` o lista | `false` | Fechas de un clic, con `single`: `{ label, date }`. `true` pone ayer, hoy y mañana |
| `manualInput` | `boolean` | `false` | Permite escribir la fecha, con `single`. El valor cambia al salir del campo o con `Intro`; mientras, el calendario va siguiendo lo escrito |
| `requiresConfirmation` | `boolean` | `false` | El valor no cambia hasta pulsar «Aplicar» |
| `clearable`, `placeholder` | | | |

Desde una ref: `focus()`, `open()`, `close()` y `show('2026-07')`, que lleva el calendario hasta ahí sin elegir.

## Slots

`day` cambia el contenido de cada día y recibe `date`, `day`, `selected`, `disabled`, `today`, `outside` e `inRange`. `footer`, debajo del calendario, recibe `close`.

```vue
<KoreDatepicker v-model="noche" inline label="Noche">
    <template #day="{ date, day, outside }">
        <span>{{ day }}</span>
        <span v-if="!outside" class="text-[9px]">{{ precio(date) }}</span>
    </template>
</KoreDatepicker>
```

El lector de pantalla sigue oyendo la fecha completa, y después lo que añada el slot.

## Rango

El `v-model` cambia al elegir el segundo día; mientras tanto el campo enseña `10 mar 2026 – …`. Cerrar a medias deja el valor que había. Pulsar un día anterior al primero empieza otro rango.

`disabledDates` impide empezar o acabar en un día apagado, no que el rango pase por encima.

## Escribir la fecha

Con `manual-input` se acepta `2026-03-05` o el orden del idioma: en `es`, `5/3/2026`, `5-3-26` o `05032026`; en `en-US`, primero el mes. Una fecha que no existe o está fuera de los límites no cambia el valor: se queda escrita, con el campo marcado y el motivo debajo, e Intro no envía el formulario hasta corregirla. Lo mismo en `KoreTimePicker`. Con el dedo, el calendario se abre desde el icono.

## Teclado

| Tecla | Acción |
|---|---|
| `↓` en el campo | Abre |
| Flechas | Un día; arriba y abajo, una semana |
| `Inicio`, `Fin` | Principio y final de la semana |
| `Re Pág`, `Av Pág` | Un mes; con `Mayús`, un año |
| `Intro`, `Espacio` | Elige |
| `Escape` | De los meses o años vuelve a los días; ahí, cierra |

El título del calendario sube a los meses y, de ahí, a los años.

## Novedades frente a kore-ui

- `unit` para meses y años, `minDays` y `maxDays`, `disabledDates` como función, límites con hora, `initialDate` y `format`.
- En un rango con hora, una para cada extremo. `minuteStep`, `minTime`, `maxTime` y `defaultTime`.
- `helpers` admite una lista propia. Slots `day` y `footer`.
- Al escribir se sigue el orden de fecha del idioma, no solo día/mes/año. `5/3/26` es 2026.
- El panel no se sale de la pantalla: si no cabe encima ni debajo, tapa el campo.

## Diferencias con el original

- Con dos meses no se pintan los días de relleno: saldrían dos veces.
- El `locale` es fijo y no el del navegador: el servidor no lo conoce y el SSR pintaría otro texto.
- «Hoy» se marca al montar, porque depende de la zona del usuario.
- Los días de otros meses van en gris pleno y no al 50 %, que no llega al contraste mínimo.
- La fecha con hora se escribe como la da `Intl`: «15 de diciembre de 2026, 13:01», sin «a las».
