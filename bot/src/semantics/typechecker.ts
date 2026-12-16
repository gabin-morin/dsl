import * as AST from './sbot-visitor.js';
import type { AstNode } from 'langium';

// undefined = type inconnu ou erreur deja signalee.
export type ExprType = AST.VarType | undefined;

export class TypeChecker extends AST.SbotValidationVisitor {
    private currentFunction?: AST.FunctionDeclaration;
    private loopDepth = 0;

    private error(node: AstNode, message: string): void {
        this.validationAccept('error', message, { node });
    }

    private isDistance(type: ExprType): type is AST.Distance {
        return type === 'm' || type === 'cm' || type === 'mm';
    }

    private isAngle(type: ExprType): type is AST.TypeRota {
        return type === 'deg' || type === 'rad';
    }

    private isNumber(type: ExprType): boolean {
        return type === 'int' || this.isDistance(type) || this.isAngle(type);
    }

    private sameFamily(a: AST.VarType, b: AST.VarType): boolean {
        return a === b || (this.isDistance(a) && this.isDistance(b));
    }

    private compatible(
        expected: AST.VarType,
        actual: AST.VarType
    ): boolean {

        if (expected === actual)
            return true;

        // Compatibilite entre distances
        if (this.isDistance(expected) && this.isDistance(actual))
            return true;

        // Compatibilite entre angles
        if (this.isAngle(expected) && this.isAngle(actual))
            return true;

        // Conversion implicite des entiers
        if (actual === "int")
            return this.isDistance(expected) || this.isAngle(expected);

        return false;
    }

    private checkValue(node: AST.Expr, expected: AST.VarType, context: string): void {
        const actual = this.visitExpr(node);
        if (actual !== undefined && !this.compatible(expected, actual)) {
            this.error(node, `${context} : type ${expected} attendu, ${actual} obtenu.`);
        }
    }

    // Les expressions renvoient leur type Sbot, pas leur type C++.
    visitExpr(node: AST.Expr): ExprType {
        if (node.$type === 'Expr' || node.$type === 'BooleanExpr' || node.$type === 'NumberExpr') {
            this.error(node, 'Expression sans type concret.');
            return undefined;
        }
        return node.accept(this) as ExprType;
    }

    visitBooleanExpr(node: AST.BooleanExpr): ExprType { return this.visitExpr(node); }
    visitNumberExpr(node: AST.NumberExpr): ExprType { return this.visitExpr(node); }
    visitInt(_node: AST.Int): ExprType { return 'int'; }
    visitBool(_node: AST.Bool): ExprType { return 'bool'; }
    visitM(_node: AST.M): ExprType { return 'm'; }
    visitCM(_node: AST.CM): ExprType { return 'cm'; }
    visitMM(_node: AST.MM): ExprType { return 'mm'; }
    visitDegree(_node: AST.Degree): ExprType { return 'deg'; }
    visitRadian(_node: AST.Radian): ExprType { return 'rad'; }
    visitFrontDistance(_node: AST.FrontDistance): ExprType { return 'mm'; }
    visitTimestamp(_node: AST.Timestamp): ExprType { return 'int'; }

    visitVar(node: AST.Var): ExprType {
        // Langium signale deja les references non resolues.
        return node.v.ref?.type;
    }

    visitArithm(node: AST.Arithm): ExprType {
        const a = this.visitExpr(node.a);
        const b = this.visitExpr(node.b);
        if (a === undefined || b === undefined) return undefined;

        if (a === 'int' && b === 'int') return 'int';
        switch (node.op) {
            case '+':
            case '-':
                if (this.isDistance(a) && this.isDistance(b)) return 'mm';
                if (this.isAngle(a) && this.isAngle(b))
                    return "deg";
                break;
            case '*':
                if (a === 'int' && this.isDistance(b)) return 'mm';
                if (b === 'int' && this.isDistance(a)) return 'mm';
                if (a === 'int' && this.isAngle(b)) return b;
                if (b === 'int' && this.isAngle(a)) return a;
                break;
            case '/':
                if (this.isDistance(a) && this.isDistance(b)) return 'int';
                if (this.isDistance(a) && b === 'int') return 'mm';
                if (this.isAngle(a) && b === 'int') return a;
                if (this.isAngle(a) && a === b) return 'int';
                break;
        }
        this.error(node, `Operation incompatible : ${a} ${node.op} ${b}.`);
        return undefined;
    }

    visitMinus(node: AST.Minus): ExprType {
        const a = this.visitExpr(node.a);
        if (a === undefined) return undefined;
        if (this.isNumber(a)) return a;
        this.error(node, `Le signe - attend un nombre, pas ${a}.`);
        return undefined;
    }

    visitLogics(node: AST.Logics): ExprType {
        const a = this.visitExpr(node.a);
        const b = this.visitExpr(node.b);
        if (a === undefined || b === undefined) return undefined;
        if (a === 'bool' && b === 'bool') return 'bool';
        this.error(node, `${node.op} attend deux booleens, pas ${a} et ${b}.`);
        return undefined;
    }

    visitNot(node: AST.Not): ExprType {
        const a = this.visitExpr(node.a);
        if (a === undefined) return undefined;
        if (a === 'bool') return 'bool';
        this.error(node, `! attend un booleen, pas ${a}.`);
        return undefined;
    }

    visitLogicalComparator(node: AST.LogicalComparator): ExprType {
        const a = this.visitExpr(node.a);
        const b = this.visitExpr(node.b);
        if (a === undefined || b === undefined) return undefined;
        if (this.sameFamily(a, b)) return 'bool';
        this.error(node, `Comparaison incompatible : ${a} ${node.op} ${b}.`);
        return undefined;
    }

    visitNumberComparator(node: AST.NumberComparator): ExprType {
        const a = this.visitExpr(node.a);
        const b = this.visitExpr(node.b);
        if (a === undefined || b === undefined) return undefined;
        if (this.isNumber(a) && this.isNumber(b) && this.sameFamily(a, b)) return 'bool';
        this.error(node, `Comparaison numerique incompatible : ${a} ${node.op} ${b}.`);
        return undefined;
    }

    visitCondition(node: AST.Condition): ExprType {
        const type = this.visitExpr(node.value);
        if (type === undefined) return undefined;
        if (type === 'bool') return 'bool';
        this.error(node.value, `Une condition doit etre booleenne, pas ${type}.`);
        return undefined;
    }

    private checkArguments(node: AST.CallExpr | AST.CallInstr): void {
        const func = node.func.ref;
        if (func && func.params.length !== node.param.length) {
            this.error(node, `${func.name} attend ${func.params.length} argument(s), ${node.param.length} fourni(s).`);
        }
        node.param.forEach((arg, i) => {
            const param = func?.params[i];
            if (param) this.checkValue(arg, param.type, `Argument ${i + 1} (${param.name})`);
            else this.visitExpr(arg);
        });
    }

    visitCallExpr(node: AST.CallExpr): ExprType {
        this.checkArguments(node);
        const func = node.func.ref;
        if (!func) return undefined;
        const type = func.return ?? 'void';
        if (type === 'void') {
            this.error(node, `La fonction ${func.name} ne renvoie aucune valeur.`);
            return undefined;
        }
        return type;
    }

    visitCallInstr(node: AST.CallInstr): void { this.checkArguments(node); }

    visitDeclare(node: AST.Declare): void {
        if (node.value) this.checkValue(node.value, node.type, `Declaration de ${node.name}`);
    }

    visitAssign(node: AST.Assign): void {
        const variable = node.var.ref;
        if (variable) this.checkValue(node.value, variable.type, `Affectation de ${variable.name}`);
        else this.visitExpr(node.value);
    }

    visitReturn(node: AST.Return): void {
        const expected = this.currentFunction?.return ?? 'void';
        if (expected === 'void') {
            if (node.value) {
                this.visitExpr(node.value);
                this.error(node, 'Une fonction void ne doit pas renvoyer de valeur.');
            }
        } else if (!node.value) {
            this.error(node, `Une valeur de type ${expected} doit etre retournee.`);
        } else {
            this.checkValue(node.value, expected, 'Retour de fonction');
        }
    }

    visitIf(node: AST.If): void {
        this.visitCondition(node.cond);
        this.visitBlock(node.if_);
        if (node.else_) this.visitBlock(node.else_);
    }

    visitLoop(node: AST.Loop): void {
        this.visitCondition(node.cond);
        this.loopDepth++;
        try { this.visitBlock(node.do_); }
        finally { this.loopDepth--; }
    }

    visitBreak(node: AST.Break): void {
        if (this.loopDepth === 0) this.error(node, 'break doit etre dans une boucle.');
    }

    visitMove(node: AST.Move): void {
        this.checkValue(node.value, 'mm', 'move');
    }

    visitTurnExp(node: AST.TurnExp): void {
        const type = this.visitExpr(node.value);
        if (type !== undefined && type !== 'int' && !this.isAngle(type)) {
            this.error(node.value, `turn attend un angle, pas ${type}.`);
        }
    }

    visitSetSpeed(node: AST.SetSpeed): void {
        const type = this.visitExpr(node.value);

        if (type === undefined) {
            return;
        }

        if (type !== "int" && !this.isDistance(type)) {
            this.error(
                node.value,
                `set_speed attend une vitesse, pas ${type}.`
            );
        }
    }

    visitTurn(_node: AST.Turn): void { }

    visitVariableDeclaration(node: AST.VariableDeclaration): void {
        if (AST.isDeclare(node)) this.visitDeclare(node);
        else if (AST.isParam(node)) this.visitParam(node);
    }

    visitParam(_node: AST.Param): void { }

    visitInstr(node: AST.Instr): void {
        if (node.$type === 'Instr') {
            this.error(node, 'Instruction sans type concret.');
            return;
        }
        node.accept(this);
    }

    visitBlock(node: AST.Block): void {
        const names = new Set<string>();
        for (const instr of node.instr) {
            if (AST.isDeclare(instr)) {
                if (names.has(instr.name)) this.error(instr, `Variable ${instr.name} deja declaree dans ce bloc.`);
                names.add(instr.name);
            }
            this.visitInstr(instr);
        }
    }

    private definitelyReturns(block: AST.Block): boolean {
        for (const instr of block.instr) {
            if (AST.isReturn(instr)) return true;
            if (AST.isIf(instr) && instr.else_
                && this.definitelyReturns(instr.if_) && this.definitelyReturns(instr.else_)) return true;
        }
        return false;
    }

    visitFunctionDeclaration(node: AST.FunctionDeclaration): void {
        const previousFunction = this.currentFunction;
        const previousDepth = this.loopDepth;
        this.currentFunction = node;
        this.loopDepth = 0;
        try {
            const names = new Set<string>();
            for (const param of node.params) {
                if (names.has(param.name)) this.error(param, `Parametre ${param.name} deja declare.`);
                names.add(param.name);
                this.visitParam(param);
            }
            for (const instr of node.instr.instr) {
                if (AST.isDeclare(instr) && names.has(instr.name)) {
                    this.error(instr, `La variable ${instr.name} masque un parametre dans le bloc de la fonction.`);
                }
            }
            this.visitBlock(node.instr);
            if ((node.return ?? 'void') !== 'void' && !this.definitelyReturns(node.instr)) {
                this.error(node, `La fonction ${node.name} ne renvoie pas une valeur sur tous les chemins.`);
            }
        } finally {
            this.currentFunction = previousFunction;
            this.loopDepth = previousDepth;
        }
    }

    visitProgram(node: AST.Program): void {
        const names = new Set<string>();
        for (const func of node.funcs) {
            if (names.has(func.name)) this.error(func, `Fonction ${func.name} deja declaree.`);
            names.add(func.name);
            if (func.name === 'main' && (func.params.length !== 0 || (func.return ?? 'void') !== 'void')) {
                this.error(func, 'main doit etre void et sans parametre.');
            }
            this.visitFunctionDeclaration(func);
        }
        if (!names.has('main')) this.error(node, 'Le programme doit definir une fonction main.');
    }
}