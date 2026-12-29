# KoreNumber

```vue
<KoreNumber v-model="form.cantidad" name="cantidad" label="Cantidad" :min="1" :max="99" />
<KoreNumber v-model="form.peso" label="Peso" :step="0.25" suffix="kg" :controls="false" />
<KoreNumber v-model="form.importe" label="Importe" mode="currency" currency="MXN" locale="es-MX" />
```

El `v-model` es siempre `number` o `null`. Admite recibir el número como cadena, que es como Laravel envía un `Decimal`, y no lo cambia si solo se pasa por el campo.

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `min`, `max` | `number` | — | Límites. Se aplican al salir del campo o al pulsar Intro |
| `step` | `number` | `1` | Cuánto suman los botones y las flechas |
| `controls` | `boolean` | `true` | Botones «−» y «+». Mantenidos, repiten |
| `block` | `boolean` | `false` | Con botones, el campo ocupa lo justo; así, todo el ancho |
| `mode` | `decimal \| currency` | `decimal` | |
| `currency` | `string` | `USD` | Código ISO 4217. Sale de `form.number.currency` |
| `locale` | `string` | `es` o `en` | Cómo se escribe el número: `es-MX`, `de-DE`. Sale de `form.number.locale` |
| `precision` | `number` | automática | Decimales |
| `grouping` | `boolean` | solo en moneda | Separador de miles al salir del campo |
| `prefix`, `suffix` | `string` | — | Adornos pegados al campo |

Slots: `prefix` y `suffix`. Desde una ref: `focus()`, `select()` e `input`.

**Conviene fijar `form.number.locale`** en `createKoreUi()`. Con `es` a secas se escribe como en España: `1234,50 €`.

## Decimales

- Con un `step` entero no hay decimales: es un contador, y `9,5` se redondea a 10 al salir. Con `:step="0.25"`, dos; con `0.001`, tres.
- En moneda, los de la moneda: dos en euros, ninguno en yenes. Ahí el `step` no influye.
- `precision` manda sobre lo anterior.

## Qué se puede escribir

`1.234,50`, `1,234.50` y `12.5` se entienden en cualquier idioma, también pegados con su símbolo. Si solo hay un separador, no es el decimal del idioma y deja tres cifras detrás, se toma como de miles: en español, `1.234` es mil doscientos treinta y cuatro.

## Teclado

`↑` y `↓` suman y restan un paso; `Re Pág` y `Av Pág`, diez. Los botones quedan fuera del orden de tabulación. La rueda del ratón no cambia el valor.

## Novedades frente a kore-ui

- `block`.
- `prefix`, `suffix`, `locale` y `grouping` funcionan también sin moneda.
- Flechas, página arriba y abajo, y botones que se deshabilitan al llegar al límite.
- Los decimales salen de la moneda.

## Diferencias con el original

- El campo es siempre de texto con `role="spinbutton"`, no `type="number"`: ese no deja escribir la coma en todos los navegadores y cambia con la rueda.
- Al salir se corrige al límite más cercano también fuera del modo moneda.
- El número viaja en un campo oculto con el `name`, sin formato.
