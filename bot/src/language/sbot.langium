grammar Sbot

// ==========================================
// TYPES ET ENUMERATIONS
// ==========================================

type Distance = 'm' | 'mm' | 'cm';

type RawType = 'int' | 'bool';

type TypeRota = 'degree' | 'radian';

type VoidType = 'void';

type VarType = Distance | RawType | TypeRota;

type ReturnFunctionType = VarType | VoidType;

type Side =
    'right'
    | 'left'
    | 'back'
    | 'forward'
    | 'forward_left'
    | 'forward_right'
    | 'back_left'
    | 'back_right';

type NumberOperator = '+' | '-' | '*' | '/';

type BooleanOperator = '&&' | '||' | 'xor';

type GeneralComparatorOperator = '==' | '!=';

type OrderComparatorOperator = '<' | '>' | '<=' | '>=';

type NumberComparatorOperator =
    GeneralComparatorOperator | OrderComparatorOperator;


// ==========================================
// STRUCTURE DU PROGRAMME
// ==========================================

interface Program {
    funcs: FunctionDeclaration[]
}

interface FunctionDeclaration {
    name: string
    return: ReturnFunctionType
    params: Param[]
    instr: Block
}

interface VariableDeclaration {
    name: string
    type: VarType
}

interface Param extends VariableDeclaration {}

interface Block {
    instr: Instr[]
}

// ==========================================
// INSTRUCTIONS
// ==========================================

interface Instr {}

interface Condition extends BooleanExpr {
    value: BooleanExpr
}

interface If extends Instr {
    cond: Condition
    if_: Block
    else_?: Block
}

interface Loop extends Instr {
    cond: Condition
    do_: Block
}

interface Declare extends Instr, VariableDeclaration {
    value?: Expr
}

interface Assign extends Instr {
    var: @VariableDeclaration
    value: Expr
}

interface Return extends Instr {
    value?: Expr
}

interface Break extends Instr {}

interface CallInstr extends Instr {
    func: @FunctionDeclaration
    param: Expr[]
}


// ==========================================
// COMMANDES DU ROBOT
// ==========================================

interface Turn extends Instr {
    side: Side
}

interface Move extends Instr {
    value: NumberExpr
    side: Side
}

interface TurnExp extends Instr {
    value: NumberExpr
}

interface SetSpeed extends Instr {
    value: NumberExpr
}

// ==========================================
// EXPRESSIONS
// ==========================================

interface Expr {}

interface NumberExpr extends Expr {}

interface BooleanExpr extends Expr {}

interface FrontDistance extends NumberExpr {}

interface Timestamp extends NumberExpr {}

interface CallExpr extends Expr {
    func: @FunctionDeclaration
    param: Expr[]
}

interface Int extends NumberExpr {
    v: number
}

interface Bool extends BooleanExpr {
    v: boolean
}

interface M extends NumberExpr {
    v: number
}

interface MM extends NumberExpr {
    v: number
}

interface CM extends NumberExpr {
    v: number
}

interface Degree extends NumberExpr {
    v: number
}

interface Radian extends NumberExpr {
    v: number
}

interface Var extends Expr {
    v: @VariableDeclaration
}

interface NumberVar extends Var, NumberExpr {}

interface BooleanVar extends Var, BooleanExpr {}

interface NumberCall extends CallExpr, NumberExpr {}

interface BooleanCall extends CallExpr, BooleanExpr {}

// ==========================================
// OPERATIONS
// ==========================================

interface Arithm extends NumberExpr {
    op: NumberOperator
    a: NumberExpr
    b: NumberExpr
}

interface Logics extends BooleanExpr {
    op: BooleanOperator
    a: BooleanExpr
    b: BooleanExpr
}

interface LogicalComparator extends BooleanExpr {
    op: GeneralComparatorOperator
    a: BooleanExpr
    b: BooleanExpr
}

interface NumberComparator extends BooleanExpr {
    op: NumberComparatorOperator
    a: NumberExpr
    b: NumberExpr
}

interface Not extends BooleanExpr {
    a: BooleanExpr
}

interface Minus extends NumberExpr {
    a: NumberExpr
}


// ==========================================
// GRAMMAIRE : PROGRAMME
// ==========================================

entry Program returns Program:
    funcs+=FunctionDeclaration+;

FunctionDeclaration returns FunctionDeclaration:
    'fn' name=ID
    '(' (params+=Param (',' params+=Param)*)? ')'
    ('->' return=(
        'int' | 'bool'
        | 'm' | 'mm' | 'cm'
        | 'degree' | 'radian'
        | 'void'
    ))?
    instr=Block;

Param returns Param:
    name=ID ':' type=(
        'int' | 'bool'
        | 'm' | 'mm' | 'cm'
        | 'degree' | 'radian'
    );

Block returns Block:
    '{' instr+=Instr* '}';

// ==========================================
// GRAMMAIRE : INSTRUCTIONS
// ==========================================

Instr returns Instr:
    If
    | Loop
    | Declare
    | Assign
    | Return
    | Break
    | CallInstr
    | Turn
    | TurnExp
    | Move
    | SetSpeed;

If returns If:
    'if' cond=Condition
    if_=Block
    ('else' else_=Block)?;

Loop returns Loop:
    'loop' cond=Condition
    do_=Block;

Declare returns Declare:
    'let' name=ID ':' type=(
        'int' | 'bool'
        | 'm' | 'mm' | 'cm'
        | 'degree' | 'radian'
    )
    ('=' value=Expr)? ';';

Assign returns Assign:
    var=[VariableDeclaration:ID]
    '=' value=Expr ';';

Return returns Return:
    'return' value=Expr? ';';

Break returns Break:
    {Break} 'break' ';';

CallInstr returns CallInstr:
    func=[FunctionDeclaration:ID]
    '(' (param+=Expr (',' param+=Expr)*)? ')'
    ';';

// ==========================================
// GRAMMAIRE : ROBOT
// ==========================================

Turn returns Turn:
    'turn' '('
    side=(
        'right' | 'left'
        | 'back' | 'forward'
        | 'forward_left' | 'forward_right'
        | 'back_left' | 'back_right'
    )
    ')' ';';

TurnExp returns TurnExp:
    'turn' '(' value=NumberExpr ')' ';';

Move returns Move:
    'move' '('
    side=(
        'right' | 'left'
        | 'back' | 'forward'
        | 'forward_left' | 'forward_right'
        | 'back_left' | 'back_right'
    )
    ',' value=NumberExpr
    ')' ';';

SetSpeed returns SetSpeed:
    'set_speed' '(' value=NumberExpr ')' ';';

// ==========================================
// GRAMMAIRE : EXPRESSIONS
// ==========================================

Expr returns Expr:
    NumberExpr | BooleanExpr;

NumberExpr returns NumberExpr:
    AddExpr;

AddExpr returns NumberExpr:
    MultExpr
    ({Arithm.a=current} op=('+' | '-') b=MultExpr)*;

MultExpr returns NumberExpr:
    NumberUnary
    ({Arithm.a=current} op=('*' | '/') b=NumberUnary)*;

NumberUnary returns NumberExpr:
    Minus | NumberPrimary;

Minus returns Minus:
    '-' a=NumberUnary;

NumberPrimary returns NumberExpr:
    '(' NumberExpr ')'
    | FrontDistance
    | Timestamp
    | NumberCall
    | NumberVar
    | M | MM | CM
    | Degree | Radian
    | Int;

Condition returns Condition:
    value=BooleanExpr;

BooleanExpr returns BooleanExpr:
    OrExpr;

OrExpr returns BooleanExpr:
    XorExpr
    ({Logics.a=current} op='||' b=XorExpr)*;

XorExpr returns BooleanExpr:
    AndExpr
    ({Logics.a=current} op='xor' b=AndExpr)*;

AndExpr returns BooleanExpr:
    EqualityExpr
    ({Logics.a=current} op='&&' b=EqualityExpr)*;

EqualityExpr returns BooleanExpr:
    BooleanUnary
    ({LogicalComparator.a=current}
        op=('==' | '!=')
        b=BooleanUnary
    )*;

BooleanUnary returns BooleanExpr:
    Not | BooleanPrimary;

Not returns Not:
    '!' a=BooleanUnary;

BooleanPrimary returns BooleanExpr:
    'bool' '(' BooleanExpr ')'
    | NumberComparison
    | BooleanCall
    | BooleanVar
    | Bool;

NumberComparison returns NumberComparator:
    '[' a=NumberExpr
    op=('==' | '!=' | '<' | '>' | '<=' | '>=')
    b=NumberExpr ']';

NumberVar returns NumberVar:
    v=[VariableDeclaration:ID];

BooleanVar returns BooleanVar:
    '?' v=[VariableDeclaration:ID];

NumberCall returns NumberCall:
    func=[FunctionDeclaration:ID]
    '(' (param+=Expr (',' param+=Expr)*)? ')';

BooleanCall returns BooleanCall:
    '?' func=[FunctionDeclaration:ID]
    '(' (param+=Expr (',' param+=Expr)*)? ')';



// Condition returns BooleanExpr:
//     Expr;

// Expr returns Expr:
//     OrExpr;

// OrExpr returns Expr:
//     XorExpr
//     ({Logics.a=current} op='||' b=XorExpr)*;

// XorExpr returns Expr:
//     AndExpr
//     ({Logics.a=current} op='xor' b=AndExpr)*;

// AndExpr returns Expr:
//     EqualityExpr
//     ({Logics.a=current} op='&&' b=EqualityExpr)*;

// EqualityExpr returns Expr:
//     CompareExpr
//     ({LogicalComparator.a=current}
//         op=('==' | '!=')
//         b=CompareExpr
//     )*;

// CompareExpr returns Expr:
//     AddExpr
//     ({NumberComparator.a=current}
//         op=('<' | '>' | '<=' | '>=')
//         b=AddExpr
//     )?;

// AddExpr returns Expr:
//     MultExpr
//     ({Arithm.a=current}
//         op=('+' | '-')
//         b=MultExpr
//     )*;

// MultExpr returns Expr:
//     UnaryExpr
//     ({Arithm.a=current}
//         op=('*' | '/')
//         b=UnaryExpr
//     )*;

// UnaryExpr returns Expr:
//     Not
//     | Minus
//     | PrimaryExpr;

// Not returns Not:
//     '!' a=UnaryExpr;

// Minus returns Minus:
//     '-' a=UnaryExpr;

// PrimaryExpr returns Expr:
//     '(' Expr ')'
//     | FrontDistance
//     | Timestamp
//     | CallExpr
//     | Var
//     | Bool
//     | M
//     | MM
//     | CM
//     | Degree
//     | Radian
//     | Int;

// ==========================================
// GRAMMAIRE : EXPRESSIONS ELEMENTAIRES
// ==========================================

Int returns Int:
    v=INT;

Bool returns Bool:
    v=BOOLEAN;

M returns M:
    v=INT 'm';

MM returns MM:
    v=INT 'mm';

CM returns CM:
    v=INT 'cm';

Degree returns Degree:
    v=INT 'degree';

Radian returns Radian:
    v=INT 'radian';

Var returns Var:
    v=[VariableDeclaration:ID];

CallExpr returns CallExpr:
    func=[FunctionDeclaration:ID]
    '(' (param+=Expr (',' param+=Expr)*)? ')';

FrontDistance returns FrontDistance:
    {FrontDistance} 'front_distance' '(' ')';

Timestamp returns Timestamp:
    {Timestamp} 'get_timestamp' '(' ')';

// ==========================================
// TERMINAUX
// ==========================================

hidden terminal WS: /\s+/;

terminal BOOLEAN returns boolean: /(?:true|false)\b/;

terminal ID: /[_a-zA-Z][_a-zA-Z0-9]*/;

terminal INT returns number: /[0-9]+/;

hidden terminal ML_COMMENT: /\/\*[\s\S]*?\*\//;

hidden terminal SL_COMMENT: /\/\/[^\n\r]*/;