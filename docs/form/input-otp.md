# KoreInputOtp

Campo de código con una casilla por carácter, para códigos de verificación y PIN. Por dentro es un solo `<input>` con las casillas dibujadas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreInputOtp } from '@kore-ui/vue';
import { ref } from 'vue';

const codigo = ref('');
</script>

<template>
    <KoreInputOtp v-model="codigo" name="codigo" label="Código de verificación" />
</template>
```

El `v-model` es un solo texto, como `'482913'`. Al teclear pasa a la casilla siguiente, y un código entero pegado, o propuesto por el móvil, se reparte entre las casillas. Los espacios y guiones se descartan.

## Solo números

`numeric` rechaza lo que no sea una cifra y saca el teclado numérico en el móvil. `uppercase` pasa lo escrito a mayúsculas.

## Caracteres ocultos

`masked` oculta lo escrito, como en una contraseña.

## Separador

`separator-after` dibuja un guion detrás de esa casilla, o de las de una lista. No forma parte del valor.

```vue
<KoreInputOtp v-model="codigo" :length="6" :separator-after="[2, 4]" />
```

## Estados

```vue
<KoreInputOtp label="Deshabilitado" :length="4" disabled />
<KoreInputOtp label="Obligatorio" :length="4" required />
<KoreInputOtp label="Con error" :length="4" error="Código inválido" />
<KoreInputOtp label="Grande" :length="4" size="lg" />
```

Con `required`, el navegador no deja enviar un código incompleto. Con `readonly` no se edita, pero se envía.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| null` | — | El código |
| `length` | `number` | `6` | Casillas |
| `numeric` | `boolean` | `false` | Solo cifras |
| `uppercase` | `boolean` | `false` | Pasa a mayúsculas |
| `masked` | `boolean` | `false` | Oculta lo escrito |
| `separatorAfter` | `number \| number[]` | — | Guion detrás de esas casillas |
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

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `complete` | el código | Se han llenado todas las casillas |

## Métodos

Con una `ref`: `focus()` y `clear()`, que lo vacía y vuelve a la primera casilla. Sirve cuando el servidor rechaza el código:

```ts
form.post('/verificar', { onError: () => otp.value?.clear() });
```

## Teclado

| Tecla | Acción |
|---|---|
| `←`, `→` | Casilla anterior o siguiente |
| `Inicio`, `Fin` | Primera casilla y la siguiente al último carácter |
| `Retroceso`, `Supr` | Borra un carácter; los de después se desplazan |

Lo que se teclea sustituye al carácter de la casilla activa.

## Accesibilidad

- Un lector de pantalla anuncia un solo campo. Sin `label`, se llama «Código» (`messages.vue.code`).
- Lleva `autocomplete="one-time-code"`, para que el móvil proponga el código recibido.
- Con error lleva `aria-invalid="true"` y el mensaje se anuncia.
