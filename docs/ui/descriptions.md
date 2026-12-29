# KoreDescriptions

Una ficha de datos: etiqueta y valor.

```vue
<KoreDescriptions
    title="Cliente"
    bordered
    :columns="2"
    empty-text="—"
    :items="[
        { label: 'Nombre', value: cliente.nombre },
        { label: 'Teléfono', value: cliente.telefono },
        { key: 'estado', label: 'Estado', span: 2 },
    ]"
>
    <template #item-estado><KoreBadge label="Activo" color="success" /></template>
</KoreDescriptions>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `{ key, label, value, icon, span }[]` | — | O pon `KoreDescriptionsItem` en el slot |
| `title`, `description`, `titleAs` | `string` | — | |
| `columns` | `1 \| 2 \| 3` | `ui.descriptions.columns` | En el móvil, siempre una |
| `layout` | `horizontal \| vertical` | `ui.descriptions.layout` | |
| `bordered` | `boolean` | [aspecto](look.md) | |
| `size` | `sm \| md \| lg` | `ui.descriptions.size` (`md`) | |
| `emptyText` | `string` | — | Lo que sale donde no hay valor |

Slots: `default` e `item-<key>`.

## Novedades frente a kore-ui

`true` y `false` se escriben «Sí» y «No». `emptyText` y los slots `item-<key>`, que sustituyen al `html` de los datos. Las etiquetas quedan alineadas aunque un dato ocupe varias columnas.
