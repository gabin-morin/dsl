grammar Sbot

// ==========================================
// STRUCTURE DU PROGRAMME
// ==========================================

entry Program:
    funcs+=Function_+;

Function_:
    'fn' ident=ID
    '(' (params+=Param (',' params+=Param)*)? ')'
    ('->' return=TypeR)?
    instr=Block;

Param:
    ident=ID ':' type=TypeR;

Block:
    '{' instr+=Instr* '}';


// ==========================================
// INSTRUCTIONS
// ==========================================

Instr:
    If
    | Loop
    | Declare
    | Assign
    | Return
    | Break
    | CallInstr;

If:
    'if' cond=Expr 
    if_=Block
    ('else' else_=Block)?;

Loop:
    'loop' cond=Expr
    do_=Block;

Declare:
    'let' var=ID ':' type_=TypeR
    ('=' value=Expr)? ';';

Assign:
    var=ID '=' value=Expr ';';

Return:
    'return' value=Expr? ';';

Break:
    {infer Break} 'break' ';';

CallInstr:
    func=ID
    '(' (param+=Expr (',' param+=Expr)*)? ')' ';';


// ==========================================
// TYPES ABSTRAITS DES EXPRESSIONS
// ==========================================

type Expr =
    CallExpr | BinOp | UnaOp | Int | Bool | Var;

interface BinOp {
    op: BiOp
    a: Expr
    b: Expr
}


// ==========================================
// EXPRESSIONS ET PRIORITE DES OPERATEURS
// ==========================================

Expr returns Expr:
    OrExpr;

OrExpr returns Expr:
    AndExpr
    ({BinOp.a=current} op='||' b=AndExpr)*;

AndExpr returns Expr:
    EqualityExpr
    ({BinOp.a=current} op='&&' b=EqualityExpr)*;

EqualityExpr returns Expr:
    CompareExpr
    ({BinOp.a=current} op=('==' | '!=')
        b=CompareExpr)*;

CompareExpr returns Expr:
    AddExpr
    ({BinOp.a=current} op=('<' | '>' | '<=' | '>=')
        b=AddExpr)*;

AddExpr returns Expr:
    MultExpr
    ({BinOp.a=current} op=('+' | '-')
        b=MultExpr)*;

MultExpr returns Expr:
    UnaryExpr
    ({BinOp.a=current} op=('*' | '/')
        b=UnaryExpr)*;

UnaryExpr returns Expr:
    UnaOp | PrimaryExpr;

UnaOp:
    op=UnOp a=UnaryExpr;

PrimaryExpr returns Expr:
    '(' Expr ')'
    | CallExpr
    | Int
    | Bool
    | Var;


// ==========================================
// EXPRESSIONS ELEMENTAIRES
// ==========================================

CallExpr:
    func=ID
    '(' (param+=Expr (',' param+=Expr)*)? ')';

Int:
    v=INT unit=TypeR?;

Bool:
    v=BOOLEAN;

Var:
    ident=ID;


// ==========================================
// TYPES ET OPERATEURS
// ==========================================

TypeR returns string:
    'int' | 'bool' | 'cm' | 'mm' | 'm' | 'void';

type BiOp =
    '+' | '-' | '*' | '/'
    | '==' | '!='
    | '<' | '>' | '<=' | '>='
    | '&&' | '||';

UnOp returns string:
    '-' | '!';


// ==========================================
// TERMINAUX
// ==========================================

hidden terminal WS: /\s+/;

terminal BOOLEAN returns boolean: /(?:true|false)\b/;

terminal ID: /[_a-zA-Z][_a-zA-Z0-9]*/;

terminal INT returns number: /[0-9]+/;

hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;

hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;