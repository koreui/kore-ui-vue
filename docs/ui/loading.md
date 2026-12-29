# KoreLoading y el velo de página

```vue
<div class="relative">
    …
    <KoreLoading v-if="cargando" overlay text="Buscando" />
</div>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `type` | `spinner \| dots \| pulse` | `ui.loading.type` | |
| `size` | `sm \| md \| lg` | `md` | |
| `text` | `string` | — | |
| `overlay` | `boolean` | `false` | Cubre su contenedor, que debe ser `relative` |
| `blur` | `boolean` | `false` | Desenfoca lo que cubre |
| `announce` | `boolean` | `true` | `false` si otra cosa ya anuncia la espera |

Para poner solo el giro, dentro de un botón propio por ejemplo, está `<KoreSpinner class="size-4" />`. No anuncia nada.

## Página entera

Pon `<KorePageLoading />` una vez en el layout:

```ts
const carga = usePageLoading();

await carga.during(() => visitAsync((v) => router.post('/informes', {}, v)), 'Generando el informe');
```

`during` lo quita al terminar, también si falla, y devuelve lo que devuelva la promesa. `open(texto)` y `close()` lo llevan a mano. Mientras se ve, la página no responde al teclado; después, el foco vuelve a su sitio.

`KorePageLoading` admite `type`, `blur` y `text`; de fábrica salen de `ui.pageLoading` (`{ type: 'spinner', blur: true, text: null }`). Con `open` se abre sin `usePageLoading()`.

## Novedades frente a kore-ui

`usePageLoading()` y `during`.

## Diferencias con el original

- Con `overlay`, el velo sigue las esquinas de su contenedor y hay 8 px más entre el giro y el texto. En `KorePageLoading`, el conjunto queda centrado de verdad: en kore-ui el texto sale 16 px más arriba.
