# KoreResult

Bloque centrado con icono, título, texto y acciones que comunica cómo terminó una operación, o el estado de una página entera: éxito, error, aviso, 404, 403 o 500.

Para una sección que sigue funcionando pero no tiene datos, usa [KoreEmptyState](empty-state.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreButton, KoreResult } from '@kore-ui/vue';
</script>

<template>
    <KoreResult status="success" title="¡Pago recibido!" description="Te enviamos el recibo por correo.">
        <template #action>
            <KoreButton label="Ir al inicio" />
            <KoreButton label="Ver recibo" variant="outline" />
        </template>
    </KoreResult>
</template>
```

## Estados

`status` decide el icono y el color. Un valor desconocido se pinta como `info`.

| `status` | Icono de Lucide | Color |
|---|---|---|
| `success` | `circle-check` | success |
| `info` | `info` | info |
| `warning` | `triangle-alert` | warning |
| `error` | `circle-x` | destructive |
| `404` | `search-x` | muted |
| `403` | `lock` | warning |
| `500` | `server-crash` | destructive |

```vue
<KoreResult :status="404" title="Página no encontrada" description="La página que buscas no existe o se ha movido." />
```

## Icono propio y contenido extra

`icon` cambia el icono sin cambiar el color. Recibe un componente, o el nombre con el que se registró en `createKoreUi({ icons })`. El slot por defecto se pinta entre la descripción y las acciones.

```vue
<KoreResult status="success" :icon="MailCheck" title="Revisa tu correo">
    <p class="text-sm font-medium">oscar@mail.com</p>
</KoreResult>
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `status` | `success \| info \| warning \| error \| 403 \| 404 \| 500` | — | El estado. Sin ella, `ui.result.status` (`info`) |
| `title` | `string` | — | Título |
| `description` | `string` | — | Texto bajo el título |
| `icon` | `Component \| string` | — | Sustituye al icono del estado |
| `titleAs` | `string` | `h3` | La etiqueta del título |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido extra, entre la descripción y las acciones |
| `action` | Botones, en una fila centrada debajo del resto |

## Configuración

```ts
createKoreUi({
    ui: { result: { status: 'info' } },
});
```
