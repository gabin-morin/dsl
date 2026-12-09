

interface Program {
    funcs: Function[] 
}

interface Function {
    ident: String,
    params: Param[],
    return: TypeR,
    instr: Block
}

interface Param {
    ident: String,
    type: TypeR,
}

enum TypeR {
    int,
    bool,
    cm,
    mm,
    m,
    void
}

interface Block {
    instr: Instr[]
}

interface Instr {
    
}

interface If extends Instr {
    cond: Expr,
    if_: Block,
    else_: Option<Block>,
}

interface Loop extends Instr {
    cond: Expr,
    do_: Block,
}

interface Declare extends Instr {
    var: String,
    type_: TypeR,
    value: Option<Expr>
}

interface Assign extends Instr {
    var: String,
    value: Expr,
}

interface Return extends Instr {
    value: Option<Expr>
}

interface Break extends Instr {

}

interface CallInstr extends Instr {
    func: String,
    param: Param[]
}

interface Expr {

}

interface CallExpr extends Expr {
    func: String,
    param: Param[]
}

interface BinOp extends Expr {
    a: Expr,
    b: Expr,
    op: BiOp,
}

interface UnaOp extends Expr {
    op: UnOp,
    a: Expr
}

interface Int extends Expr {
    v: Int
    unit: Option<TypeR>
}

interface Bool extends Expr {
    v: boolean,
}

enum BiOp {
    add,
    sub,
    mul,
    div,
    eq,
    neq,
    lt,
    gt,
    lte,
    gte
}

enum UnOp {
    minus,
    not,
}