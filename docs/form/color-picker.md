# KoreColorPicker

```vue
<KoreColorPicker v-model="form.color" name="color" label="Color" />
<KoreColorPicker v-model="marca" inline :columns="3" :colors="[{ value: '#1a1a2e', label: 'Noche' }, '#e94560']" />
```

Un color de la paleta se emite tal como está escrito en ella; uno propio, como `#rrggbb` en minúsculas.

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `colors` | `string` o `{ value, label }`, en lista | 24 colores | Con `label`, es lo que se lee y se oye |
| `columns` | `number` | `8` | Sale de `form.colorPicker.columns` |
| `allowCustom` | `boolean` | `true` | Un color fuera de la paleta: escrito o con el selector del sistema. Sale de `form.colorPicker.allowCustom` |
| `inline` | `boolean` | `false` | La paleta, siempre a la vista |
| `clearable` | `boolean` | `true` | |
| `placeholder` | `string` | «Elegir color» | |

Desde una ref: `focus()`, `open()` y `close()`.

La paleta es una sola parada del tabulador: dentro se va con las flechas, `Inicio` y `Fin`.

## Novedades frente a kore-ui

- Colores con nombre, y el selector del sistema con su cuentagotas.
- Las flechas recorren la paleta.
- `inline` se puede limpiar.
- El color del selector del sistema se aplica al cerrarlo, sin pulsar «Aplicar».
