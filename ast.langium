grammar RoboML

// ========================================
// AST (Abstract Syntax Tree)
// ========================================

interface Program {
    funcs: Function_[]
}

type TypeR = 'int' | 'bool' | 'cm' | 'mm' | 'm' | 'void';

interface Function_ {
    ident: string
    params: Param[]
    return?: TypeR
    instr: Block
}

interface Param {
    ident: string
    type: TypeR
}

interface Block {
    instr: Instr[]
}

interface Instr {}

interface If extends Instr {
    cond: Expr
    if_: Block
    else_?: Block
}

interface Loop extends Instr {
    cond: Expr
    do_: Block
}

interface Declare extends Instr {
    var: string
    type_: TypeR
    value?: Expr
}

interface Assign extends Instr {
    var: string
    value: Expr
}

interface Return extends Instr {
    value?: Expr
}

interface Break extends Instr {}

interface CallInstr extends Instr {
    func: string
    param: Expr[]
}

interface Expr {}

interface CallExpr extends Expr {
    func: string
    param: Expr[]
}

interface BinOp extends Expr {
    a: Expr
    b: Expr
    op: BiOp
}

interface UnaOp extends Expr {
    op: UnOp
    a: Expr
}

interface Int extends Expr {
    v: number
    unit?: TypeR
}

interface Bool extends Expr {
    v: boolean
}

interface Var extends Expr {
    ident: string
}

type BiOp =
      '+' | '-' | '*' | '/'
    | '==' | '!='
    | '<' | '>' | '<=' | '>='
    | '&&' | '||';

type UnOp = '-' | '!';


// ========================================
// CST (Concrete Syntax Tree)
// ========================================

entry Program returns Program:
    funcs+=Func+;

Func returns Function_:
    'fn' ident=IDENT
    '(' (params+=Param (',' params+=Param)*)? ')'
    ('->' return=('int' | 'bool' | 'cm' | 'mm' | 'm'))?
    '{' instr=Block '}';

Param returns Param:
    ident=IDENT ':'
    type=('int' | 'bool' | 'cm' | 'mm' | 'm');

Block returns Block:
    {Block}
    instr+=Instr*;

Instr returns Instr:
      IfInstr
    | LoopInstr
    | Assign
    | Declare
    | ReturnInstr
    | BreakInstr
    | CallInstr;

IfInstr returns If:
    'if' cond=Expr
    '{' if_=Block '}'
    ('else' '{' else_=Block '}')?;

LoopInstr returns Loop:
    'loop' cond=Expr
    '{' do_=Block '}';

Assign returns Assign:
    var=IDENT '=' value=Expr ';';

Declare returns Declare:
    'let' var=IDENT ':'
    type_=('int' | 'bool' | 'cm' | 'mm' | 'm')
    ('=' value=Expr)? ';';

ReturnInstr returns Return:
    {Return}
    'return' value=Expr? ';';

BreakInstr returns Break:
    {Break}
    'break' ';';

CallInstr returns CallInstr:
    func=IDENT
    '(' (param+=Expr (',' param+=Expr)*)? ')'
    ';';

Expr returns Expr:
    Or;

Or returns Expr:
    And (
        {BinOp.a=current}
        op='||'
        b=And
    )*;

And returns Expr:
    Cmp (
        {BinOp.a=current}
        op='&&'
        b=Cmp
    )*;

Cmp returns Expr:
    Addsub (
        {BinOp.a=current}
        op=('<' | '>' | '==' | '<=' | '>=' | '!=')
        b=Addsub
    )*;

Addsub returns Expr:
    Muldiv (
        {BinOp.a=current}
        op=('+' | '-')
        b=Muldiv
    )*;

Muldiv returns Expr:
    Not (
        {BinOp.a=current}
        op=('*' | '/')
        b=Not
    )*;

Not returns Expr:
      {UnaOp} op='!' a=Minus
    | Minus;

Minus returns Expr:
      {UnaOp} op='-' a=Atom
    | Atom;

Call returns CallExpr:
    func=IDENT
    '(' (param+=Expr (',' param+=Expr)*)? ')';

Atom returns Expr:
      '(' Expr ')'
    | Call
    | IntLiteral
    | BoolLiteral
    | VarExpr;

IntLiteral returns Int:
    v=INT unit=('cm' | 'mm' | 'm')?;

BoolLiteral returns Bool:
    {Bool}
    (v?='true' | 'false');

VarExpr returns Var:
    ident=IDENT;


// ========================================
// Lexer
// ========================================

terminal IDENT: /[a-zA-Z_][a-zA-Z0-9_]*/;

terminal INT returns number: /[0-9]+/;

hidden terminal WS: /\s+/;

hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;

hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;