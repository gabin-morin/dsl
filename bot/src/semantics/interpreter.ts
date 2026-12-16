// import { AstUtils } from 'langium';
// import * as AST from './sbot-visitor.js'
// import { ROBOT_RUNTIME } from './robot-runtime.js';

// type value = boolean | number;

// export class Interpreter implements AST.SbotVisitor {

//     visitBlock(node: AST.Block) {
//         node.instr.forEach(e => e.accept(this));
//     }
//     visitExpr(node: AST.Expr): value {
//         return node.accept(this);
//     }
//     visitBooleanExpr(node: AST.BooleanExpr): boolean {
//         return node.accept(this);
//     }
//     visitBool(node: AST.Bool): boolean {
//         return node.v;
//     }
//     visitCondition(node: AST.Condition) {
//         return node.value.accept(this);
//     }
//     visitLogicalComparator(node: AST.LogicalComparator): boolean {
//         switch (node.op) {
//             case "!=":
//                 return node.a.accept(this) !== node.b.accept(this);
//             case "==":
//                 return node.a.accept(this) === node.b.accept(this);
//             default:
//                 throw new Error("unknow operator")
//         }
//     }
//     visitLogics(node: AST.Logics) {
//         switch (node.op) {
//             case "&&":
//                 return node.a.accept(this) && node.b.accept(this);
//             case "xor":
//                 return node.a.accept(this) !== node.b.accept(this);
//             case "||":
//                 return node.a.accept(this) || node.b.accept(this);
//             default:
//                 throw new Error("unknow operator")
//         }

//     }
//     visitNot(node: AST.Not): boolean {
//         return !node.a.accept(this);
//     }
//     visitNumberComparator(node: AST.NumberComparator) {
//         switch (node.op) {
//             case "!=":
//                 return node.a.accept(this) != node.b.accept(this);
//             case "==":
//                 return node.a.accept(this) == node.b.accept(this);
//             case "<=":
//                 return node.a.accept(this) <= node.b.accept(this);
//             case ">=":
//                 return node.a.accept(this) >= node.b.accept(this);
//             case "<":
//                 return node.a.accept(this) < node.b.accept(this);
//             case ">":
//                 return node.a.accept(this) > node.b.accept(this);
//             default:
//                 throw new Error("unknow operator")
//         }
//     }
//     visitCallExpr(node: AST.CallExpr): value {

//     }
//     visitNumberExpr(node: AST.NumberExpr): number {
//         return node.accept(this);
//     }
//     visitArithm(node: AST.Arithm): number {
//         switch (node.op) {
//             case "+":
//                 return node.a.accept(this) + node.b.accept(this);
//             case "-":
//                 return node.a.accept(this) - node.b.accept(this);
//             case "/":
//                 return node.a.accept(this) / node.b.accept(this);
//             case "*":
//                 return node.a.accept(this) * node.b.accept(this);
//             default:
//                 throw new Error("unknow operator")
//         }
//     }

//     visitFrontDistance(node: AST.FrontDistance) {
//         throw new Error('Method not implemented.');
//     }

//     visitMinus(node: AST.Minus) {
//         return node.a.accept(this);
//     }
    
//     visitTimestamp(node: AST.Timestamp) {
//         throw new Error('Method not implemented.');
//     }
//     visitVar(node: AST.Var) {
//         throw new Error('Method not implemented.');
//     }
//     visitFunctionDeclaration(node: AST.FunctionDeclaration) {
//         throw new Error('Method not implemented.');
//     }
//     visitInstr(node: AST.Instr) {
//         throw new Error('Method not implemented.');
//     }
//     visitAssign(node: AST.Assign) {
//         throw new Error('Method not implemented.');
//     }
//     visitBreak(node: AST.Break) {
//         throw new Error('Method not implemented.');
//     }
//     visitCallInstr(node: AST.CallInstr) {
//         throw new Error('Method not implemented.');
//     }
//     visitDeclare(node: AST.Declare) {
//         throw new Error('Method not implemented.');
//     }
//     visitIf(node: AST.If) {
//         throw new Error('Method not implemented.');
//     }
//     visitLoop(node: AST.Loop) {
//         throw new Error('Method not implemented.');
//     }
//     visitMove(node: AST.Move) {
//         throw new Error('Method not implemented.');
//     }
//     visitReturn(node: AST.Return) {
//         throw new Error('Method not implemented.');
//     }
//     visitSetSpeed(node: AST.SetSpeed) {
//         throw new Error('Method not implemented.');
//     }
//     visitTurn(node: AST.Turn) {
//         throw new Error('Method not implemented.');
//     }
//     visitTurnExp(node: AST.TurnExp) {
//         throw new Error('Method not implemented.');
//     }
//     visitProgram(node: AST.Program) {
//         throw new Error('Method not implemented.');
//     }
//     visitVariableDeclaration(node: AST.VariableDeclaration) {
//         throw new Error('Method not implemented.');
//     }
//     visitParam(node: AST.Param) {
//         throw new Error('Method not implemented.');
//     }

//     visitInt(node: AST.Int): number {
//         return node.v;
//     }

//     visitMM(node: AST.MM): number {
//         return node.v;
//     }

//     visitCM(node: AST.CM): number {
//         return node.v * 10;
//     }

//     visitM(node: AST.M): number {
//         return node.v * 1000;
//     }

//     visitDegree(node: AST.Degree): number {
//         return node.v;
//     }

//     visitRadian(node: AST.Radian): number {
//         return node.v * 180 / Math.PI;
//     }

// }
