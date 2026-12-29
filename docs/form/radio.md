# KoreRadioGroup y KoreRadio

```vue
<KoreRadioGroup
    v-model="form.plan"
    name="plan"
    label="Elige tu plan"
    :options="[
        { value: 'gratis', label: 'Gratis', description: '0 € al mes' },
        { value: 'pro', label: 'Pro', description: '29 € al mes' },
    ]"
    variant="card"
    class="sm:grid-cols-2"
/>

<KoreRadioGroup v-model="vista" label="Vista" inline>
    <KoreRadio value="lista" label="Lista" />
    <KoreRadio value="rejilla" label="Rejilla" />
</KoreRadioGroup>
```

## KoreRadioGroup

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `options` | los formatos de [select](select.md) | — | Con `optionValue`, `optionLabel`, `optionDescription` y `optionDisabled` |
| `inline` | `boolean` | `false` | En línea; salta de renglón si no cabe |
| `variant` | `plain \| card` | `plain` | `card`: tarjetas que se pulsan enteras |
| `label`, `hint`, `name`, `error`, `size`, `disabled`, `readonly`, `required`… | | | Como en [input](input.md) |

`class` va al contenedor de las opciones. Slots: `option` (`{ option, label, checked }`) y `description`, o el de por defecto con las opciones a mano. Desde una ref: `focus()`.

El tipo del `v-model` sale de las opciones, y el valor conserva el suyo: un `2` no vuelve como `"2"`.

Sin `name` se genera uno, porque sin él las flechas no pasan de una opción a otra. En un formulario HTML corriente ese nombre también se envía: ponle el tuyo.

## KoreRadio

`value` (obligatorio), `label`, `description`, `labelPosition`, `size`, `disabled`, `readonly`, `name`, `error`, `showError` y `animated`. Suelto lleva su propio `v-model`; dentro de un grupo, lo pone el grupo.

## Novedades frente a kore-ui

- El `v-model` va en el grupo, y las opciones pueden venir de una lista. Pasar de `KoreSelect` a `KoreRadioGroup` es cambiar el nombre.
- Tarjetas, `readonly` y slots con la opción original.
- Si quien recibe el `v-model` no acepta el cambio, vuelve a marcarse la opción anterior.

## Diferencias con el original

- La etiqueta queda centrada con el botón, y las filas miden unos 4 px menos.
- Pulsar la descripción también lo elige, menos en sus enlaces.
