# KoreEmptyState y KoreResult

```vue
<KoreEmptyState title="Sin facturas" description="Crea la primera." icon="search">
    <template #action><KoreButton label="Nueva factura" /></template>
</KoreEmptyState>

<KoreResult :status="404" title="No está" description="Puede que se haya borrado." />
```

`KoreEmptyState` es para un hueco sin datos: `title`, `description`, `icon` o `image`, `size` (`sm` o `md`) y `titleAs`. Slots: `default`, `icon`, `action`.

`KoreResult` es para el final de un proceso o una página de error: `status` (`success`, `info`, `warning`, `error`, `403`, `404`, `500`), `title`, `description`, `icon` y `titleAs`. Slots: `default`, `action`.
