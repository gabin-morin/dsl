import type { ValidationAcceptor, ValidationChecks } from 'langium';
import type { SbotAstType, Function_ } from './generated/ast.js';
import type { SbotServices } from './sbot-module.js';

export function registerValidationChecks(services: SbotServices) {
    const registry = services.validation.ValidationRegistry;
    const validator = services.validation.SbotValidator;

    const checks: ValidationChecks<SbotAstType> = {
        Function_: validator.checkFunctionName
    };

    registry.register(checks, validator);
}

export class SbotValidator {

    checkFunctionName(
        func: Function_,
        accept: ValidationAcceptor
    ): void {
        if (!/^[a-z]/.test(func.ident)) {
            accept('warning',
                'Le nom de la fonction doit commencer par une minuscule.',
                { node: func, property: 'ident' }
            );
        }
    }
}