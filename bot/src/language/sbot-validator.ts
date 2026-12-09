import type { ValidationAcceptor, ValidationChecks } from 'langium';
import type { SbotAstType, Person } from './generated/ast.js';
import type { SbotServices } from './sbot-module.js';

/**
 * Register custom validation checks.
 */
export function registerValidationChecks(services: SbotServices) {
    const registry = services.validation.ValidationRegistry;
    const validator = services.validation.SbotValidator;
    const checks: ValidationChecks<SbotAstType> = {
        Person: validator.checkPersonStartsWithCapital
    };
    registry.register(checks, validator);
}

/**
 * Implementation of custom validations.
 */
export class SbotValidator {

    checkPersonStartsWithCapital(person: Person, accept: ValidationAcceptor): void {
        if (person.name) {
            const firstChar = person.name.substring(0, 1);
            if (firstChar.toUpperCase() !== firstChar) {
                accept('warning', 'Person name should start with a capital.', { node: person, property: 'name' });
            }
        }
    }

}
