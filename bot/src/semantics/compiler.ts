import { AstUtils } from 'langium';
import * as AST from './sbot-visitor.js'
import { ROBOT_RUNTIME } from './robot-runtime.js';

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

    visitLogics(node: AST.Logics): string {
        const op = node.op === "xor" ? "!=" : node.op;
        return `(${node.a.accept(this)} ${op} ${node.b.accept(this)})`;
    }

    visitNumberComparator(node: AST.NumberComparator): string {
        return `(${node.a.accept(this)} ${node.op} ${node.b.accept(this)})`;
    }

    visitLogicalComparator(node: AST.LogicalComparator): string {
        return `(${node.a.accept(this)} ${node.op} ${node.b.accept(this)})`;
    }

    visitNot(node: AST.Not): string {
        return `!(${node.a.accept(this)})`;
    }

    visitMinus(node: AST.Minus): string {
        return `-(${node.a.accept(this)})`;
    }

    visitCallExpr(node: AST.CallExpr): string {
        const func = node.func.ref!;

        const name = func.name === "main"
            ? "sbot_main"
            : func.name;

        const params = node.param.map((p, i) =>
            this.compileValue(p, func.params[i].type)
        ).join(", ");

        return `${name}(${params})`;
    }

    visitNumberExpr(node: AST.NumberExpr) {
        return node.accept(this);
    }

    visitArithm(node: AST.Arithm): string {
        return `(${node.a.accept(this)} ${node.op} ${node.b.accept(this)})`;
    }

    visitCM(node: AST.CM): string {
        return (node.v * 10) + "";
    }

    visitFrontDistance(node: AST.FrontDistance) {
        return "front_distance()";

    }

    visitInt(node: AST.Int) {
        return node.v + "";
    }

    visitM(node: AST.M) {
        return (node.v * 1000) + "";
    }

    visitMM(node: AST.MM) {
        return node.v + "";
    }

    visitDegree(node: AST.Degree): string {
        return node.v.toString();
    }

    visitRadian(node: AST.Radian): string {
        return (node.v * 180 / Math.PI).toString();
    }

    visitTimestamp(node: AST.Timestamp): string {
        return "millis()";
    }

    visitVar(node: AST.Var) {
        return `${node.v.ref!.name}`;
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
        const variable = node.var.ref!;

        const value = this.compileValue(
            node.value,
            variable.type
        );

        return `${variable.name} = ${value};`;
    }

    visitBreak(node: AST.Break): string {
        return "break;";
    }

    visitCallInstr(node: AST.CallInstr): string {
        const func = node.func.ref!;

        const name = func.name === "main"
            ? "sbot_main"
            : func.name;

        const params = node.param.map((p, i) =>
            this.compileValue(p, func.params[i].type)
        ).join(", ");

        return `${name}(${params});`;
    }

    visitDeclare(node: AST.Declare): string {
        const type = getType(node.type);

        if (!node.value) {
            return `${type} ${node.name};`;
        }

        const value = this.compileValue(node.value, node.type);

        return `${type} ${node.name} = ${value};`;
    }

    visitIf(node: AST.If): string {
        return `if (${node.cond.accept(this)}) {\n${node.if_.accept(this)}
            }${node.else_ ? ` else {\n${node.else_.accept(this)}\n}` : ""}`;
    }

    visitLoop(node: AST.Loop): string {
        return `while (${node.cond.accept(this)}) {\n${node.do_.accept(this)}\n}`;
    }

    visitMove(node: AST.Move): string {
        const directions: Record<AST.Side, string> = {
            forward: "SBOT_FORWARD",
            back: "SBOT_BACK",
            left: "SBOT_LEFT",
            right: "SBOT_RIGHT",
            forward_left: "SBOT_FORWARD_LEFT",
            forward_right: "SBOT_FORWARD_RIGHT",
            back_left: "SBOT_BACK_LEFT",
            back_right: "SBOT_BACK_RIGHT"
        };

        const direction = directions[node.side];
        const distance = this.compileValue(node.value, "mm");

        return `sbot_move(${direction}, ${distance});`;
    }

    visitReturn(node: AST.Return): string {
        if (!node.value) {
            return "return;";
        }

        const func = AstUtils.getContainerOfType(
            node,
            AST.isFunctionDeclaration
        );

        const type = func?.return;

        if (!type || type === "void") {
            throw new Error("Invalid return type");
        }

        const value = this.compileValue(node.value, type);

        return `return ${value};`;
    }

    visitSetSpeed(node: AST.SetSpeed): string {
        const value = node.value.accept(this);

        if (this.isDistanceExpr(node.value)) {
            return `sbot_set_speed(${value});`;
        }

        return `sbot_set_speed((int64_t)(${value}) * 1000LL);`;
    }

    visitTurn(node: AST.Turn): string {
        const angles: Record<AST.Side, number> = {
            forward: 0,
            back: 180,
            left: 90,
            right: -90,
            forward_left: 45,
            forward_right: -45,
            back_left: 135,
            back_right: -135
        };

        return `sbot_turn(${angles[node.side]});`;
    }

    visitTurnExp(node: AST.TurnExp): string {
        const angle = this.compileValue(
            node.value,
            "deg"
        );

        return `sbot_turn(${angle});`;
    }

    visitProgram(node: AST.Program): string {
        let code = ROBOT_RUNTIME + "\n\n";

        // Prototypes des fonctions Sbot
        code += node.funcs.map(f => {
            const name = f.name === "main"
                ? "sbot_main"
                : f.name;

            const params = f.params
                .map(p => p.accept(this))
                .join(", ");

            return `${getType(f.return)} ${name}(${params});`;
        }).join("\n");

        code += "\n\n";

        // Implementation des fonctions
        node.funcs.forEach(f => {
            code += f.accept(this) + "\n\n";
        });

        return `${code}${setup_f}`
    }


    visitParam(node: AST.Param) {
        return `${getType(node.type)} ${node.name}`;
    }

    private isAngle(type?: AST.ReturnFunctionType): boolean {
        return type === "deg" || type === "rad";
    }

    private toDegree(value: string, type: AST.VarType): string {
        switch (type) {
            case "rad":
                return `(${value} * 180.0 / PI)`;

            default:
                return value;
        }
    }

    private isAngleExpr(node: AST.Expr): boolean {
        switch (node.$type) {
            case "Degree":
            case "Radian":
                return true;

            case "Var":
                return this.isAngle(
                    (node as AST.Var).v.ref?.type
                );

            case "CallExpr":
                return this.isAngle(
                    (node as AST.CallExpr).func.ref?.return
                );

            case "Minus":
                return this.isAngleExpr(
                    (node as AST.Minus).a
                );

            case "Arithm": {
                const arithm = node as AST.Arithm;

                const a = this.isAngleExpr(arithm.a);
                const b = this.isAngleExpr(arithm.b);

                // Angle / Angle = valeur sans unité
                if (arithm.op === "/" && a && b) {
                    return false;
                }

                return a || b;
            }

            default:
                return false;
        }
    }

    private isDistance(type?: AST.ReturnFunctionType): boolean {
        switch (type) {
            case "m":
            case "cm":
            case "mm":
                return true;

            default:
                return false;
        }
    }

    private toMM(value: string, type: AST.VarType): string {
        switch (type) {
            case "m":
                return `(${value} * 1000L)`;

            case "cm":
                return `(${value} * 10L)`;

            default:
                return value;
        }
    }

    private isDistanceExpr(node: AST.Expr): boolean {
        switch (node.$type) {
            case "Var":
                return this.isDistance(
                    (node as AST.Var).v.ref?.type
                );

            case "CallExpr":
                return this.isDistance(
                    (node as AST.CallExpr).func.ref?.return
                );

            case "M":
            case "CM":
            case "MM":
            case "FrontDistance":
                return true;

            case "Minus":
                return this.isDistanceExpr(
                    (node as AST.Minus).a
                );

            case "Arithm": {
                const arithm = node as AST.Arithm;

                const a = this.isDistanceExpr(arithm.a);
                const b = this.isDistanceExpr(arithm.b);

                // Distance / Distance = valeur sans unité
                if (arithm.op === "/" && a && b) {
                    return false;
                }

                return a || b;
            }

            default:
                return false;
        }
    }

    private compileValue(
        node: AST.Expr,
        expectedType: AST.VarType
    ): string {
        const value = node.accept(this);

        if (
            this.isDistance(expectedType) &&
            !this.isDistanceExpr(node)
        ) {
            return this.toMM(value, expectedType);
        }

        if (
            this.isAngle(expectedType) &&
            !this.isAngleExpr(node)
        ) {
            return this.toDegree(value, expectedType);
        }

        return value;
    }

}


function getType(type?: AST.ReturnFunctionType): string {
    switch (type) {
        case "int":
        case "m":
        case "mm":
        case "cm":
            return "int32_t";

        case "deg":
        case "rad":
            return "float";

        case "bool":
            return "bool";

        case "void":
        case undefined:
            return "void";
    }
}


const setup_f = `
void setup() {
  TCCR1B = TCCR1B & 0xf8 | 0x01;
  TCCR2B = TCCR2B & 0xf8 | 0x01;
  Omni.PIDEnable(0.31, 0.01, 0, 10);
  pinMode(RB_TRIG_PIN, OUTPUT);
  pinMode(RB_ECHO_PIN, INPUT);
}

bool rb_programDone = false;

void loop() {
  if (!rb_programDone) {
    rb_start = millis();
    sbot_main();
    rb_programDone = true;
  }
  Omni.setCarStop();
  Omni.delayMS(100);
}
`;