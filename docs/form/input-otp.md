# KoreInputOtp

```vue
<KoreInputOtp v-model="form.codigo" name="codigo" label="Código" numeric :separator-after="3" @complete="form.post('/verificar')" />
```

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `length` | `number` | `6` | Casillas |
| `numeric` | `boolean` | `false` | Solo cifras, con el teclado numérico |
| `uppercase` | `boolean` | `false` | Pasa a mayúsculas |
| `masked` | `boolean` | `false` | Oculta lo escrito |
| `separatorAfter` | `number` o lista | — | Un guion detrás de esas casillas |

`complete` se emite al llenarse, con el código. Desde una ref: `focus()` y `clear()`, que lo vacía y vuelve a la primera casilla:

```ts
form.post('/verificar', { onError: () => otp.value?.clear() });
```

## Teclado

Las flechas, `Inicio` y `Fin` mueven la casilla activa, y lo que se teclea la sustituye. Un código entero pegado sustituye al que hubiera; los espacios y guiones se descartan.

## Novedades frente a kore-ui

- `uppercase`, varios separadores, `complete` y `clear()`.

## Diferencias con el original

- Es un solo `<input>` con las casillas dibujadas, no uno por casilla: el código que propone el móvil entra entero y un lector de pantalla anuncia un campo, no seis.
