const CONTROLS =
    'button, input, textarea, select, summary, [contenteditable], [role=button], [role=slider], [role=combobox], [role=menuitem]';

/** El control que hay entre lo pulsado y el elemento que lo contiene. El gesto es suyo. */
export function controlInside(target: EventTarget | null, container: Element, extra = ''): Element | null {
    const control = (target as Element | null)?.closest(CONTROLS + extra) ?? null;
    return control !== container && container.contains(control) ? control : null;
}
