import * as AST from './sbot-visitor.js'
import { BaseScene, Scene } from '../web/simulator/scene.js'

export interface RobotInterface {
    move(side: AST.Side, distanceMm: number, speed: number): void;
    turn(angleDeg: number): void;
    setSpeed(speed: number): void;
    getFrontDistance(): number;
    getTimestamp(): number;
}

export class SimpleRobot implements RobotInterface {
    x = 0;
    y = 0;
    angle = 0;
    speed = 0;
    log: string[] = [];
    private readonly start = Date.now();

    move(side: AST.Side, distanceMm: number, speed: number): void {
        const offset = sideAngle(side);
        const rad = (this.angle + offset) * Math.PI / 180;
        this.x += Math.cos(rad) * distanceMm;
        this.y += Math.sin(rad) * distanceMm;
        this.log.push(`move ${side} ${distanceMm}mm (speed ${speed}) -> (${this.x.toFixed(1)}, ${this.y.toFixed(1)})`);
    }

    turn(angleDeg: number): void {
        this.angle = ((this.angle + angleDeg) % 360 + 360) % 360;
        this.log.push(`turn ${angleDeg}deg -> ${this.angle}deg`);
    }

    setSpeed(speed: number): void {
        this.speed = speed;
        this.log.push(`set_speed ${speed}`);
    }

    getFrontDistance(): number {
        return 1000;
    }

    getTimestamp(): number {
        return Date.now() - this.start;
    }
}

export class ExecutionLimit extends Error {}

export class SceneRobot implements RobotInterface {
    log: string[] = [];

    constructor(
        public readonly scene: Scene = new BaseScene(),
        public readonly maxActions = 10000
    ) {}

    move(side: AST.Side, distanceMm: number, speed: number): void {
        this.checkLimit();
        this.scene.robot.move(distanceMm, sideAngle(side));
        this.log.push(`move ${side} ${distanceMm}mm -> (${Math.round(this.scene.robot.pos.x)}, ${Math.round(this.scene.robot.pos.y)})`);
    }

    turn(angleDeg: number): void {
        this.checkLimit();
        this.scene.robot.turn(angleDeg);
        this.log.push(`turn ${angleDeg}deg`);
    }

    setSpeed(speed: number): void {
        if (speed > 0) {
            this.scene.robot.speed = speed;
        }
        this.log.push(`set_speed ${speed}`);
    }

    getFrontDistance(): number {
        return Math.round(this.scene.robot.distanceTo());
    }

    getTimestamp(): number {
        return Math.round(this.scene.time);
    }

    private checkLimit(): void {
        if (this.scene.timestamps.length > this.maxActions) {
            throw new ExecutionLimit(`Simulation stopped after ${this.maxActions} robot actions.`);
        }
    }
}

class BreakSignal {}

class ReturnSignal {
    constructor(public readonly value: any) {}
}

type Frame = Map<AST.VariableDeclaration, any>;

export class Interpreter implements AST.SbotVisitor {

    private frames: Frame[] = [];
    private speed = 0;
    private callDepth = 0;
    private readonly maxCallDepth = 10000;
    private ticks = 0;
    stopReason?: string;

    constructor(
        public readonly robot: RobotInterface = new SimpleRobot(),
        public readonly maxTicks = 1000000
    ) {}

    get tickCount(): number {
        return this.ticks;
    }

    run(program: AST.Program): any {
        this.stopReason = undefined;
        try {
            return this.visitProgram(program);
        } catch (e) {
            if (e instanceof ExecutionLimit) {
                this.stopReason = e.message;
                return undefined;
            }
            throw e;
        }
    }

    private tick(): void {
        if (++this.ticks > this.maxTicks) {
            throw new ExecutionLimit(`Execution stopped after ${this.maxTicks} ticks.`);
        }
    }

    private get frame(): Frame {
        return this.frames[this.frames.length - 1];
    }

    private lookup(decl: AST.VariableDeclaration | undefined): any {
        if (!decl) {
            throw new Error('Unresolved variable reference.');
        }
        if (!this.frame.has(decl)) {
            throw new Error(`Variable '${decl.name}' used before initialization.`);
        }
        return this.frame.get(decl);
    }

    private convert(node: AST.Expr, type: AST.VarType): any {
        const value = node.accept(this);
        if (isDistance(type) && !isDistanceExpr(node)) {
            return value * multiplier(type);
        }
        if (isAngle(type) && !isAngleExpr(node)) {
            return value * multiplier(type);
        }
        return value;
    }

    private callFunction(func: AST.FunctionDeclaration | undefined, args: AST.Expr[]): any {
        if (!func) {
            throw new Error('Unresolved function reference.');
        }
        if (args.length !== func.params.length) {
            throw new Error(`Function '${func.name}' expects ${func.params.length} arguments, got ${args.length}.`);
        }
        this.tick();
        if (++this.callDepth > this.maxCallDepth) {
            throw new Error('Maximum call depth exceeded.');
        }
        const values = args.map((a, i) => this.convert(a, func.params[i].type));
        const frame: Frame = new Map();
        func.params.forEach((p, i) => frame.set(p, values[i]));
        this.frames.push(frame);
        try {
            func.instr.accept(this);
            return undefined;
        } catch (e) {
            if (e instanceof ReturnSignal) {
                return e.value;
            }
            if (e instanceof BreakSignal) {
                throw new Error(`'break' outside of a loop in function '${func.name}'.`);
            }
            throw e;
        } finally {
            this.frames.pop();
            this.callDepth--;
        }
    }

    visitProgram(node: AST.Program) {
        const main = node.funcs.find(f => f.name === 'main');
        if (!main) {
            throw new Error("No 'main' function found.");
        }
        this.frames = [];
        this.callDepth = 0;
        this.ticks = 0;
        return this.callFunction(main, []);
    }

    visitFunctionDeclaration(node: AST.FunctionDeclaration) {
        return this.callFunction(node, []);
    }

    visitVariableDeclaration(node: AST.VariableDeclaration) {
        return node.accept(this);
    }

    visitParam(node: AST.Param) {
        return this.lookup(node);
    }

    visitBlock(node: AST.Block) {
        for (const instr of node.instr) {
            instr.accept(this);
        }
    }

    visitInstr(node: AST.Instr) {
        return node.accept(this);
    }

    visitDeclare(node: AST.Declare) {
        const value = node.value ? this.convert(node.value, node.type) : defaultValue(node.type);
        this.frame.set(node, value);
    }

    visitAssign(node: AST.Assign) {
        const decl = node.var.ref;
        if (!decl) {
            throw new Error('Unresolved variable reference.');
        }
        this.frame.set(decl, this.convert(node.value, decl.type));
    }

    visitIf(node: AST.If) {
        if (node.cond.accept(this)) {
            node.if_.accept(this);
        } else if (node.else_) {
            node.else_.accept(this);
        }
    }

    visitLoop(node: AST.Loop) {
        while (node.cond.accept(this)) {
            this.tick();
            try {
                node.do_.accept(this);
            } catch (e) {
                if (e instanceof BreakSignal) {
                    break;
                }
                throw e;
            }
        }
    }

    visitBreak(node: AST.Break) {
        throw new BreakSignal();
    }

    visitReturn(node: AST.Return) {
        throw new ReturnSignal(node.value ? node.value.accept(this) : undefined);
    }

    visitCallInstr(node: AST.CallInstr) {
        this.callFunction(node.func.ref, node.param);
    }

    visitMove(node: AST.Move) {
        this.robot.move(node.side, node.value.accept(this), this.speed);
    }

    visitTurn(node: AST.Turn) {
        this.robot.turn(sideAngle(node.side));
    }

    visitTurnExp(node: AST.TurnExp) {
        this.robot.turn(node.value.accept(this));
    }

    visitSetSpeed(node: AST.SetSpeed) {
        this.speed = node.value.accept(this);
        this.robot.setSpeed(this.speed);
    }

    visitCondition(node: AST.Condition) {
        return Boolean(node.value.accept(this));
    }

    visitExpr(node: AST.Expr) {
        return node.accept(this);
    }

    visitBooleanExpr(node: AST.BooleanExpr) {
        return node.accept(this);
    }

    visitNumberExpr(node: AST.NumberExpr) {
        return node.accept(this);
    }

    visitBool(node: AST.Bool) {
        return node.v;
    }

    visitLogics(node: AST.Logics) {
        switch (node.op) {
            case '&&':
                return Boolean(node.a.accept(this)) && Boolean(node.b.accept(this));
            case '||':
                return Boolean(node.a.accept(this)) || Boolean(node.b.accept(this));
            case 'xor':
                return Boolean(node.a.accept(this)) !== Boolean(node.b.accept(this));
        }
    }

    visitLogicalComparator(node: AST.LogicalComparator) {
        const a = node.a.accept(this);
        const b = node.b.accept(this);
        switch (node.op) {
            case '==':
                return a === b;
            case '!=':
                return a !== b;
        }
    }

    visitNumberComparator(node: AST.NumberComparator) {
        const a = node.a.accept(this);
        const b = node.b.accept(this);
        switch (node.op) {
            case '==':
                return a === b;
            case '!=':
                return a !== b;
            case '<':
                return a < b;
            case '>':
                return a > b;
            case '<=':
                return a <= b;
            case '>=':
                return a >= b;
        }
    }

    visitNot(node: AST.Not) {
        return !node.a.accept(this);
    }

    visitArithm(node: AST.Arithm) {
        const a = node.a.accept(this);
        const b = node.b.accept(this);
        switch (node.op) {
            case '+':
                return a + b;
            case '-':
                return a - b;
            case '*':
                return a * b;
            case '/':
                if (b === 0) {
                    throw new Error('Division by zero.');
                }
                return Math.trunc(a / b);
        }
    }

    visitMinus(node: AST.Minus) {
        return -node.a.accept(this);
    }

    visitCallExpr(node: AST.CallExpr) {
        return this.callFunction(node.func.ref, node.param);
    }

    visitVar(node: AST.Var) {
        const decl = node.v.ref;
        return this.lookup(decl);
    }

    visitInt(node: AST.Int) {
        return node.v;
    }

    visitM(node: AST.M) {
        return node.v * 1000;
    }

    visitCM(node: AST.CM) {
        return node.v * 10;
    }

    visitMM(node: AST.MM) {
        return node.v;
    }

    visitDegree(node: AST.Degree) {
        return node.v;
    }

    visitRadian(node: AST.Radian) {
        return node.v * 180 / Math.PI;
    }

    visitFrontDistance(node: AST.FrontDistance) {
        return this.robot.getFrontDistance();
    }

    visitTimestamp(node: AST.Timestamp) {
        return this.robot.getTimestamp();
    }
}

function defaultValue(type: AST.VarType): any {
    return type === 'bool' ? false : 0;
}

function isDistance(type?: AST.ReturnFunctionType): boolean {
    return type === 'm' || type === 'cm' || type === 'mm';
}

function isAngle(type?: AST.ReturnFunctionType): boolean {
    return type === 'deg' || type === 'rad';
}

function isDistanceExpr(node: AST.Expr): boolean {
    switch (node.$type) {
        case 'M':
        case 'CM':
        case 'MM':
        case 'FrontDistance':
            return true;
        case 'Var':
            return isDistance((node as AST.Var).v.ref?.type);
        case 'CallExpr':
            return isDistance((node as AST.CallExpr).func.ref?.return);
        case 'Minus':
            return isDistanceExpr((node as AST.Minus).a);
        case 'Arithm': {
            const arithm = node as AST.Arithm;
            const a = isDistanceExpr(arithm.a);
            const b = isDistanceExpr(arithm.b);
            return arithm.op === '/' && a && b ? false : a || b;
        }
        default:
            return false;
    }
}

function isAngleExpr(node: AST.Expr): boolean {
    switch (node.$type) {
        case 'Degree':
        case 'Radian':
            return true;
        case 'Var':
            return isAngle((node as AST.Var).v.ref?.type);
        case 'CallExpr':
            return isAngle((node as AST.CallExpr).func.ref?.return);
        case 'Minus':
            return isAngleExpr((node as AST.Minus).a);
        case 'Arithm': {
            const arithm = node as AST.Arithm;
            const a = isAngleExpr(arithm.a);
            const b = isAngleExpr(arithm.b);
            return arithm.op === '/' && a && b ? false : a || b;
        }
        default:
            return false;
    }
}

function multiplier(type: AST.VarType): number {
    switch (type) {
        case 'm':
            return 1000;
        case 'cm':
            return 10;
        case 'rad':
            return 180 / Math.PI;
        case 'bool':
        case 'mm':
        case 'deg':
        case 'int':
            return 1;
    }
}

function sideAngle(side: AST.Side): number {
    switch (side) {
        case 'forward':
            return 0;
        case 'right':
            return 90;
        case 'back':
            return 180;
        case 'left':
            return -90;
        case 'forward_right':
            return 45;
        case 'forward_left':
            return -45;
        case 'back_right':
            return 135;
        case 'back_left':
            return -135;
    }
}
