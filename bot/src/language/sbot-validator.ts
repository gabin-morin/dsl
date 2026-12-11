import type { ValidationAcceptor, ValidationChecks } from 'langium';
import { SbotAstType, Program, FunctionDeclaration, Declare, Param, CallInstr, Return, CallExpr, Break } from './generated/ast.js';
import type { SbotServices } from './sbot-module.js';

export function registerValidationChecks(services: SbotServices) {
    const registry = services.validation.ValidationRegistry;
    const validator = services.validation.SbotValidator;

    const checks: ValidationChecks<SbotAstType> = {
        Program: validator.checkMain,
        FunctionDeclaration: validator.checkFunction,
        Return: validator.checkReturnVoid,
        Declare: validator.checkVariableName,
        Param: validator.checkParamName,
        CallExpr: validator.checkParamNumberCall,
        CallInstr: validator.checkParamNumberCall,
        Break: validator.checkInstrBreak,
    };

    registry.register(checks, validator);
}

export class SbotValidator {

    private readonly snakeCase = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

    checkMain(prg: Program, accept: ValidationAcceptor): void {
        if (prg.funcs.filter(e => e.name == "main").length != 1) {
            accept('error', 'The program must contain exactly one main function.', {
                node: prg, property: 'funcs'
            })
        }
    }

    checkFunction(
        func: FunctionDeclaration,
        accept: ValidationAcceptor
    ): void {
        if (!this.snakeCase.test(func.name)) {
            accept('warning',
                'Function names should follow the snake_case naming convention.',
                { node: func, property: 'name' }
            );
        }

        const names = new Set<string>();

        func.params.forEach(p => {
            if (names.has(p.name)) {
                accept('error', 'There is already a parameter with this name', {
                    node: p,
                    property: 'name'
                });
            }
            names.add(p.name);
        });
    }

    checkReturnVoid(retrn: Return, accept: ValidationAcceptor): void {
        if (!retrn.value) {
            return;
        }
        let parent = retrn.$container;

        while (parent) {
            if (parent.$type === "FunctionDeclaration") {
                if ((parent as FunctionDeclaration).return === "void") {
                    accept('error', 'A void function cannot return a value.', {
                        node: retrn, property: 'value'
                    });
                }
                return;
            }

            parent = parent.$container;
        }
    }

    checkVariableName(
        variable: Declare,
        accept: ValidationAcceptor
    ): void {
        if (!this.snakeCase.test(variable.name)) {
            accept('warning',
                'Le nom de la variable doit être en snake_case.',
                { node: variable, property: 'name' }
            );
        }
    }

    checkParamName(
        param: Param,
        accept: ValidationAcceptor
    ): void {
        if (!this.snakeCase.test(param.name)) {
            accept('warning',
                'Le nom du paramètre doit être en snake_case.',
                { node: param, property: 'name' }
            );
        }
    }

    checkParamNumberCall(call: CallInstr | CallExpr, accept: ValidationAcceptor): void {
        const func = call.func.ref;

        if (!func) return;

        if (call.param.length !== func.params.length) {
            accept('error',
                `${func.params.length} attendu(s), mais ${call.param.length} donné(s)`,
                { node: call, property: 'func' }
            );
        }
    }

    checkInstrBreak(br: Break, accept: ValidationAcceptor): void {
        let parent = br.$container;
        while (parent) {
            if (parent.$type === "Loop") {
                return;
            }

            parent = parent.$container;
        }

        accept('error', 'Break must be inside a loop', {
            node: br
        });
    }
}