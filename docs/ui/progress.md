# KoreProgress y KoreProgressCircle

```vue
<KoreProgress label="Subiendo" :value="40" show-value />
<KoreProgress :value="2" :max="5" show-value :format="(v, max) => `${v} de ${max}`" />
<KoreProgressCircle :value="65" label="Disco" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `value` | `number \| null` | — | Sin valor, se mueve sin decir cuánto falta |
| `max` | `number` | `100` | |
| `label` | `string` | — | |
| `showValue` | `boolean` | `false`; en el círculo, `true` | |
| `format` | `(valor, max) => string` | porcentaje | También lo lee un lector de pantalla |
| `color` | color o `auto` | `ui.progress.color` | `auto` va de rojo a verde: 40 y 75 % |
| `size` | `sm \| md \| lg` | `ui.progress.size` | El círculo admite `xl` |
| `indeterminate` | `boolean` | `false` | |
| `striped`, `animated` | `boolean` | `false` | Solo la barra |
| `strokeWidth` | `number` | `8` | Solo el círculo: grosor, de 0 a 100 |

El slot del círculo recibe `percent` y `text`.
