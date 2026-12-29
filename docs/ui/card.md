# KoreCard

```vue
<KoreCard title="Facturación" subtitle="Plan anual">
    …
    <template #action><KoreButton label="Editar" size="sm" /></template>
</KoreCard>

<KoreCard title="Factura 12" :href="`/facturas/${id}`" />
<KoreCard v-model:open="abierta" title="Avanzado" collapsible>…</KoreCard>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `title`, `subtitle` | `string` | — | O el slot `header` |
| `titleAs` | `string` | `h3` | |
| `image`, `imageAlt` | `string` | — | O el slot `image` |
| `imagePosition` | `top \| left \| bottom` | `top` | |
| `href`, `target` | `string` | — | Toda la tarjeta es el enlace. Los botones de `action` y `footer` siguen siendo suyos. `download`, `rel` o los atributos de `Link` van al enlace |
| `collapsible` | `boolean` | `false` | Se pliega desde el título. Lo plegado no recibe el foco |
| `animated` | `boolean` | `true` | |
| `loading` | `boolean` | `false` | Un velo sobre lo que ya está |
| `skeleton` | `boolean \| number` | `false` | La silueta de lo que aún no ha llegado |
| `bordered`, `shadow`, `padding` | `boolean` | [aspecto](look.md) | |

Slots: `default`, `header`, `action`, `footer`, `image`.

En una tarjeta con `href`, pon los botones en `action` o `footer`: el contenido y el slot `header` quedan bajo el enlace. Un PDF u otro archivo necesita `download` o `target="_blank"`: el `Link` de Inertia no los abre.

## Novedades frente a kore-ui

`v-model:open`, `titleAs` y botones dentro de una tarjeta que es un enlace.

## Diferencias con el original

- `collapsed` pasa a ser `:open="false"`, o `v-model:open`.
