import pydantic
import fastapi
import sympy
from functools import reduce
from typing import cast, Literal, Optional
from mathjson import Expression, MathJSON, to_mathjson

router = fastapi.APIRouter(prefix="/expr")


class OneExpression(pydantic.BaseModel):
    expr: Expression


class TwoExpressions(pydantic.BaseModel):
    expr1: Expression
    expr2: Expression


class ComparisonInput(pydantic.BaseModel):
    expr1: Expression
    expr2: Expression
    comparison: Literal["gt", "lt", "geq", "leq"]


def args(expr: sympy.Expr) -> list[sympy.Expr]:
    return cast(list[sympy.Expr], expr.args)


def flatten(expr: sympy.Expr, op=sympy.Mul) -> sympy.Expr:
    if expr.func != op:
        return expr
    terms: list[sympy.Expr] = []
    for term in args(expr):
        if term.func == op:
            terms += args(flatten(term, op))
        else:
            terms.append(term)
    return op(*terms, evaluate=False)


@router.post("/commonRoots")
def common_roots(input: TwoExpressions) -> list[str]:
    expr = sympy.solveset(input.expr1.expr).intersect(sympy.solveset(input.expr2.expr))
    return [sympy.latex(e) for e in expr]


@router.post("/compare")
def compare(input: ComparisonInput) -> Optional[bool]:
    diff = sympy.simplify(input.expr1.expr - input.expr2.expr)
    if input.comparison == "gt":
        return sympy.ask(sympy.Q.positive(diff))
    elif input.comparison == "lt":
        return sympy.ask(sympy.Q.negative(diff))
    elif input.comparison == "geq":
        return sympy.ask(sympy.Q.nonnegative(diff))
    elif input.comparison == "leq":
        return sympy.ask(sympy.Q.nonpositive(diff))
    else:
        raise ValueError("Invalid comparison")


class WithVariable(OneExpression):
    x: str = "x"


@router.post("/degree")
def degree(input: WithVariable) -> Optional[int]:
    expr, x = input.expr.expr, sympy.Symbol(input.x, real=True)
    if not expr.is_polynomial(x):
        raise ValueError(f"{expr} is not a polynomial in {x}")
    d = sympy.Poly(expr.doit(), x).degree()
    return None if d == -sympy.oo else int(d)


@router.post("/coefficients")
def coefficients(input: WithVariable) -> list[MathJSON]:
    """The coefficients of a polynomial in x, of degree 0 first."""
    expr, x = input.expr.expr, sympy.Symbol(input.x, real=True)
    if not expr.is_polynomial(x):
        raise ValueError(f"{expr} is not a polynomial in {x}")
    return [to_mathjson(c) for c in reversed(sympy.Poly(expr.doit(), x).all_coeffs())]


@router.post("/termsGcd")
def terms_gcd(input: OneExpression) -> MathJSON:
    """
    The greatest common divisor of the terms of the expanded expression, with a positive sign:
    what can be taken out of every term, symbols included, such as 2x for 6x^2 + 4x.
    """
    terms = sympy.Add.make_args(sympy.expand(input.expr.expr))
    divisor = reduce(sympy.gcd, terms)
    return to_mathjson(-divisor if divisor.could_extract_minus_sign() else divisor)


@router.post("/squareRoot")
def square_root(input: OneExpression) -> Optional[MathJSON]:
    """
    The polynomial whose square is the expression, with a positive leading coefficient,
    such as x - 3 for x^2 - 6x + 9, in every symbol it contains; None if there is none.
    """
    try:
        constant, factors = sympy.sqf_list(sympy.expand(input.expr.expr))
    except sympy.PolynomialError:
        return None
    if constant.is_negative or any(k % 2 for _, k in factors):
        return None
    root = sympy.sqrt(constant) * sympy.Mul(*[f ** (k // 2) for f, k in factors])
    return to_mathjson(-root if root.could_extract_minus_sign() else root)


class PolynomialInput(OneExpression):
    variables: list[str] = []


@router.post("/isPolynomial")
def is_polynomial(input: PolynomialInput) -> bool:
    """
    Whether the expression, as written, is a polynomial in the variables given, or in all its symbols:
    (x^2 - 1)/(x - 1) is not, though it simplifies to one.
    """
    variables = [sympy.Symbol(x, real=True) for x in input.variables]
    return bool(input.expr.expr.is_polynomial(*variables))


@router.post("/domain")
def domain(input: WithVariable) -> MathJSON:
    """The real numbers where the expression is defined, as a set."""
    x = sympy.Symbol(input.x, real=True)
    result = sympy.calculus.util.continuous_domain(input.expr.expr, x, sympy.S.Reals)
    return to_mathjson(result)


@router.post("/equal")
def equal(input: TwoExpressions) -> bool:
    if any(
        isinstance(e, sympy.core.relational.Relational)
        for e in (input.expr1.expr, input.expr2.expr)
    ):
        raise ValueError(
            "Cannot compare equations/inequalities with equal; use equivalent"
        )
    infinities = (sympy.oo, -sympy.oo, sympy.zoo)
    if input.expr1.expr in infinities or input.expr2.expr in infinities:
        return input.expr1.expr == input.expr2.expr
    expr = input.expr1.expr - input.expr2.expr
    if expr.is_complex:
        expr = sympy.expand_complex(expr)
    return sympy.simplify(expr) == 0


@router.post("/setEqual")
def set_equal(input: TwoExpressions) -> bool:
    set1 = input.expr1.expr
    set2 = input.expr2.expr
    return set1.is_subset(set2) and set2.is_subset(set1)


@router.post("/subset")
def subset(input: TwoExpressions) -> bool:
    set1 = input.expr1.expr
    set2 = input.expr2.expr
    return set1.is_subset(set2)


@router.post("/equivalent")
def equivalent(input: TwoExpressions) -> bool:
    eq1, eq2 = input.expr1.expr, input.expr2.expr
    if not isinstance(eq1, sympy.Eq):
        raise ValueError("expr1 must be an equation")
    if not isinstance(eq2, sympy.Eq):
        raise ValueError("expr2 must be an equation")
    eq1 = sympy.simplify(eq1.lhs - eq1.rhs)
    eq2 = sympy.simplify(eq2.lhs - eq2.rhs)
    if eq1 == True and eq2 == True:
        return True
    quotient = sympy.simplify(eq1 / eq2)
    return quotient.is_constant() and quotient != 0


@router.post("/inSet")
def in_set(input: TwoExpressions) -> Optional[bool]:
    expr, set_expr = input.expr1.expr, input.expr2.expr
    if not isinstance(set_expr, sympy.Set):
        raise ValueError(f"{set_expr} is not a set")
    result = set_expr.contains(expr)
    if result == True:
        return True
    if result == False:
        return False
    return None


@router.post("/isExpanded")
def is_expanded(input: OneExpression) -> bool:
    expr = input.expr.expr
    if expr.func != sympy.Add:
        expr = sympy.Add(0, expr, evaluate=False)
    expr = flatten(expr, sympy.Add)
    for term in args(expr):
        if sympy.expand(term).func == sympy.Add:
            return False
    return True


@router.post("/isFactored")
def is_factored(input: OneExpression) -> bool:
    expr = input.expr.expr
    if expr.func != sympy.Mul:
        expr = sympy.Mul(1, expr, evaluate=False)
    expr = flatten(expr)
    for term in args(expr):
        if sympy.factor(term).func == sympy.Mul:
            if not (args(sympy.factor(term))[0] ** (-1)).is_integer:
                return False
        if term.func != sympy.Pow and sympy.factor(term).func == sympy.Pow:
            return False
    return True


@router.post("/isPartialFractionDecomposition")
def is_partial_fraction_decomposition(input: OneExpression) -> bool:
    expr = input.expr.expr

    def check_term(term: sympy.Expr) -> bool:
        num, den = sympy.fraction(term)
        if sympy.degree(num) >= sympy.degree(den):
            return False
        return len(set(sympy.real_roots(den))) < 2

    if expr.func == sympy.Add:
        checks = [check_term(term) for term in args(expr)]
        return all(checks)
    return check_term(expr)


@router.post("/isTrue")
def is_true(input: OneExpression) -> bool:
    return sympy.simplify(input.expr.expr) == True


@router.post("/match")
def match(input: TwoExpressions) -> bool:
    expr, pattern = sympy.expand(input.expr1.expr), input.expr2.expr
    subs = {
        s: sympy.Wild(s.name, properties=[lambda e: e.is_polynomial()])
        for s in pattern.free_symbols
    }
    pattern = sympy.expand(pattern.subs(subs))
    return expr.match(pattern) is not None


@router.post("/latex")
def latex(input: OneExpression) -> str:
    return sympy.latex(input.expr.expr)


class Applied(pydantic.BaseModel):
    latex: str
    json_: Optional[MathJSON] = pydantic.Field(alias="json", serialization_alias="json")


@router.post("/apply")
def apply(input: OneExpression) -> Applied:
    """
    The expression with its pending operations carried out, in LaTeX,
    and in MathJSON unless the result has none, such as an integral sympy could not compute.
    """
    result = input.expr.expr
    try:
        json = to_mathjson(result)
    except ValueError:
        json = None
    return Applied(latex=sympy.latex(result), json=json)


class RootsInput(OneExpression):
    complex: Optional[bool] = False


@router.post("/roots")
def roots(input: RootsInput) -> list[str]:
    domain = sympy.S.Complexes if input.complex else sympy.S.Reals
    expr = sympy.solveset(input.expr.expr, domain=domain)
    if expr == sympy.S.EmptySet:
        return []
    if not isinstance(expr, sympy.FiniteSet):
        raise ValueError(f"Cannot list the roots of {input.expr.expr}: {expr}")
    return [sympy.latex(e) for e in expr]
