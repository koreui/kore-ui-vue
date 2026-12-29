# KoreTextarea

Campo de texto de varias líneas, que puede crecer con el contenido y contar los caracteres.

## Uso básico

```vue
<script setup lang="ts">
import { KoreTextarea } from '@kore-ui/vue';
import { ref } from 'vue';

const notas = ref('');
</script>

<template>
    <KoreTextarea v-model="notas" name="notas" label="Notas" placeholder="Algo que debamos saber…" />
</template>
```

Cualquier atributo que no sea una prop va al `<textarea>`. `v-model` admite `.trim`.

## Altura automática

Con `autoResize` crece y encoge con el contenido; `maxRows` es a partir de cuántas filas se desplaza. El campo llega del servidor ya con su tamaño, se ajusta al cambiar de ancho y funciona dentro de un modal cerrado. Sin `autoResize`, se puede estirar a mano a lo alto.

```vue
<KoreTextarea v-model="mensaje" label="Mensaje" auto-resize :rows="1" :max-rows="8" />
```

## Contador de caracteres

`maxLength` limita los caracteres y enseña «escritos/máximo» bajo el campo, con la ayuda a la izquierda. `counter` cuenta sin límite.

```vue
<KoreTextarea v-model="titular" label="Titular" :max-length="280" hint="Que sea corto" />
<KoreTextarea v-model="bio" label="Biografía" counter />
```

Con límite se cuenta como `maxlength`, donde un emoji ocupa dos.

## Esperar antes de actualizar

Con `debounce`, el `v-model` cambia cuando pasan esos milisegundos sin teclear, o al salir del campo. `flush()` lo actualiza en el momento.

```vue
<KoreTextarea v-model="borrador" label="Borrador" :debounce="500" />
```

## Estados

```vue
<KoreTextarea v-model="texto" label="Texto" disabled />
<KoreTextarea v-model="texto" label="Texto" readonly />
<KoreTextarea v-model="texto" label="Texto" required />
<KoreTextarea v-model="texto" label="Texto" error="Este campo es obligatorio." />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| null` | — | El texto. Admite `.trim` |
| `rows` | `number` | `4` | Filas iniciales. Sale de `form.textarea.rows` |
| `autoResize` | `boolean` | `false` | Crece y encoge con el contenido |
| `maxRows` | `number` | — | Con `autoResize`, filas a partir de las que se desplaza |
| `maxLength` | `number` | — | Límite de caracteres, con contador |
| `counter` | `boolean` | `false` | Contador sin límite |
| `debounce` | `number` | — | Milisegundos sin teclear antes de actualizar el `v-model` |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave del error |
| `id` | `string` | generado | El del `<textarea>` |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Tamaño |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se lee y se envía, pero no se cambia |
| `required` | `boolean` | `false` | El navegador no deja enviarlo vacío |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el campo |
| `select()` | Selecciona el texto |
| `flush()` | Actualiza el `v-model` sin esperar a `debounce` |
| `textarea` | El elemento `<textarea>` |

## Configuración

Van en `createKoreUi({ form: { … } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `size` | `sm \| md \| lg` | `md` | Tamaño de todos los campos de formulario |
| `textarea.rows` | `number` | `4` | Filas cuando no se pasa `rows` |

## Accesibilidad

- La etiqueta va unida al campo con `for`. Sin `label`, pon un `aria-label`.
- La ayuda y el error se unen con `aria-describedby`. Un error marca el campo con `aria-invalid` y se anuncia.
- Un lector de pantalla oye el contador como «12 de 280 caracteres».
