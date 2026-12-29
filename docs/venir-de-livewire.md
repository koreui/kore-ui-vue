# Venir de Livewire

Qué cambia, componente a componente, si ya usas kore-ui o kore-ui/calendar con Livewire. Si empiezas con Vue, no te hace falta.

## En general

- `wire:model` es `v-model`. Las props se escriben igual: `icon-right` o `iconRight`.
- Un icono es un componente (`:icon="Mail"`) o el nombre con el que lo registres en `createKoreUi({ icons })`, no cualquier nombre de Lucide.
- `config/kore-ui.php` es `createKoreUi({ … })`: ver [Configuración](#configuración).
- Los errores no salen de `$errors`: se pasan una vez con `provideKoreErrors()`. Ver [Errores de validación](getting-started.md#errores-de-validación).

## Configuración

Documentos: [Configuración](configuration.md) e [Idiomas](languages.md).

Las claves van en camelCase y las secciones se combinan clave a clave: escribir una no sustituye a las demás de su grupo.

| Con Livewire | Con Vue |
|---|---|
| `'locale' => 'auto'` | No hay: pasa tú el idioma del usuario a `locale` |
| Las tres secciones `translations` y los textos sueltos | `messages`, con los grupos `form`, `ui`, `confirm`, `datatable` y `vue` |
| `lang/vendor/kore-ui/fr/kore-ui.php` | Un objeto `KoreMessages` en `locale` |
| `ui.motion` | `motion` |
| `overlay.defaults` | `overlay` |
| `feedback.toast`, `feedback.confirm` | `toast`, `confirm` |
| `kanban.column_width` | `ui.kanban.columnWidth` |
| `chart.donut_highlight`, `chart.funnel_highlight` | `chart.highlight`, para los dos |
| `form.show_errors` | `:show-error="false"` en el campo |
| `form.select.search_threshold` | La prop `searchable` |
| `form.repeater.reorderable`, `ui.order-list.reorderable` | Las props `reorderable` |
| `datatable.export.enabled` y `formats` | Las props `exporter` y `export-formats` |
| `form.editor.debounce` de 400 | De 0: no hay petición en cada tecla |

## Tema

Documentos: [Tema claro y oscuro](theme/theme.md), [Movimiento](theme/motion.md) y [Tokens de diseño](theme/design-tokens.md). Los tokens son los mismos, y tu CSS vale.

| Con Livewire | Con Vue |
|---|---|
| `@koreThemeScript` | El guion de [Sin parpadeo](theme/theme.md#sin-parpadeo), con su `nonce` |
| `$store.koreTheme` | `useTheme()`, con `mode`, `resolved`, `isDark` y `setMode()` |
| `isLight`, `isSystem` | `!tema.isDark`, `tema.mode === 'system'` |
| `theme.default`, que no se lee | Sí se lee |
| `x-show` con `kore-pop`, `kore-fade`… | `v-show` |

El tema se recuerda en la misma clave, `kore-theme`, y además en la cookie `kore_theme`.

## KoreInput

Documento: [KoreInput](form/input.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:model.live.debounce.300ms` | `:debounce="300"`. Con Intro y al salir del campo no espera |
| `wire:loading` junto al campo | `:loading="buscando"` |
| El `id` sale del `name` | Se genera siempre, así que dos formularios pueden repetir nombres de campo. Para uno fijo, `id` |
| `clearable` también en un campo de solo lectura | En solo lectura no sale |
| Prefijo y sufijo, solo texto | También los slots `prefix`, `suffix`, `end` y `below` |

Además, `counter` enseña un contador, pulsar el prefijo o el sufijo enfoca el campo, y en táctil el texto mide 16 px para que Safari no amplíe la página.

## KoreDataTable

Documento: [KoreDataTable](data/datatable.md).

No hay una clase PHP que haga las consultas. Las hace tu servidor con los parámetros de la dirección, y las columnas y los filtros se escriben en TypeScript.

| Con Livewire | Con Vue |
|---|---|
| `Column::make('Nombre', 'name')->sortable()` | `{ key: 'name', label: 'Nombre', sortable: true }` |
| `sortableAs('campo')` | `sortKey: 'campo'` |
| `BooleanColumn`, `BadgeColumn`… | `type: 'boolean'`, `type: 'badge'`… |
| `NumberColumn::make(…)->money('USD', 'en_US')` | `type: 'number', currency: 'USD', locale: 'en-US'` |
| `->sum('Total')` | `aggregate: 'sum', aggregateLabel: 'Total'`. Con el servidor, `:aggregates` |
| `->editableRules([…])` | `editable: { validate }` y la validación de tu servidor |
| `html()` y vistas inyectadas | Los slots `cell-<key>` y los de la barra |
| `FilterPreset::make(…)` | `presets` |
| `BulkAction` y su método | `bulkActions`, con `run` |
| `query_string` en la configuración | `useTableVisit()`: el estado va siempre en la dirección |
| `$tableName` | `useTableVisit({ name })` |
| `pagination_type` | El paginador que mandes: `paginate`, `simple_paginate` o `cursor_paginate` |
| `responsive_mode`, `responsive_breakpoint` | `responsive`, `breakpoint` |
| `export.max_rows` | `exportMaxRows`, para el CSV del navegador |

Los parámetros cambian de forma: `?sort[name]=asc` es `?sort=name`, y `?filter[city]=Madrid`, `?city=Madrid`.

- Las vistas guardadas van en el navegador, con `state-key`, y no en la sesión. Para tenerlas en tu base de datos, `v-model:views`.
- Los formatos que no son CSV los hace tu servidor, con una función en `exporter`.
- Se copia con el botón de la celda, no pulsando el texto.
- Con las filas en el navegador, «Usuario 6» va antes que «Usuario 521». Una base de datos los pone al revés.
- También funciona sin servidor, con una lista en `rows`, y tiene detalle por fila.

## KoreKanban

Documento: [KoreKanban](ui/kanban.md).

No hay una clase que extender ni un método que el tablero llame: las tarjetas están en `v-model:cards` y se guardan con `action`.

| Con Livewire | Con Vue |
|---|---|
| `handler="moveCard"` y `persistMove()` | `action`, que recibe `{ card, column, position, fromColumn, fromPosition }` |
| La tarjeta vuelve a su sitio si `cards()` no la cambia | Vuelve si `action` falla |
| Sobrescribir la vista de la tarjeta | El slot `card` |
| `group` | No hay: dos tableros no se pasan tarjetas |
| `animation` | La animación es la de la librería; `:animated="false"` la quita |
| `kanban.column_width` | `ui.kanban.columnWidth`, o la prop `column-width` |

Son nuevos `max`, `canMove`, las columnas apagadas, los slots `column`, `empty` y `footer`, y mover con el teclado.

## KoreModal

Documento: [KoreModal](overlay/modal.md).

Un modal es un componente de la plantilla, o cualquier componente abierto con `useModal()`. No hay clase que extender ni gestor.

| Con Livewire | Con Vue |
|---|---|
| `$this->dispatch('kore:open', name: 'editar', arguments: [...])` | `modal.open(Componente, { … })`, o `v-model:open` |
| Los métodos estáticos (`overlayType()`, `overlaySize()`…) y `overlayAttributes` | Las props de `KoreModal`, o el tercer argumento de `open()` |
| `<livewire:kore-overlay-manager />` | `<KoreModals />`, solo para `useModal()` |
| `close()` | Emitir `close`, con el resultado |
| `closeWith([...])` | El resultado de `await modal.open(…)` |
| `closeAll()` | `modal.closeAll()` |
| `skipBack(2)` | Cerrar cada uno al recibir el resultado del siguiente |
| `escapeClosesAll()`, activo de fábrica | No existe: Escape cierra solo el de arriba |
| `kore:before-close` | `beforeClose`, que admite promesas y recibe el motivo |
| `destroysOnClose()`, `false` | `destroyOnClose`, `true` |
| Tipo `confirm` | [KoreConfirm](feedback/confirm.md) |
| `overlay.defaults` | Solo `overlay.size`; `type` y `position` van en cada modal |

- Un modal sobre otro no oculta al de debajo.
- La cabecera, el pie, el botón de cerrar y los márgenes van incluidos.
- El foco y el scroll se devuelven al empezar a cerrar, no al acabar la animación.
- El contenedor no lleva `aria-live`, que repetía todo el contenido.
- Son nuevos `persistent`, `loading`, `initialFocus`, `returnFocus`, `snapPoints` y los eventos `opened` y `closed`.

## KoreToaster

Documento: [KoreToaster](feedback/toast.md).

| Con Livewire | Con Vue |
|---|---|
| `Toast::success('Guardado')->send()` | `toast.success('Guardado')`, con `useToast()` |
| `->viaSession()` | El flash de Inertia y `useKoreFlash()`: ver [Avisos desde el servidor](feedback/inertia-flash.md) |
| `->action('Deshacer', 'metodo')` | `action: { label: 'Deshacer', onClick }`. Son funciones, no métodos del servidor |
| `->hook('close', 'metodo')` | `onClose`, con el motivo |
| `->resolve($id)` | `toast.promise()` o `toast.update()` |
| `spacing`, `z_index` | No existen |

- `dismissible: false` con `timeout` sí caduca. Con Livewire se quedaba fijo.
- `success`, `info` y `default` usan `toast.timeout`.
- El agrupado tiene en cuenta la posición, y el título ocupa hasta dos líneas.
- Con movimiento reducido el aviso no se cierra al instante: el tiempo no depende de la barra.
- Desde el servidor solo llegan `type`, `title`, `description` y `timeout`.
- Son nuevos `undo()`, `key`, `stacked`, el contenido propio y las acciones que devuelven una promesa.

## KoreConfirm

Documento: [KoreConfirm](feedback/confirm.md).

| Con Livewire | Con Vue |
|---|---|
| `Confirm::make('¿Borrar?')->send()` | `await confirmar('¿Borrar?')`, con `useConfirm()` |
| `->onConfirm('metodo')` | El código que va después del `await`, o `onConfirm` |
| `->onCancel('metodo')` | La respuesta es `false` |
| Tipo `error` | `destructive` |

- En `warning` y `destructive` el foco empieza en Cancelar.
- Son nuevos `requireText`, el tipo `success`, `icon`, `size` por pregunta, el slot y la espera con error de `onConfirm`.

## KoreShell

Documento: [KoreShell](shell/shell.md).

| Con Livewire | Con Vue |
|---|---|
| `navigate`, `route`, `route-params` | `href` con la dirección. Navega el `link` de `createKoreUi()` |
| `match="usuarios.*"`, por nombre de ruta | `match="/usuarios*"`, por dirección |
| `badge-color="danger"` | `badge-color="destructive"` |
| `:smart="false"` en una entrada | `:active="false"` |
| `$store.koreSidebar` | `useSidebar()` |

- La barra no se vuelve a montar al navegar si está en un layout persistente.
- Son nuevos el menú como datos, `v-model:collapsed`, `v-model:opened`, y `match` con expresiones regulares y funciones.

## KoreSpotlight

Documento: [KoreSpotlight](shell/spotlight.md).

| Con Livewire | Con Vue |
|---|---|
| Una clase que extiende `SpotlightProvider` | Una lista en `items`, o `useSpotlightItems()` en cada página |
| `SpotlightItem::make('Pedidos')->url('/pedidos')` | `{ name: 'Pedidos', href: '/pedidos' }` |
| `->dispatch(…)`, `->action('metodo')` | `action`, una función |
| `->when(…)`, `->gate(…)` | Filtrar la lista. `hidden` sigue siendo «solo al buscar» |
| `->dependency(SpotlightDependency::select(…))` | `steps` |
| `SpotlightDependency::search(…, 'POST')` | Una función en `search` |
| `z_index` | No existe: el orden de las capas se lleva solo |

Son nuevos `useSpotlightItems()`, `validate` en los pasos de texto y los eventos.

## KoreCalendar

Documento: [KoreCalendar](https://github.com/koreui/kore-calendar-vue/blob/main/docs/kore-calendar.md).

El motor es el crate `kore-calendar-core` en lugar de PHP, y no hay una clase que extender: los eventos se mandan en la página y los cambios llegan a una ruta.

| Con Livewire | Con Vue |
|---|---|
| `config/kore-calendar.php` | `createKoreCalendar({ … })`, sin grupos: `time.slot_min_time` es `slotMinTime` |
| `slot-duration="30m"` | `:slot-minutes="30"`. Todas las duraciones van en minutos |
| `default_timed_duration`, `default_all_day_duration` | `defaultMinutes`, `defaultAllDayDays` |
| `fixed_week_count` | `fixedWeeks` |
| `week_numbers` `'locale'` | `'january'` |
| `timeline.slots` | `timelineSlotMinutes` |
| `max_stack` sin límite de fábrica | `maxStack: 'auto'`: los que se puedan leer. `null` quita el límite |
| `formats` de `isoFormat` | Opciones de `Intl.DateTimeFormat` |
| `->editable()`, `selectable` | `rules.editable`, `rules.creatable` |
| `event_overlap`, `select_overlap` | `rules.overlap`, `rules.createOverlap` |
| `event_constraint`, `select_constraint` | `rules.withinHours`, `rules.createWithinHours` |
| `snap`, `all_day_maintain_duration` | `rules.snapMinutes`, `rules.keepDuration` |
| `valid_range` | `rules.validFrom`, `rules.validUntil` |
| `onEventClick()` | `@event-click` |
| `date-param`, `view-param` | `useCalendarVisit({ dateParam, viewParam })` |

El cronograma pinta solo las filas que se ven sin pedir nada al servidor, así que no hay `window`.
