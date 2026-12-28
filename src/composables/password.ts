import type { KoreMessages } from '../locale/es';
import { replaceText } from '../utils/text';

export interface KorePasswordRule {
    id: string;
    label: string;
    test: (value: string) => boolean;
}

/**
 * Las reglas del original, con las clases de caracteres que usa la regla `Password`
 * de Laravel: «ñ» y «Á» son letras, no símbolos.
 */
export function passwordRules(messages: KoreMessages['form'], minLength: number): KorePasswordRule[] {
    return [
        { id: 'length', label: replaceText(messages.password_rule_length, { min: minLength }), test: (v) => [...v].length >= minLength },
        { id: 'uppercase', label: messages.password_rule_uppercase, test: (v) => /\p{Lu}/u.test(v) },
        { id: 'lowercase', label: messages.password_rule_lowercase, test: (v) => /\p{Ll}/u.test(v) },
        { id: 'number', label: messages.password_rule_number, test: (v) => /\p{N}/u.test(v) },
        { id: 'special', label: messages.password_rule_special, test: (v) => /[\p{Z}\p{S}\p{P}]/u.test(v) },
    ];
}

/** De 0 a 4, según cuántas se cumplen. Con cinco reglas, cuatro ya es el máximo, como en el original. */
export const passwordLevel = (passed: number, total: number): number => (total ? Math.ceil((passed * 4) / total) : 0);
