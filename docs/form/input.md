# KoreInput

```vue
<KoreInput v-model="form.email" name="email" label="Correo" type="email" :icon="Mail" />
<KoreInput v-model="form.web" label="Web" prefix="https://" clearable />
<KoreInput v-model.number="form.edad" label="Edad" type="number" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label`, `hint` | `string` | — | Etiqueta y ayuda |
| `name` | `string` | — | Nombre del campo y clave de su error |
| `id` | `string` | generado | |
| `error` | `string \| string[]` | — | Manda sobre el de `provideKoreErrors` |
| `showError` | `boolean` | `true` | |
| `type` | `string` | `text` | |
| `size` | `sm \| md \| lg` | `md` | |
| `icon`, `iconRight` | componente o `string` | — | |
| `prefix`, `suffix` | `string` | — | Adornos pegados al campo |
| `clearable` | `boolean` | `false` | Botón de vaciar; no aparece deshabilitado ni en solo lectura |
| `loading` | `boolean` | `false` | Giro a la derecha y `aria-busy` |
| `counter` | `boolean` | `false` | Contador; con `maxlength`, «12 de 80 caracteres» |
| `debounce` | `number` | — | Milisegundos sin teclear antes de actualizar el v-model |
| `disabled`, `readonly`, `required` | `boolean` | `false` | Con `required`, el navegador no deja enviar el campo vacío: lleva el foco al primero que falte y, si está en una pestaña o un paso cerrados, los abre. Vale para todos los campos menos `KoreOrderList` y `KoreRange`, que siempre tienen valor; en los que no son un input del navegador (select, fecha, hora, color, archivos, editor, etiquetas, estrellas, grupos de casillas, listas dobles, pares y filas) el aviso sale debajo, donde los errores. Con `novalidate` en el `<form>` no se comprueba |
| `animated` | `boolean` | `true` | |

Cualquier otro atributo (`placeholder`, `autocomplete`, `class`…) va al `<input>`. `v-model` admite `.trim` y `.number`. Slots: `prefix`, `suffix`, `end` (dentro del campo, a la derecha) y `below` (bajo el campo, antes del error). Evento: `clear`. Desde una ref: `focus()`, `select()`, `flush()` e `input`.

## Novedades frente a kore-ui

- Pulsar el prefijo o el sufijo enfoca el campo.

```vue
<KoreInput v-model="filtro" label="Buscar" :debounce="300" :loading="buscando" clearable />

<KoreInput v-model="clave" label="Clave de API" readonly>
    <template #suffix><KoreButton size="sm" variant="ghost" label="Copiar" /></template>
</KoreInput>
```

- `debounce` no espera al pulsar Intro ni al salir del campo, así que un formulario nunca se envía con el valor anterior.
- `loading`, `counter` y los slots.

## Diferencias con el original

- El id se genera siempre, no sale del `name`: dos formularios de una página pueden compartir nombres de campo.
- `clearable` se oculta en un campo de solo lectura.

## En pantallas táctiles

El texto mide 16px sea cual sea `size`: por debajo, Safari de iOS amplía la página al enfocar el campo. El original no lo hace.

## Reiniciar el formulario

El botón `type="reset"` devuelve el campo, y su `v-model`, al valor que tenía al montarse. Con `<Form>` de Inertia, `reset()` también actualiza el campo. `reset('campo')` cambia lo que se ve y lo que se envía, pero Inertia no avisa: el `v-model` se pone al día en el siguiente repintado.

## Teclados que componen (japonés, chino…)

El `v-model` se actualiza al terminar la composición, como el de Vue en un `<input>`.
