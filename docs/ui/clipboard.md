# KoreClipboard

```vue
<KoreClipboard text="npm i @kore-ui/vue" label="Comando" />
<KoreClipboard :text="() => crearToken()" variant="icon" label="Token" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `text` | `string` o función | — | La función se llama al pulsar y puede ser asíncrona |
| `variant` | `input \| inline \| icon` | `ui.clipboard.variant` | |
| `label` | `string` | — | De qué es: «Copiar: Token» |
| `secret` | `boolean` | `false` | No se ve, pero se copia |
| `feedbackDuration` | `number` | `2000` | Milisegundos que dura el aviso de copiado |

Eventos `copied` y `failed`. El slot recibe `copy`, `copied` y `busy`, para usar tu propio botón.

El navegador solo deja copiar en HTTPS y en `localhost`.

## Novedades frente a kore-ui

`text` como función, `failed` y el slot.
