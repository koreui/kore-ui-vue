# KoreTimePicker

```vue
<KoreTimePicker v-model="form.apertura" name="apertura" label="Apertura" :minute-step="15" />
<KoreTimePicker v-model="form.salida" label="Salida" time-format="12" manual-input now />
```

El `v-model` es `'HH:mm'` en 24 horas, se enseñe como se enseñe, o `null`. También lee `HH:mm:ss`, que es como lo devuelven Rust y las columnas `TIME`. En Laravel para Rust se recibe con `laravel::time::civil::Time`.

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `timeFormat` | `24 \| 12` | `24` | Con `12`, botón AM/PM. Sale de `form.datepicker.timeFormat` |
| `minuteStep` | `number` | `1` | |
| `minTime`, `maxTime` | `string` | — | `HH:mm` |
| `defaultTime` | `string` | `00:00` | La hora que pone la primera pulsación |
| `now` | `boolean` | `false` | Un botón con la hora actual |
| `manualInput` | `boolean` | `false` | Permite escribirla en el campo: `9:05`, `0905`, `9:05 pm`. El valor cambia al salir o con `Intro` |
| `clearable`, `placeholder` | | | |

Desde una ref: `focus()`, `open()` y `close()`.

## Teclado

`↓` abre el panel y lleva a la hora. Dentro, `↑` y `↓` suman y restan, y también se pueden teclear las cifras: al completar la hora se pasa a los minutos. `Intro` y `Escape` cierran. Los botones, mantenidos, repiten. En pantallas táctiles, abrir el panel no saca el teclado: aparece al tocar una cifra.

## Novedades frente a kore-ui

- `minTime`, `maxTime`, `defaultTime`, `now` y `manualInput`.
- La hora y los minutos se pueden teclear.

## Diferencias con el original

- Con el campo vacío, la primera pulsación pone `defaultTime` en vez de sumar sobre las 00:00.
- Las cifras vacías se ven como `--`, no como `00`.
