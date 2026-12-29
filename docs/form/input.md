# KoreInput

Campo de texto de una línea, con etiqueta, ayuda y mensaje de error. Sirve para texto, correo, contraseña, teléfono, dirección web y los demás tipos de un `<input>`.

## Uso básico

```vue
<script setup lang="ts">
import { KoreInput } from '@kore-ui/vue';
import { ref } from 'vue';

const correo = ref('');
</script>

<template>
    <KoreInput v-model="correo" name="correo" label="Correo" type="email" hint="No lo compartimos con nadie." />
</template>
```

`v-model` admite los modificadores `.trim` y `.number`:

```vue
<KoreInput v-model.trim="nombre" label="Nombre" />
<KoreInput v-model.number="edad" label="Edad" inputmode="numeric" />
```

Para cantidades con decimales, moneda o botones de sumar y restar, usa [KoreNumber](number.md).

## Iconos

`icon` lo pone a la izquierda e `iconRight`, a la derecha. Admiten un componente o el nombre con el que se registró en `createKoreUi({ icons })`:

```vue
<script setup lang="ts">
import { KoreInput } from '@kore-ui/vue';
import { AtSign, Mail } from '@lucide/vue';
import { ref } from 'vue';

const correo = ref('');
</script>

<template>
    <KoreInput v-model="correo" label="Correo" :icon="Mail" :icon-right="AtSign" />
</template>
```

## Prefijo y sufijo

Textos pegados al campo. No forman parte del valor. Al pulsarlos se enfoca el campo.

```vue
<KoreInput v-model="web" label="Sitio web" prefix="https://" suffix=".com" />
```

Con los slots `prefix` y `suffix` puede ir ahí cualquier cosa, como un botón. El botón no enfoca el campo:

```vue
<KoreInput v-model="clave" label="Clave de API" readonly>
    <template #suffix>
        <KoreButton size="sm" variant="ghost" label="Copiar" @click="copiar" />
    </template>
</KoreInput>
```

## Limpiar

`clearable` añade un botón que vacía el campo, le devuelve el foco y emite `clear`. No sale si el campo está vacío, deshabilitado o es de solo lectura.

```vue
<KoreInput v-model="filtro" label="Buscar" clearable @clear="cargar" />
```

## Esperar antes de actualizar

Con `debounce`, el `v-model` cambia cuando pasan esos milisegundos sin teclear. Al pulsar Intro o salir del campo se actualiza en el momento, así que un formulario nunca se envía con el valor anterior. `loading` enseña un giro a la derecha, en el lugar de `iconRight`:

```vue
<KoreInput v-model="filtro" label="Buscar" :debounce="300" :loading="buscando" />
```

Para actualizarlo desde el código, `flush()`.

## Contador de caracteres

```vue
<KoreInput v-model="titulo" label="Título" counter maxlength="80" />
```

Sin `maxlength` enseña los caracteres escritos; con él, también el máximo. Entonces cuenta igual que el navegador, donde un emoji ocupa dos.

## Estados

```vue
<KoreInput v-model="nombre" label="Nombre" required />
<KoreInput v-model="usuario" label="Usuario" disabled />
<KoreInput v-model="referencia" label="Referencia" readonly />
<KoreInput v-model="correo" label="Correo" error="Ese correo ya está en uso." />
<KoreInput v-model="nota" label="Nota" size="sm" />
```

- **Tamaño:** `sm`, `md` o `lg`. En pantallas táctiles el texto mide 16 px como poco, porque por debajo Safari de iOS amplía la página al enfocar.
- **Obligatorio:** con `required`, el navegador no deja enviar el campo vacío, y `KoreInput` pone un asterisco en la etiqueta. El foco va al primer campo que falte y, si está en una pestaña o un paso cerrados, se abren. Con `novalidate` en el `<form>` no se comprueba.
- **Error:** sustituye a la ayuda. `error` manda sobre el que llega por `provideKoreErrors()`, que se busca por `name`: ver [Errores de validación](../getting-started.md#errores-de-validación). `:show-error="false"` no enseña ninguno de los dos.

`required` funciona igual en todos los campos, salvo `KoreOrderList` y `KoreRange`, que siempre tienen valor. En los que no son un `<input>` del navegador (lista, fecha, hora, color, archivos, editor, etiquetas, estrellas, grupos de casillas, listas dobles, pares y filas) el aviso sale debajo, donde los errores.

### Reiniciar el formulario

Un botón `type="reset"` devuelve el campo y su `v-model` al valor que tenían al montarse. Con el componente `<Form>` de Inertia, `reset()` también actualiza el campo. `reset('campo')` cambia lo que se ve y lo que se envía, pero Inertia no avisa: el `v-model` se pone al día en el siguiente repintado.

## Dónde aterrizan los atributos

Cualquier atributo que no sea una prop (`placeholder`, `autocomplete`, `maxlength`, `inputmode`, `class`, `data-*`, `@blur`…) va al `<input>`, no al contenedor.

```vue
<KoreInput v-model="codigo" label="Código postal" placeholder="28001" autocomplete="postal-code" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| number \| null` | — | El valor. Admite `.trim` y `.number` |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave con la que se busca su error |
| `id` | `string` | generado | El del `<input>`. El generado es único aunque se repita `name` |
| `error` | `string \| string[]` | — | Mensaje de error. De una lista, el primero. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `type` | `string` | `text` | El `type` del `<input>` |
| `size` | `sm \| md \| lg` | `md` | Tamaño. El de fábrica se cambia en `form.size` |
| `icon` | `Component \| string` | — | Icono a la izquierda |
| `iconRight` | `Component \| string` | — | Icono a la derecha |
| `prefix` | `string` | — | Texto pegado al principio |
| `suffix` | `string` | — | Texto pegado al final |
| `clearable` | `boolean` | `false` | Botón de vaciar |
| `loading` | `boolean` | `false` | Giro a la derecha y `aria-busy` en el campo |
| `counter` | `boolean` | `false` | Contador de caracteres |
| `debounce` | `number` | — | Milisegundos sin teclear antes de actualizar el `v-model` |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se lee y se envía, pero no se cambia |
| `required` | `boolean` | `false` | El navegador no deja enviarlo vacío |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `prefix` | En el lugar del texto de `prefix` |
| `suffix` | En el lugar del texto de `suffix` |
| `end` | Dentro del campo, a la derecha de los iconos |
| `below` | Bajo el campo, antes de la ayuda o el error |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `clear` | — | Se ha vaciado con el botón de `clearable` |

Los del navegador (`@focus`, `@blur`, `@keydown`…) se escuchan directamente: van al `<input>`.

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el campo |
| `select()` | Selecciona el texto |
| `flush()` | Actualiza el `v-model` sin esperar a `debounce` |
| `input` | El elemento `<input>` |

## Accesibilidad

- La etiqueta va unida al campo con `for`. Sin `label`, pon un `aria-label`.
- La ayuda y el error se unen con `aria-describedby`, que se suma al que tú pongas. Un error marca el campo con `aria-invalid` y se anuncia al aparecer.
- El asterisco de `required` se oculta a los lectores de pantalla, que ya dicen que el campo es obligatorio por el atributo.
- El botón de vaciar tiene nombre en el idioma de la aplicación (`messages.form.clear`) y se alcanza con el tabulador.
- En los teclados que componen (japonés, chino…), el `v-model` se actualiza al terminar la composición.
