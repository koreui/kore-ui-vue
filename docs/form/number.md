# KoreNumber

Campo numérico con botones para sumar y restar y un modo moneda: cantidades, precios y cualquier valor que solo admite números.

## Uso básico

```vue
<script setup lang="ts">
import { KoreNumber } from '@kore-ui/vue';
import { ref } from 'vue';

const cantidad = ref<number | null>(null);
</script>

<template>
    <KoreNumber v-model="cantidad" name="cantidad" label="Cantidad" />
</template>
```

El `v-model` es `number` o `null`. Admite recibir el número como cadena, que es como Laravel envía un `Decimal`, y no lo cambia si solo se pasa por el campo. En un formulario HTML viaja sin formato en un campo oculto con el `name`.

Los botones mantenidos pulsados repiten. Como ahí no se teclea, se emite `change` en el `<input>` al soltar el botón; tras usar las flechas, al salir del campo.

## Mínimo y máximo

`min` y `max` acotan el valor. Se aplican al salir del campo o al pulsar Intro, para que se pueda teclear el «1» de un mínimo de 10.

## Paso

`step` es lo que suman o restan los botones y decide los decimales:

- Con un `step` entero no hay decimales: es un contador, y `9,5` se redondea a 10 al salir. Con `:step="0.25"`, dos; con `0.001`, tres.
- En moneda, los de la moneda: dos en euros, ninguno en yenes. Ahí el `step` no influye.
- `precision` manda sobre lo anterior.

## Sin botones

`:controls="false"` los quita. Con botones, el campo ocupa lo justo; con `block`, todo el ancho.

## Modo moneda

Con `mode="currency"` el número se escribe como moneda. Al entrar en el campo se ve sin símbolo para editarlo, y al salir se vuelve a formatear.

## Otras monedas

`currency` es el código ISO 4217 y `locale`, la etiqueta BCP 47 con la que se escribe el número.

```vue
<KoreNumber v-model="importe" label="Monto" mode="currency" currency="MXN" locale="es-MX" :controls="false" />
```

**Conviene fijar `form.number.locale`** en `createKoreUi()`. De fábrica es `es` o `en`, y `es` a secas escribe como en España: `1234,50 €`.

## Prefijo y sufijo

Textos pegados al campo, fuera del valor. También como slots.

```vue
<KoreNumber v-model="peso" label="Peso" :step="0.25" suffix="kg" :controls="false" />
```

## Qué se puede escribir

`1.234,50`, `1,234.50` y `12.5` se entienden en cualquier idioma, también pegados con su símbolo. Si solo hay un separador, no es el decimal del idioma y deja tres cifras detrás, se toma como de miles: en español, `1.234` es mil doscientos treinta y cuatro.

## Estados

```vue
<KoreNumber label="Deshabilitado" disabled :model-value="42" />
<KoreNumber label="Solo lectura" readonly :model-value="100" />
<KoreNumber label="Obligatorio" required />
<KoreNumber label="Con error" error="El valor debe ser mayor a 0" />
<KoreNumber label="Grande" size="lg" />
```

En solo lectura los botones tampoco cambian el valor.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `number \| string \| null` | — | El valor. Escribe `number` o `null` |
| `min` | `number` | — | Mínimo |
| `max` | `number` | — | Máximo |
| `step` | `number` | `1` | Cuánto suman los botones y las flechas |
| `controls` | `boolean` | `true` | Botones «−» y «+» |
| `block` | `boolean` | `false` | Con botones, todo el ancho |
| `mode` | `decimal \| currency` | `decimal` | Número o importe |
| `currency` | `string` | — | Código ISO 4217. Sin ella, `form.number.currency` |
| `locale` | `string` | — | Etiqueta BCP 47. Sin ella, `form.number.locale` |
| `precision` | `number` | — | Decimales. Sin ella, según la moneda o el `step` |
| `grouping` | `boolean` | — | Separador de miles fuera del campo. Sin ella, solo en moneda |
| `prefix` | `string` | — | Texto pegado al principio |
| `suffix` | `string` | — | Texto pegado al final |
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

En `createKoreUi({ form: { number: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.number.currency` | `string` | `USD` | Moneda del modo moneda |
| `form.number.locale` | `string` | `es` o `en` | Cómo se escriben los números. De fábrica, el idioma de la librería |
| `form.number.precision` | `number \| null` | `null` | Decimales en moneda y con un `step` decimal. `null` los deduce |

## Slots

| Slot | Descripción |
|---|---|
| `prefix` | En el lugar del texto de `prefix` |
| `suffix` | En el lugar del texto de `suffix` |

## Métodos

Con una `ref`: `focus()`, `select()` e `input`, el elemento.

## Teclado

| Tecla | Acción |
|---|---|
| `↑`, `↓` | Suman y restan un paso |
| `Re Pág`, `Av Pág` | Diez pasos |
| `Intro` | Aplica los límites |

La rueda del ratón no cambia el valor. Los botones quedan fuera del orden de tabulación.

## Accesibilidad

- El campo es de texto con `role="spinbutton"` y `aria-valuenow`, `aria-valuemin` y `aria-valuemax`.
- Los botones se llaman como dicen `messages.form.increment` y `messages.form.decrement`.
- Con error lleva `aria-invalid="true"` y el mensaje se anuncia.
