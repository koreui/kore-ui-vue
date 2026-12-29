# KoreMaskable

Campo de texto que da formato a lo que se escribe según una máscara: teléfonos, códigos postales, identificadores fiscales.

## Uso básico

```vue
<script setup lang="ts">
import { KoreMaskable } from '@kore-ui/vue';
import { ref } from 'vue';

const telefono = ref('');
</script>

<template>
    <KoreMaskable v-model="telefono" name="telefono" label="Teléfono" mask="(##) ####-####" />
</template>
```

Sin `placeholder`, el campo enseña la máscara con los huecos marcados: `(__) ____-____`. Si la máscara solo admite cifras, el móvil saca el teclado numérico.

El `v-model` lleva solo lo que ha puesto el usuario, `5512345678`. Con `emit-formatted`, `(55) 1234-5678`. En un formulario HTML se envía lo mismo que dice el `v-model`.

## Símbolos de la máscara

| Carácter | Acepta |
|---|---|
| `#` | Una cifra |
| `A` | Una letra |
| `!` | Una letra, que pasa a mayúscula |
| `*` | Cualquier carácter |
| `\` | Lo siguiente es literal: `\#` |

Lo demás son literales. `tokens` añade caracteres propios, o cambia los de siempre:

```vue
<KoreMaskable v-model="mac" mask="HH:HH:HH" :tokens="{ H: { test: /[0-9a-f]/i, transform: (c) => c.toUpperCase() } }" />
```

Un número pegado o llegado del servidor puede traer el prefijo de la máscara: `+525512345678` entra bien en `+52 ## #### ####`. Se reconoce por el `+` o porque sobran cifras.

## Varias máscaras

Con una lista, se usa la más corta en la que cabe lo escrito.

```vue
<KoreMaskable v-model="tarjeta" label="Tarjeta" :mask="['#### ###### #####', '#### #### #### ####']" />
```

## Iconos y botón de limpiar

`icon` e `icon-right` reciben un componente, como los de Lucide, o el nombre con el que se registró en `createKoreUi({ icons })`. `clearable` añade un botón que vacía el campo.

## Borrar si está incompleto

Con `auto-clear`, al salir del campo se borra lo escrito si no llena todos los huecos.

## Estados

```vue
<KoreMaskable label="Deshabilitado" mask="#####" disabled />
<KoreMaskable label="Solo lectura" mask="#####" readonly />
<KoreMaskable label="Obligatorio" mask="#####" required />
<KoreMaskable label="Con error" mask="#####" error="Este campo es obligatorio" />
<KoreMaskable label="Grande" mask="#####" size="lg" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| null` | — | El valor |
| `mask` | `string \| string[]` | obligatoria | La máscara, o varias |
| `tokens` | `Record<string, RegExp \| { test, transform }>` | — | Símbolos propios |
| `emitFormatted` | `boolean` | — | El valor lleva los literales. Sin ella, `form.maskable.emitFormatted` |
| `slotChar` | `string` | — | El hueco del marcador de posición. Sin ella, `form.maskable.slotChar` |
| `autoClear` | `boolean` | — | Vacía al salir un campo a medias. Sin ella, `form.maskable.autoClear` |
| `placeholder` | `string` | — | Sin ella, la máscara |
| `icon` | `Component \| string` | — | Icono a la izquierda |
| `iconRight` | `Component \| string` | — | Icono a la derecha |
| `clearable` | `boolean` | `false` | Botón de vaciar |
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

En `createKoreUi({ form: { maskable: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.maskable.slotChar` | `string` | `_` | Valor de `slotChar` |
| `form.maskable.autoClear` | `boolean` | `false` | Valor de `autoClear` |
| `form.maskable.emitFormatted` | `boolean` | `false` | Valor de `emitFormatted` |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `complete` | el valor | La máscara se ha llenado |
| `clear` | — | Se ha vaciado con el botón |

## Métodos

Con una `ref`: `focus()`, `select()` e `input`, el elemento.

## Accesibilidad

- La etiqueta va unida al campo con `for` e `id`.
- Con error lleva `aria-invalid="true"` y el mensaje se anuncia.
- El botón de vaciar se llama como dice `messages.form.clear`.
