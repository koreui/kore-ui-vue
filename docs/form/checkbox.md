# KoreCheckbox y KoreCheckboxGroup

```vue
<KoreCheckbox v-model="form.avisos" name="avisos" label="Avisos por correo" description="Un resumen semanal" />

<KoreCheckbox v-model="form.condiciones" name="condiciones" required>
    Acepto las <Link href="/condiciones" class="underline">condiciones</Link>
</KoreCheckbox>

<KoreCheckboxGroup v-model="form.canales" name="canales" label="Canales" :options="{ correo: 'Correo', sms: 'SMS' }" />
```

## KoreCheckbox

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label`, `description` | `string` | — | Etiqueta y texto secundario. También como slots: el de por defecto y `description` |
| `labelPosition` | `left \| right` | `right` | |
| `value` | cualquiera | — | Con un `v-model` de lista, el valor que añade o quita |
| `trueValue`, `falseValue` | cualquiera | `true`, `false` | Lo que guarda el `v-model` |
| `indeterminate` | `boolean` | `false` | Tercer estado. Solo se ve: no cambia el valor |
| `size`, `name`, `id`, `error`, `showError`, `disabled`, `readonly`, `required`, `animated` | | | Como en [input](input.md) |

En un formulario HTML se envía `1` si no hay `value` ni `trueValue`: es lo que acepta la regla `boolean` de Laravel. Una casilla sin marcar no se envía.

## KoreCheckboxGroup

El `v-model` es una lista con los valores marcados.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `options` | los formatos de [select](select.md) | — | Con `optionValue`, `optionLabel`, `optionDescription` y `optionDisabled` |
| `inline` | `boolean` | `false` | En línea |
| `variant` | `plain \| card` | `plain` | `card`: tarjetas que se pulsan enteras |
| `selectAll` | `boolean` | `false` | Casilla para marcar o quitar todas. No aparece con `max` |
| `max` | `number` | — | Al llegar, las demás se deshabilitan |
| `label`, `hint`, `name`, `error`, `size`, `disabled`, `readonly`, `required`… | | | Como en [input](input.md) |

Los dos tienen `focus()` por `ref`.

`class` va al contenedor de las opciones: `class="sm:grid-cols-3"` las pone en tres columnas. Slots: `option` (`{ option, label, checked }`) y `description`; o el de por defecto, con `<KoreCheckbox :value>` escritas a mano, que heredan nombre, tamaño y estado del grupo.

El error de `canales` y el de `canales.1` salen en el grupo.

## Novedades frente a kore-ui

El grupo entero, `readonly`, `trueValue`/`falseValue`, listas en el `v-model` y etiquetas con contenido propio. Con error, la descripción se sigue leyendo.

## A tener en cuenta

Con `<Form>` de Inertia y varias casillas sueltas sobre la misma lista, usa el grupo: al reiniciar, cada casilla suelta escribiría su propia versión de la lista.

## Diferencias con el original

- La etiqueta queda centrada con la casilla, y las filas miden unos 4 px menos.
- Pulsar la descripción también la marca, menos en sus enlaces.
