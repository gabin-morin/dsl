import * as AST from './sbot-visitor.js'

export class Interpreter implements AST.SbotVisitor {
    visitCondition(node: AST.Condition) {
        throw new Error('Method not implemented.');
    }
    
    visitBlock(node: AST.Block) {
        throw new Error('Method not implemented.');
    }
    visitExpr(node: AST.Expr) {
        throw new Error('Method not implemented.');
    }
    visitBooleanExpr(node: AST.BooleanExpr) {
        throw new Error('Method not implemented.');
    }
    visitBool(node: AST.Bool) {
        throw new Error('Method not implemented.');
    }
    visitLogicalComparator(node: AST.LogicalComparator) {
        throw new Error('Method not implemented.');
    }
    visitLogics(node: AST.Logics) {
        throw new Error('Method not implemented.');
    }
    visitNot(node: AST.Not) {
        throw new Error('Method not implemented.');
    }
    visitNumberComparator(node: AST.NumberComparator) {
        throw new Error('Method not implemented.');
    }
    visitCallExpr(node: AST.CallExpr) {
        throw new Error('Method not implemented.');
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
    visitFunctionDeclaration(node: AST.FunctionDeclaration) {
        throw new Error('Method not implemented.');
    }
    visitInstr(node: AST.Instr) {
        throw new Error('Method not implemented.');
    }
    visitAssign(node: AST.Assign) {
        throw new Error('Method not implemented.');
    }
    visitBreak(node: AST.Break) {
        throw new Error('Method not implemented.');
    }
    visitCallInstr(node: AST.CallInstr) {
        throw new Error('Method not implemented.');
    }
    visitDeclare(node: AST.Declare) {
        throw new Error('Method not implemented.');
    }
    visitIf(node: AST.If) {
        throw new Error('Method not implemented.');
    }
    visitLoop(node: AST.Loop) {
        throw new Error('Method not implemented.');
    }
    visitMove(node: AST.Move) {
        throw new Error('Method not implemented.');
    }
    visitReturn(node: AST.Return) {
        throw new Error('Method not implemented.');
    }
    visitSetSpeed(node: AST.SetSpeed) {
        throw new Error('Method not implemented.');
    }
    visitTurn(node: AST.Turn) {
        throw new Error('Method not implemented.');
    }
    visitTurnExp(node: AST.TurnExp) {
        throw new Error('Method not implemented.');
    }
    visitProgram(node: AST.Program) {
        throw new Error('Method not implemented.');
    }
    visitVariableDeclaration(node: AST.VariableDeclaration) {
        throw new Error('Method not implemented.');
    }
    visitParam(node: AST.Param) {
        throw new Error('Method not implemented.');
    }

}