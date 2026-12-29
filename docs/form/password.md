# KorePassword

Campo de contraseña con un botón para verla y un medidor de seguridad opcional, para acceso, registro y cambio de contraseña.

## Uso básico

```vue
<script setup lang="ts">
import { KorePassword } from '@kore-ui/vue';
import { ref } from 'vue';

const clave = ref('');
</script>

<template>
    <KorePassword v-model="clave" name="password" label="Contraseña" />
</template>
```

Lo que no es una prop (`placeholder`, `autocomplete`…) pasa al `<input>`. `autocomplete` es `new-password` con medidor y `current-password` sin él, para que el gestor de contraseñas proponga una o rellene la guardada; se puede cambiar. Con Bloq Mayús activado sale un aviso.

## Con icono

`icon` recibe un componente, como los de Lucide, o el nombre con el que se registró en `createKoreUi({ icons })`.

## Sin botón de mostrar

`:toggleable="false"` quita el botón que enseña lo escrito.

## Medidor de fortaleza

Con `strength`, al escribir salen una barra de nivel y la lista de reglas. Son cinco: longitud mínima (`min-length`), una mayúscula, una minúscula, un número y un carácter especial. Las letras como «ñ» o «Á» cuentan como letras, igual que en la regla `Password` de Laravel.

El nivel depende de cuántas se cumplen: una, «Débil»; dos, «Regular»; tres, «Buena»; cuatro o cinco, «Fuerte».

Es una ayuda: no impide enviar el formulario ni añade el atributo `minlength`. La contraseña se valida en el servidor.

## Fortaleza sin lista de reglas

`:show-rules="false"` deja solo la barra y el nombre del nivel.

## Reglas propias

`rules` sustituye a las cinco de fábrica.

```vue
<KorePassword
    v-model="clave"
    label="Contraseña"
    strength
    :rules="[
        { id: 'largo', label: 'Al menos 12 caracteres', test: (v) => v.length >= 12 },
        { id: 'empresa', label: 'Sin el nombre de la empresa', test: (v) => !/acme/i.test(v) },
    ]"
/>
```

## Estados

```vue
<KorePassword label="Deshabilitado" disabled model-value="secreto123" />
<KorePassword label="Solo lectura" readonly model-value="readonly123" />
<KorePassword label="Obligatorio" required />
<KorePassword label="Con error" error="La contraseña es muy corta" />
<KorePassword label="Grande" size="lg" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| null` | — | La contraseña |
| `icon` | `Component \| string` | — | Icono a la izquierda |
| `toggleable` | `boolean` | — | Botón para verla. Sin ella, `form.password.toggleable` |
| `strength` | `boolean` | — | Medidor. Sin ella, `form.password.strength` |
| `minLength` | `number` | — | Longitud que pide el medidor. Sin ella, `form.password.minLength` |
| `showRules` | `boolean` | `true` | Lista de reglas bajo el medidor |
| `rules` | `KorePasswordRule[]` | — | `{ id, label, test }`. Sin ella, las cinco de fábrica |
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

En `createKoreUi({ form: { password: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.password.toggleable` | `boolean` | `true` | Valor de `toggleable` |
| `form.password.strength` | `boolean` | `false` | Valor de `strength` |
| `form.password.minLength` | `number` | `8` | Valor de `minLength` |

## Textos

Se cambian en `createKoreUi({ messages: { form: { … } } })`. El aviso de Bloq Mayús y las palabras «cumplida» y «pendiente» están en `messages.vue`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `password_show` | `string` | «Mostrar la contraseña» | Nombre del botón con la contraseña oculta |
| `password_hide` | `string` | «Ocultar la contraseña» | Nombre del botón con la contraseña visible |
| `password_weak` | `string` | «Débil» | Nivel 1 |
| `password_fair` | `string` | «Regular» | Nivel 2 |
| `password_good` | `string` | «Buena» | Nivel 3 |
| `password_strong` | `string` | «Fuerte» | Nivel 4 |
| `password_rule_length` | `string` | «Al menos :min caracteres» | `:min` es la longitud mínima |
| `password_rule_uppercase` | `string` | «Una letra mayúscula» | Regla de mayúsculas |
| `password_rule_lowercase` | `string` | «Una letra minúscula» | Regla de minúsculas |
| `password_rule_number` | `string` | «Un número» | Regla de números |
| `password_rule_special` | `string` | «Un carácter especial» | Regla de caracteres especiales |

## Métodos

Con una `ref`: `focus()`, `select()`, `level` (de 0 a 4) y `valid`, que dice si se cumplen todas las reglas.

## Accesibilidad

- La etiqueta va unida al campo con `for` e `id`.
- El botón de ver cambia de nombre según el estado.
- El lector de pantalla oye el nivel, y las reglas con su estado describen el campo.
- Con error lleva `aria-invalid="true"` y el mensaje se anuncia.
