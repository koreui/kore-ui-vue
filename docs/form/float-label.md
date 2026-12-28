# KoreFloatLabel

La etiqueta hace de marcador de posición y sube al enfocar el campo o cuando tiene valor.

```vue
<KoreFloatLabel label="Correo">
    <KoreInput v-model="form.correo" name="correo" type="email" />
</KoreFloatLabel>
```

Funciona con los campos de la librería que tienen un control de texto, un `select` o un botón que abre un panel, y con un `<input>` propio. El campo de dentro va sin `label`: el nombre se lo da esta.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | |
| `variant` | `over \| in \| on` | `over` | `over` sube al borde, `in` encoge dentro del campo, `on` está siempre en el borde |
| `required` | `boolean` | `false` | El asterisco |
| `animated` | `boolean` | `true` | |

El texto de ayuda del campo (`placeholder`) se ve cuando la etiqueta ha subido. Un código, un color, un archivo o un select nativo con `placeholder` siempre enseñan algo, así que en ellos está siempre arriba.

## Diferencias con el original

- No hace falta `placeholder=" "`.
- La etiqueta sube también cuando el valor cambia desde fuera, se coloca a la derecha del icono y no se descentra si el campo lleva una ayuda o un error debajo.
