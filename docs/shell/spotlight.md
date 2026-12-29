# KoreSpotlight

La búsqueda rápida. Una vez, en el layout. Se abre con Ctrl+K o ⌘K.

```vue
<KoreSpotlight :items="entradas" search="/comandos" />
```

```ts
const entradas: KoreSpotlightItem[] = [
    { name: 'Pedidos', group: 'Ir a', icon: 'cart', href: '/pedidos', synonyms: ['ventas'] },
    { name: 'Tema oscuro', group: 'Acciones', action: () => tema.setMode('dark') },
    {
        name: 'Invitar a alguien',
        steps: [
            { type: 'select', placeholder: 'Elige un rol', options: { admin: 'Administrador', lector: 'Lector' } },
            { type: 'input', placeholder: 'Su correo', validate: (t) => (t.includes('@') ? null : 'No es un correo') },
        ],
        action: (rol, correo) => router.post('/invitaciones', { rol, correo }),
    },
];
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `KoreSpotlightItem[]` | `[]` | |
| `search` | `string \| (texto, signal) => Promise` | `spotlight.search` | Buscar también en el servidor |
| `shortcut` | `string \| false` | `k` | La tecla, con Ctrl o ⌘, en cualquier teclado |
| `placeholder` | `string` | `spotlight.placeholder` | |
| `showResultsWithoutInput` | `boolean` | `true` | Enseñar las entradas antes de escribir |
| `showRecent` | `boolean` | `true` | |
| `recentCount` | `number` | `5` | Cuántas recientes se enseñan |
| `maxHistory` | `number` | `10` | Cuántas se recuerdan, en este navegador |
| `maxResults` | `number` | `50` | |
| `debounce` | `number` | `300` | Milisegundos antes de preguntar al servidor |
| `animated` | `boolean` | `true` | |

Los valores de fábrica están en `spotlight` de la configuración. Eventos `open`, `close` y `select` (`entrada`, `valores`). Slots `item` (`item`, `active`) y `empty` (`query`).

## Entradas

`name`, `id`, `description`, `icon`, `group`, `synonyms`, `shortcut` (solo se enseña), `hidden` (solo sale al buscar), `href`, `newTab`, `steps` y `action`. La búsqueda ignora mayúsculas y acentos, y admite letras sueltas.

`action` se llama con la búsqueda ya cerrada: puede abrir un modal o un confirm. Pon `id` si el nombre puede cambiar, para que «Recientes» la reconozca. Dos entradas con el mismo `id`, grupo y dirección salen una vez.

Los pasos son `select` (`options`), `search` (`search`, como la prop) e `input` (`validate`). `action` recibe lo elegido, en orden.

## Entradas de una página

```ts
useSpotlightItems(() => [{ name: `Exportar ${pedido.numero}`, action: exportar }]);
```

Están mientras el componente siga en pantalla.

## Desde el servidor

La URL recibe `?search=` y devuelve la lista, o `{ items: [...] }`, con las mismas claves.

```rust
pub async fn index(Query(busqueda): Query<Busqueda>) -> Json<Value> {
    Json(json!({ "items": [{ "id": "cliente-2", "name": "Beto Lara", "group": "Clientes", "href": "/clientes/2" }] }))
}
```

## Abrirla desde código

```ts
const buscador = useSpotlight();
buscador.open('pedidos'); // el texto es opcional
```

También `close()`, `toggle()` e `isOpen`.

## Novedades frente a kore-ui

Las acciones son funciones, y sustituyen a los eventos y a los proveedores PHP. `useSpotlightItems()`, la validación de los pasos y los eventos son nuevos.

`search_method` y `z_index` de kore-ui no existen aquí: para otro método, `search` admite una función, y las capas se ordenan solas.
