import type { ValidationAcceptor, ValidationChecks } from 'langium';
import type { SbotAstType, Function_, Declare, Param } from './generated/ast.js';
import type { SbotServices } from './sbot-module.js';

export function registerValidationChecks(services: SbotServices) {
    const registry = services.validation.ValidationRegistry;
    const validator = services.validation.SbotValidator;

    const checks: ValidationChecks<SbotAstType> = {
        Function_: validator.checkFunctionName,
        Declare: validator.checkVariableName,
        Param: validator.checkParamName
    };

    registry.register(checks, validator);
}

export class SbotValidator {

    private readonly snakeCase = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

    checkFunctionName(
        func: Function_,
        accept: ValidationAcceptor
    ): void {
        if (!this.snakeCase.test(func.ident)) {
            accept('warning',
                'Le nom de la fonction doit être en snake_case.',
                { node: func, property: 'ident' }
            );
        }
    }

    checkVariableName(
        variable: Declare,
        accept: ValidationAcceptor
    ): void {
        if (!this.snakeCase.test(variable.var)) {
            accept('warning',
                'Le nom de la variable doit être en snake_case.',
                { node: variable, property: 'var' }
            );
        }
    }

    checkParamName(
        param: Param,
        accept: ValidationAcceptor
    ): void {
        if (!this.snakeCase.test(param.ident)) {
            accept('warning',
                'Le nom du paramètre doit être en snake_case.',
                { node: param, property: 'ident' }
            );
        }
    }

    checkTypeReturnFunction(f: Function_, accept: ValidationAcceptor): void {
        const returnType = f.return ?? "void";
        f.instr.instr.forEach(instr => {
            if (instr.$type == "Return") {
                switch (returnType) {
                    case "void": {
                        if (!!instr.value) {
                            accept("error", "a void function do not return a non void expression", {
                                node: instr, property: "value"
                            });
                        }
                    }
                    case "int": {
                        if (!instr.value) {
                            accept("error", "a int function do not return a void expression", {
                                node: instr, property: "value"
                            });
                        } else {
                        }
                    }
                }
            }
        })
    }
}