import * as AST from './sbot-visitor.js'

export class Compiler implements AST.SbotVisitor {

    visitVariableDeclaration(node: AST.VariableDeclaration) {
        switch (node.$type) {
            case "Declare":
                return (node as AST.Declare).accept(this);
            case "Param":
                return (node as AST.Param).accept(this);
        }
    }

    visitCondition(node: AST.Condition): string {
        return node.value.accept(this);
    }

    visitBlock(node: AST.Block): string {
        return node.instr
            .map(i => i.accept(this))
            .join("\n");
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

    visitLogics(node: AST.Logics): string {
        const op = node.op === "xor" ? "!=" : node.op;
        return `(${node.a.accept(this)} ${op} ${node.b.accept(this)})`;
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
        return node.accept(this);
    }

    visitArithm(node: AST.Arithm): string {
        return `(${node.a.accept(this)} ${node.op} ${node.b.accept(this)})`;
    }

    visitCM(node: AST.CM): string {
        return (node.v)+"";
    }

    visitDegree(node: AST.Degree) {
        return node.v + "";
    }

    visitFrontDistance(node: AST.FrontDistance) {
        return "front distance";

    }

    visitInt(node: AST.Int) {
        return node.v + "";
    }

    visitM(node: AST.M) {
        return (node.v);
    }

    visitMinus(node: AST.Minus) {
        return `-${node.a.accept(this)}`
    }

    visitMM(node: AST.MM) {
        return node.v + "";
    }

    visitRadian(node: AST.Radian) {
        return (node.v)+"";
    }

    visitTimestamp(node: AST.Timestamp): string {
        return "millis()";
    }

    visitVar(node: AST.Var) {
        return `${node.v.ref!.name}${multipler(node.v.ref!.type)}`;
    }

    visitFunctionDeclaration(node: AST.FunctionDeclaration): string {
        const type = getType(node.return);

        const name = node.name === "main"
            ? "sbot_main"
            : node.name;

        const param = node.params
            .map(p => p.accept(this))
            .join(", ");

        const instr = node.instr.accept(this);

        return `${type} ${name}(${param}) \n{\n${instr}\n}`;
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
                throw new Error('Instr not implemented.');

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
        const type = getType(node.type);

        if (node.value) {
            return `${type} ${node.name} = ${node.value.accept(this)};`;
        }

        return `${type} ${node.name};`;
    }

    visitIf(node: AST.If): string {
        return `if (${node.cond.accept(this)}) {\n${node.if_.accept(this)}
            }${node.else_ ? ` else {\n${node.else_.accept(this)}\n}` : ""}`;
    }

    visitLoop(node: AST.Loop): string {
        return `loop (${node.cond.accept(this)}) {\n${node.do_.accept(this)}\n}`;
    }

    visitMove(node: AST.Move): string {
        return "ahaha le move";
    }

    visitReturn(node: AST.Return): string {
        return node.value
            ? `return ${node.value.accept(this)};`
            : "return;";
    }

    visitSetSpeed(node: AST.SetSpeed): string {
        return "ahah la speed"
    }

    visitTurn(node: AST.Turn): string {
        return "ahah la turn"
    }

    visitTurnExp(node: AST.TurnExp): string {
        return "ahah turn exp edcpmlvk^foipnd jmvl"
    }

    visitProgram(node: AST.Program): string {
        let code = `#include <cstdint>\n#include <Arduino.h>\n\n`;
        node.funcs.forEach(f => code += this.visitFunctionDeclaration(f) + "\n\n");
        return `${code}\nvoid setup() \n{\n    Serial.begin(9600);\n    sbot_main();\n}\n\nvoid loop() \n{\n}`;
    }

    visitParam(node: AST.Param) {
        return `${getType(node.type)} ${node.name}`;
    }

}

function getType(type?: AST.ReturnFunctionType): string {
    switch (type) {
        case "int":
            return "int32_t";

        case "bool":
            return "bool";

        case "m":
        case "mm":
        case "cm":
        case "degree":
        case "radian":
            return "int32_t";

        case "void":
        case undefined:
            return "void";
    }
}

function multipler(type: AST.VarType): string {
    switch (type) {
        case "m":
            return "*1000";
        case "cm":
            return "*10";
        case "radian":
            return "*(3.14159265/180)";
        case "mm":
        case "bool":
        case "degree":
        case "int":
        case undefined:
            return "";
    }
}