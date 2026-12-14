import * as AST from './sbot-visitor.js'
import { GeneralComparatorOperator } from './sbot-visitor.js';

export class Compiler implements AST.SbotVisitor {

    visitCondition(node: AST.Condition): string {
        return node.value.accept(this);
    }

    visitBlock(node: AST.Block) {
        let code = "";
        node.instr.forEach(i => {
            code += this.visitInstr(i) + "\n";
        })
    }

    visitExpr(node: AST.Expr) {
        return node.accept(this);
    }

    visitBooleanExpr(node: AST.BooleanExpr) {
        return node.accept(this);
    }

    visitBool(node: AST.Bool) {
        return node.v ? "true" : "false";
    }

    visitLogicalComparator(node: AST.LogicalComparator) {
        return `${node.a.accept(this)} ${node.op} ${node.b.accept(this)}`;
    }

    visitLogics(node: AST.Logics) {
        return `${node.a.accept(this)} ${node.op} ${node.b.accept(this)}`;
    }

    visitNot(node: AST.Not) {
        return `!${node.a.accept(this)}`;
    }

    visitNumberComparator(node: AST.NumberComparator) {
        return `${node.a.accept(this)} ${node.op} ${node.b.accept(this)}`;
    }

    visitCallExpr(node: AST.CallExpr): string {
        const name = node.func.ref?.name;
        const params = node.param.map(p => p.accept(this)).join(", ");
        return `${name}(${params})`;
    }

    visitNumberExpr(node: AST.NumberExpr) {
        throw new Error('Method not implemented.');
    }

    visitArithm(node: AST.Arithm) {
        throw new Error('Method not implemented.');
    }

    visitCM(node: AST.CM) {
        throw new Error('Method not implemented.');
    }

    visitDegree(node: AST.Degree) {
        throw new Error('Method not implemented.');
    }

    visitFrontDistance(node: AST.FrontDistance) {
        throw new Error('Method not implemented.');
    }

    visitInt(node: AST.Int) {
        throw new Error('Method not implemented.');
    }

    visitM(node: AST.M) {
        throw new Error('Method not implemented.');
    }

    visitMinus(node: AST.Minus) {
        throw new Error('Method not implemented.');
    }

    visitMM(node: AST.MM) {
        throw new Error('Method not implemented.');
    }

    visitRadian(node: AST.Radian) {
        throw new Error('Method not implemented.');
    }

    visitTimestamp(node: AST.Timestamp) {
        throw new Error('Method not implemented.');
    }

    visitVar(node: AST.Var) {
        throw new Error('Method not implemented.');
    }

    visitFunctionDeclaration(node: AST.FunctionDeclaration): string {
        let name = `${node.return} ${node.name}`;
        let param = node.params.map(p => p.accept(this)).join(", ");
        let instr = node.instr.instr.map(c => c.accept(this)).join("");
        return `${name}(${param})\n{${instr}}`;
    }

    visitInstr(node: AST.Instr): string {
        switch (node.$type) {
            case "Assign": {
                return this.visitAssign(node as AST.Assign);
            }
            case "Break": {
                return this.visitBreak(node as AST.Break);
            }
            case "CallInstr": {
                return this.visitCallInstr(node as AST.CallInstr);
            }
            case "Declare": {
                return this.visitDeclare(node as AST.Declare);
            }
            case "If": {
                return this.visitIf(node as AST.If);
            }
            case "Loop": {
                return this.visitLoop(node as AST.Loop);
            }
            case "Return": {
                return this.visitReturn(node as AST.Return);
            }
            case "Move": {
                return this.visitMove(node as AST.Move);
            }
            case "SetSpeed": {
                return this.visitSetSpeed(node as AST.SetSpeed);
            }
            case "Turn": {
                return this.visitTurn(node as AST.Turn);
            }
            case "TurnExp": {
                return this.visitTurnExp(node as AST.TurnExp);
            }
            default:
                throw new Error('Method not implemented.');

        }
    }

    visitAssign(node: AST.Assign): string {
        return node.var.ref?.name + " = " + node.value.accept(this) + ";";
    }

    visitBreak(node: AST.Break): string {
        return "break;";
    }

    visitCallInstr(node: AST.CallInstr): string {
        const name = node.func.ref?.name;
        const params = node.param.map(p => p.accept(this)).join(", ");
        return `${name}(${params});`;
    }

    visitDeclare(node: AST.Declare): string {
        return `let ${node.name}: ${node.type} = ${node.value.accept(this)};`;
    }

    visitIf(node: AST.If) {
        return `
            if ${node.cond.accept(this)} {
                ${node.if_.instr.map(i => i.accept(this)).join("")}
            } ${node.else_ ? `else {
                ${node.else_.instr.map(i => i.accept(this)).join("")}
            }` : ""}`
            ;
    }

    visitLoop(node: AST.Loop) {
        return `loop ${node.cond} {
            ${node.do_.instr.map(i => i.accept(this))
            }`;
    }

    visitMove(node: AST.Move): string {
        throw new Error('Method not implemented.');
    }

    visitReturn(node: AST.Return): string {
        return `return ${node.value.accept(this)};`;
    }

    visitSetSpeed(node: AST.SetSpeed): string {
        throw new Error('Method not implemented.');
    }

    visitTurn(node: AST.Turn): string {
        throw new Error('Method not implemented.');
    }

    visitTurnExp(node: AST.TurnExp): string {
        throw new Error('Method not implemented.');
    }

    visitProgram(node: AST.Program): string {
        let code = "";
        node.funcs.forEach(f => code += this.visitFunctionDeclaration(f));
        return code;
    }

    visitVariableDeclaration(node: AST.VariableDeclaration) {
        throw new Error('Method not implemented.');
    }

    visitParam(node: AST.Param) {
        return node.type + " " + node.name;
    }

}
