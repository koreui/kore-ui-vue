/**
 * Los colores de insignias, etiquetas, avisos e iconos. Donde el color pinta TEXTO se
 * usa el token `-text`: el base está pensado para ser un fondo y sobre su propio tinte
 * no llega a AA.
 */
import type { KoreColor } from '../config';

export type KoreTone = KoreColor | 'muted';
export type KoreBadgeVariant = 'soft' | 'solid' | 'outline';

export const BADGE: Record<KoreBadgeVariant, Record<KoreTone, string>> = {
    solid: {
        primary: 'bg-kore-primary text-kore-primary-fg',
        secondary: 'bg-kore-secondary text-kore-secondary-fg ring-1 ring-inset ring-kore-border',
        success: 'bg-kore-success text-kore-success-fg',
        warning: 'bg-kore-warning text-kore-warning-fg',
        destructive: 'bg-kore-destructive text-kore-destructive-fg',
        info: 'bg-kore-info text-kore-info-fg',
        muted: 'bg-kore-muted text-kore-muted-fg ring-1 ring-inset ring-kore-border',
    },
    outline: {
        primary: 'border border-kore-primary text-kore-primary-text',
        secondary: 'border border-kore-border text-kore-fg',
        success: 'border border-kore-success text-kore-success-text',
        warning: 'border border-kore-warning text-kore-warning-text',
        destructive: 'border border-kore-destructive text-kore-destructive-text',
        info: 'border border-kore-info text-kore-info-text',
        muted: 'border border-kore-border text-kore-muted-fg',
    },
    soft: {
        primary: 'bg-kore-primary/10 text-kore-primary-text ring-1 ring-inset ring-kore-primary/20',
        secondary: 'bg-kore-secondary text-kore-secondary-fg ring-1 ring-inset ring-kore-border',
        success: 'bg-kore-success/10 text-kore-success-text ring-1 ring-inset ring-kore-success/20',
        warning: 'bg-kore-warning/10 text-kore-warning-text ring-1 ring-inset ring-kore-warning/20',
        destructive: 'bg-kore-destructive/10 text-kore-destructive-text ring-1 ring-inset ring-kore-destructive/20',
        info: 'bg-kore-info/10 text-kore-info-text ring-1 ring-inset ring-kore-info/20',
        muted: 'bg-kore-muted text-kore-muted-fg ring-1 ring-inset ring-kore-border',
    },
};

/** Una etiqueta gris se lee como contenido, no como algo apagado. */
export const CHIP_MUTED: Record<KoreBadgeVariant, string> = {
    solid: 'bg-kore-muted text-kore-fg',
    outline: 'border border-kore-border text-kore-fg',
    soft: 'bg-kore-muted text-kore-fg ring-1 ring-inset ring-kore-border',
};

export const FILL: Record<KoreTone, string> = {
    primary: 'bg-kore-primary', secondary: 'bg-kore-secondary-fg', success: 'bg-kore-success', warning: 'bg-kore-warning',
    destructive: 'bg-kore-destructive', info: 'bg-kore-info', muted: 'bg-kore-muted-fg',
};

export const TEXT: Record<KoreTone, string> = {
    primary: 'text-kore-primary-text', secondary: 'text-kore-secondary-fg', success: 'text-kore-success-text', warning: 'text-kore-warning-text',
    destructive: 'text-kore-destructive-text', info: 'text-kore-info-text', muted: 'text-kore-muted-fg',
};

/** Un icono sobre su tinte: la tesela de una métrica, el círculo de un resultado. */
export const TINT: Record<KoreTone, string> = {
    primary: 'bg-kore-primary/10 text-kore-primary-text', secondary: 'bg-kore-secondary text-kore-secondary-fg',
    success: 'bg-kore-success/10 text-kore-success-text', warning: 'bg-kore-warning/10 text-kore-warning-text',
    destructive: 'bg-kore-destructive/10 text-kore-destructive-text', info: 'bg-kore-info/10 text-kore-info-text',
    muted: 'bg-kore-muted text-kore-muted-fg',
};
