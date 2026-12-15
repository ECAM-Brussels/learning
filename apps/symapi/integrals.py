from typing import Literal

import fastapi
import pydantic
import sympy
from sympy.integrals import manualintegrate as mi

from mathjson import Expression, MathJSON, to_mathjson

router = fastapi.APIRouter(prefix="/expr")

Technique = Literal[
    "table",
    "substitution",
    "parts",
    "cyclic-parts",
    "partial-fractions",
    "trigonometric-identities",
    "trigonometric-substitution",
]

# From the technique a student would try last to the first, to rank the terms of a sum.
# The order in which a student tries the techniques, to choose among sympy's alternatives.
TAUGHT: list[Technique] = [
    "table",
    "substitution",
    "parts",
    "cyclic-parts",
    "trigonometric-identities",
    "partial-fractions",
    "trigonometric-substitution",
]

RANK: list[Technique] = [
    "table",
    "substitution",
    "partial-fractions",
    "trigonometric-identities",
    "parts",
    "cyclic-parts",
    "trigonometric-substitution",
]

TABLE_RULES = (
    mi.ConstantRule,
    mi.PowerRule,
    mi.ExpRule,
    mi.ReciprocalRule,
    mi.SinRule,
    mi.CosRule,
    mi.Sec2Rule,
    mi.Csc2Rule,
    mi.ArctanRule,
    mi.ArcsinRule,
    mi.ArcsinhRule,
)


class Found(pydantic.BaseModel):
    """
    The technique an integral calls for, at `at`, the term of a sum that needs it, and what it needs:
    `u` for a substitution, `u` and `dv` for integration by parts (its first step when cyclic),
    `rewritten`, the function rewritten (partial fractions, a trigonometric formula),
    `x`, what x becomes in a trigonometric substitution, a function of `theta`.
    """

    technique: Technique
    at: MathJSON
    u: MathJSON | None = None
    dv: MathJSON | None = None
    rewritten: MathJSON | None = None
    x: MathJSON | None = None


class Step(pydantic.BaseModel):
    technique: Technique
    at: sympy.Expr
    u: sympy.Expr | None = None
    dv: sympy.Expr | None = None
    rewritten: sympy.Expr | None = None
    x: sympy.Expr | None = None
    # A substitution that leads straight to the table, which comes before integration by parts.
    direct: bool = True

    model_config = pydantic.ConfigDict(arbitrary_types_allowed=True)


def unwrap(rule: mi.Rule) -> mi.Rule:
    """The rule under constant factors."""
    while isinstance(rule, mi.ConstantTimesRule):
        rule = rule.substep
    return rule


def is_linear(u: sympy.Expr, x: sympy.Symbol) -> bool:
    return u.is_polynomial(x) and sympy.degree(u, x) == 1


def theta_substitution(a: sympy.Expr, c: sympy.Expr) -> sympy.Expr | None:
    """What x becomes to integrate a function of `sqrt(a + c x^2)`."""
    theta = sympy.Symbol("theta", real=True)
    if a > 0 and c < 0:
        return sympy.sqrt(a / -c) * sympy.sin(theta)
    if a > 0 and c > 0:
        return sympy.sqrt(a / c) * sympy.tan(theta)
    if a < 0 and c > 0:
        return sympy.sqrt(-a / c) * sympy.sec(theta)
    return None


def classify(rule: mi.Rule, at: sympy.Expr, x: sympy.Symbol) -> Step | None:
    """The technique a step of sympy's `integral_steps` stands for, as taught, or None."""
    rule = unwrap(rule)
    integrand = rule.integrand
    if isinstance(rule, TABLE_RULES):
        return Step(technique="table", at=at)
    if isinstance(rule, mi.AddRule):
        steps = [classify(s, s.integrand, x) for s in rule.substeps]
        if any(s is None for s in steps):
            return None
        return max(steps, key=lambda s: RANK.index(s.technique))  # type: ignore[union-attr]
    if isinstance(rule, mi.URule):
        inner = unwrap(rule.substep)
        if is_linear(rule.u_func, x) and isinstance(inner, TABLE_RULES):
            return Step(technique="table", at=at)
        then = classify(rule.substep, rule.substep.integrand, rule.u_var)
        return Step(
            technique="substitution",
            at=at,
            u=rule.u_func,
            direct=then is not None and then.technique == "table",
        )
    if isinstance(rule, mi.CyclicPartsRule):
        first = rule.parts_rules[0]
        return Step(technique="cyclic-parts", at=at, u=first.u, dv=first.dv)
    if isinstance(rule, mi.PartsRule):
        return Step(technique="parts", at=at, u=rule.u, dv=rule.dv)
    if isinstance(rule, mi.RewriteRule):
        rewritten = rule.rewritten
        if (
            integrand.is_rational_function(x)
            and sympy.expand(rewritten - sympy.apart(integrand, x)) == 0
            and not integrand.is_polynomial(x)
        ):
            return Step(technique="partial-fractions", at=at, rewritten=rewritten)
        if integrand.has(sympy.sin, sympy.cos, sympy.tan):
            return Step(
                technique="trigonometric-identities", at=at, rewritten=rewritten
            )
        return classify(rule.substep, at, x)
    if isinstance(rule, mi.SqrtQuadraticRule) and rule.b == 0:
        substitution = theta_substitution(rule.a, rule.c)
        if substitution is not None:
            return Step(technique="trigonometric-substitution", at=at, x=substitution)
    if isinstance(rule, mi.TrigSubstitutionRule):
        # 1/(x^2 + a^2), which sympy integrates with x = a tan θ, is taught as the arctan formula.
        if integrand.is_rational_function(x) and isinstance(
            unwrap(rule.substep), TABLE_RULES
        ):
            return Step(technique="table", at=at)
        theta = sympy.Symbol("theta", real=True)
        return Step(
            technique="trigonometric-substitution",
            at=at,
            x=rule.func.subs(rule.theta, theta),
        )
    if isinstance(rule, mi.AlternativeRule):
        return choose([classify(a, at, x) for a in rule.alternatives], integrand, x)
    return None


def choose(
    steps: list[Step | None], integrand: sympy.Expr, x: sympy.Symbol
) -> Step | None:
    """
    Among sympy's alternatives, the one taught first: partial fractions for a rational function,
    rather than a substitution such as u = 1/x, then the table, a substitution, integration by parts.
    """
    found = [s for s in steps if s is not None]
    first: list[Technique] = (
        ["partial-fractions"] if integrand.is_rational_function(x) else []
    )
    order = first + TAUGHT
    found.sort(key=lambda s: (not s.direct, order.index(s.technique)))
    return found[0] if found else None


class WithVariable(pydantic.BaseModel):
    expr: Expression
    x: str = "x"


@router.post("/integrationTechnique")
def integration_technique(input: WithVariable) -> Found | None:
    """
    The technique that integrating the expression with respect to x calls for, as taught, from sympy's steps,
    and what it needs (see `Found`); None when sympy finds no steps.
    A sum takes the technique of its hardest term: x + x e^x calls for integration by parts.
    """
    f, x = input.expr.expr, sympy.Symbol(input.x, real=True)
    step = classify(mi.integral_steps(f, x), f, x)
    if step is None:
        return None

    def write(value: sympy.Expr | None) -> MathJSON | None:
        return None if value is None else to_mathjson(value)

    return Found(
        technique=step.technique,
        at=to_mathjson(step.at),
        u=write(step.u),
        dv=write(step.dv),
        rewritten=write(step.rewritten),
        x=write(step.x),
    )


class SubstitutionInput(pydantic.BaseModel):
    expr: Expression
    u: Expression
    x: str = "x"


@router.post("/substitution")
def substitution(input: SubstitutionInput) -> MathJSON | None:
    """
    What f(x) dx becomes with u = `u`, as a function of the symbol u, that is f(x) / u'(x) written with u alone;
    None when x remains, so that `u` doesn't fit: cos(u) for x cos(x^2) and u = x^2, up to the factor 1/2.
    """
    f, g = input.expr.expr, input.u.expr
    x, u = sympy.Symbol(input.x, real=True), sympy.Symbol("u", real=True)
    du = sympy.diff(g, x)
    if du == 0:
        return None
    h = sympy.simplify(f / du)
    in_u = sympy.simplify(h.subs(g, u))
    if x in in_u.free_symbols:
        try:
            solutions = sympy.solve(sympy.Eq(g, u), x)
        except NotImplementedError:
            # x + sin x = u, which sympy can't solve for x.
            solutions = []
        for solution in solutions:
            candidate = sympy.simplify(h.subs(x, solution))
            if x not in candidate.free_symbols:
                in_u = candidate
                break
    return None if x in in_u.free_symbols else to_mathjson(in_u)


class Parts(pydantic.BaseModel):
    """`u'` and `v`, an antiderivative of `dv` = f / u, for integration by parts."""

    du: MathJSON
    v: MathJSON


@router.post("/parts")
def parts(input: SubstitutionInput) -> Parts | None:
    """
    The derivative of u and an antiderivative v of the rest of the expression, f / u,
    to integrate it by parts with u = `u`; None when sympy can't integrate the rest.
    """
    f, g = input.expr.expr, input.u.expr
    x = sympy.Symbol(input.x, real=True)
    v = sympy.integrate(sympy.simplify(f / g), x)
    if v.has(sympy.Integral):
        return None
    try:
        return Parts(du=to_mathjson(sympy.diff(g, x)), v=to_mathjson(v))
    except ValueError:
        # An antiderivative outside what students know, such as erfi(x) for e^{x^2}.
        return None
