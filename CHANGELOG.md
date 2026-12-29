# Changelog

## Sin publicar

- Repaso página a página contra la demo de kore-ui. Se corrigen el foco que perdía `KoreTagInput` tras la primera etiqueta, la lista de `KoreSelect` que bajaba al llegar a `max`, el calendario de meses y años a todo el ancho, el código que no se veía en `KoreColorPicker` con pocas columnas, los iconos que ignoraban una clase de tamaño menor y varios detalles de aspecto.
- `KoreSelect` sin buscador: escribir el principio de una opción lleva hasta ella. `KoreTooltip` sale en táctil al mantener el dedo. Pulsar la descripción de una casilla, un radio o un interruptor lo cambia, y pulsar el prefijo de un campo lo enfoca.
- `KoreNumber` con botones ocupa lo justo; con `block`, todo el ancho. `KoreKbd` gana `variant="flat"`.
- `KoreDataTable`: la fila elegida vuelve a tener fondo, y sus celdas fijas son opacas; el botón de copiar va en la línea de su texto; sí/no, imagen y acciones van centradas; sí/no lleva un círculo cuando se puede cambiar; `exportHidden`. Los gráficos miden de verdad las etiquetas de fechas, y en el móvil salen más.
- Segundo repaso: las migas vuelven a enseñar el foco del teclado; los botones del pie de `KoreCard`, `KoreEmptyState`, `KoreStepper`, `KoreTab` y `KoreBreadcrumbs` ya no salen pegados; `KoreTab` gana el slot `empty`; `KoreDescriptions` escribe «Sí» y «No», y los textos sin espacios no se salen de su caja.
- `KoreModal`: `flush` para contenido de borde a borde; uno sobre otro ya no oscurece el doble; un modal largo no nace con el foco en un botón que no se ve; el doble clic no lo cierra; `fullscreen` ignora `size`, y las duraciones son las de kore-ui.
- Toasts: F8 lleva el foco a ellos, `onClose` recibe el motivo, al cerrarlos el foco vuelve a su sitio y en el móvil no se salen de la pantalla.
- Configuración nueva: `overlay.size`, `toast.hotkey`, `ui.icon.size`, `ui.descriptions.size`, `ui.kbd`, `ui.prose`, `ui.result`, `form.rating`, `form.keyValue`, `shell.sidebar.placement`, `spotlight.placeholder` y `spotlight.search`.
- `visitAsync()`: el error lleva en `errors` todos los de validación, por campo.
- `useLinkTag()`: la etiqueta con la que otro paquete pinta sus enlaces, la misma que usan los componentes.
- `KoreDataTable`: búsqueda, filtros, orden, páginas, selección, acciones, edición, vistas y exportación, con las filas en el navegador o con el servidor mediante `useTableVisit()`. `KorePagination` gana `variant` y `more`.
- Gráficos: `KoreChart` con línea, área, barras, puntos, cascada, donut, embudo, medidor y mapa de calor, y sus piezas de ejes, leyenda, tooltip, zoom, referencias y datos en directo. Los pinta el servidor, sin librerías.
- Fuera de iOS, abrir un modal, un cajón o la búsqueda ya no fija el `<body>`: en Firefox se llevaba las cabeceras fijas.
- Navegación y shell: `KoreShell`, `KoreSidebar` y sus piezas con `useSidebar()`, `KoreNavbar`, `KoreToolbar`, `KoreBreadcrumbs`, `KoreSpeedDial`, `KoreSpotlight` con `useSpotlight()` y `useSpotlightItems()`, y `KoreThemeSwitch` con `useTheme()`. `createKoreUi` gana `currentUrl` y `cookies`, para que el servidor pinte el menú y el tema como los dejó el usuario.
- Un modal, una confirmación o el velo de página abiertos desde un popover salen por encima, y los avisos se siguen viendo. Todos los paneles se cierran al pulsar en un iframe o en la pista de un `KoreRange`.
- Colecciones: `KoreTree`, `KoreSortable`, `KoreOrderList`, `KoreTransfer`, `KoreKanban`, `KoreSplitter` y `KoreCarousel`, con sus piezas. Las listas se ordenan también en fila y en rejilla, y el tablero guarda los cambios de uno en uno.
- Interactivos: `KoreDropdown`, `KorePopover`, `KoreTooltip`, `KoreTab`, `KoreAccordion` y `KoreStepper`, con sus piezas, y `KoreSkeletonStepper`.
- Los paneles de fecha, hora y color se cierran también en iOS al tocar fuera, y no al usar un select o un modal abiertos desde ellos.
- Presentación y datos: `KoreAlert`, `KoreAvatar`, `KoreAvatarGroup`, `KoreBadge`, `KoreBoolean`, `KoreButtonGroup`, `KoreCard`, `KoreChip`, `KoreClipboard`, `KoreDescriptions`, `KoreDivider`, `KoreEmptyState`, `KoreKbd`, `KoreLoading`, `KorePageLoading` con `usePageLoading()`, `KorePagination`, `KoreProgress`, `KoreProgressCircle`, `KoreResult`, `KoreSkeleton` y sus siluetas, `KoreStats`, `KoreTable` y `KoreTimeline`.
- `createKoreUi({ link })`: con el `Link` de Inertia, todo lo que tiene `href` navega sin recargar, también `KoreButton`.
- `ui.look`: borde, sombra, relleno y densidad de todas las superficies.
- `KoreEditor`, texto con formato que guarda HTML o markdown, y `KoreProse` para publicarlo. `sanitizeHtml`, `markdownToHtml` y `htmlToMarkdown` sirven también en Node.
- Formularios, cuarto grupo: `KoreRepeater`, `KoreKeyValue` y `KoreFloatLabel`. `KoreNumber` sin botones ya no centra el número.
- Formularios, tercer grupo: `KoreMaskable`, `KoreInputOtp`, `KoreTagInput`, `KoreRange`, `KoreRating`, `KoreColorPicker` y `KoreUpload`, con `createUploader()` y `KoreUploadError`.
- Formularios, segundo grupo: `KoreDatepicker` y `KoreTimePicker`, con su sección `form.datepicker` en la configuración.
- `KoreSelect` múltiple: `reset()` de `<Form>` de Inertia recupera también una lista que se había vaciado. Un `reset` del navegador que se cancela ya no lo reinicia.
- Formularios, primer grupo: `KoreTextarea`, `KoreNumber`, `KorePassword`, `KoreCheckbox`, `KoreCheckboxGroup`, `KoreRadio`, `KoreRadioGroup` y `KoreToggle`. `KoreInput` gana los slots `end` y `below`.
- Primera fase: `createKoreUi`, tema y textos sincronizados con kore-ui, `KoreButton`, `KoreIcon`, `KoreSpinner`, `KoreField`, `KoreInput`, `KoreSelect`, `KoreModal`, `KoreConfirm`, `KoreToaster`, `KoreModals` con `useModal()`, y `useKoreFlash` y `visitAsync` para Inertia.
