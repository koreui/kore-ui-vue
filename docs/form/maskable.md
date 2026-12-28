# KoreMaskable

```vue
<KoreMaskable v-model="form.telefono" name="telefono" label="Teléfono" mask="(##) ####-####" />
<KoreMaskable v-model="form.tarjeta" label="Tarjeta" :mask="['#### ###### #####', '#### #### #### ####']" />
```

El `v-model` lleva solo lo que ha puesto el usuario, `5512345678`. Con `emit-formatted`, `(55) 1234-5678`.

## Máscara

| Carácter | Acepta |
|---|---|
| `#` | Una cifra |
| `A` | Una letra |
| `!` | Una letra, que pasa a mayúscula |
| `*` | Cualquier carácter |
| `\` | Lo siguiente es literal: `\#` |

Lo demás son literales. Con una lista de máscaras se usa la que encaje con lo escrito.

Un número pegado o llegado del servidor puede traer el prefijo de la máscara: `+525512345678` entra bien en `+52 ## #### ####`. Se reconoce por el `+` o porque sobran cifras.

`tokens` añade caracteres propios, o cambia los de siempre:

```vue
<KoreMaskable v-model="mac" mask="HH:HH:HH" :tokens="{ H: { test: /[0-9a-f]/i, transform: (c) => c.toUpperCase() } }" />
```

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `mask` | `string` o lista | — | Obligatoria |
| `tokens` | `Record<string, RegExp \| { test, transform }>` | — | |
| `emitFormatted` | `boolean` | `false` | Sale de `form.maskable.emitFormatted` |
| `slotChar` | `string` | `_` | El hueco del marcador de posición. Sale de `form.maskable.slotChar` |
| `autoClear` | `boolean` | `false` | Vacía al salir un campo a medias. Sale de `form.maskable.autoClear` |
| `icon`, `iconRight`, `clearable`, `placeholder` | | | Como en `KoreInput` |

Eventos: `complete`, con el valor, al llenarse la máscara, y `clear`. Desde una ref: `focus()`, `select()` e `input`.

## Novedades frente a kore-ui

- `tokens`, literales con `\` y el evento `complete`.
- Escribir o borrar en medio no manda el cursor al final.
- Si la máscara solo admite cifras, el móvil saca el teclado numérico.
