# KoreField

El envoltorio de todos los campos: etiqueta, ayuda y error. Úsalo para dar el mismo aspecto a un control propio.

```vue
<KoreField label="Firma" field-id="firma" :error-message="form.errors.firma">
    <canvas id="firma" />
</KoreField>
```

| Prop | Tipo | Descripción |
|---|---|---|
| `label`, `hint` | `string` | |
| `errorMessage` | `string \| null` | Sustituye a la ayuda y se anuncia (`role="alert"`) |
| `fieldId` | `string` | Id del control. Genera `<id>-label`, `<id>-hint` y `<id>-error` |
| `required` | `boolean` | Solo el asterisco: quien valida es el control de dentro |
| `labelable` | `boolean` | `false` si lo envuelto no es un control nativo: nómbralo con `aria-labelledby="<id>-label"` |

El control debe apuntar a su ayuda o error con `aria-describedby`.
Evento `labelClick`, al pulsar la etiqueta de algo que no es `labelable`: enfoca ahí tu control.
