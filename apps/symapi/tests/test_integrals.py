from concurrent.futures import ThreadPoolExecutor

import pytest
import sympy


def ok(response):
    assert response.status_code == 200, response.text
    return response.json()


x = "x"
x2 = ["Power", "x", 2]


def sin(a):
    return ["Sin", a]


def cos(a):
    return ["Cos", a]


def exp(a):
    return ["Power", "ExponentialE", a]


class TestIntegrationTechnique:
    @pytest.mark.parametrize(
        "expr, technique",
        [
            (["Power", "x", 3], "table"),
            (cos(["Multiply", 3, "x"]), "table"),
            (["Add", ["Multiply", 3, x2], ["Multiply", 2, "x"]], "table"),
            (["Divide", 1, ["Add", x2, 4]], "table"),
            # As written: the factor 1 is evaluated before the technique is chosen.
            (["Multiply", exp("x"), 1], "table"),
            (["Multiply", "x", cos(x2)], "substitution"),
            (["Divide", "x", ["Add", x2, 1]], "substitution"),
            (["Multiply", "x", exp("x")], "parts"),
            (["Ln", "x"], "parts"),
            (["Multiply", "x", ["Ln", "x"]], "parts"),
            (["Multiply", exp("x"), sin("x")], "cyclic-parts"),
            (["Divide", 1, ["Multiply", "x", ["Add", "x", 1]]], "partial-fractions"),
            (["Power", sin("x"), 2], "trigonometric-identities"),
            (["Sqrt", ["Subtract", 1, x2]], "trigonometric-substitution"),
            (
                ["Divide", ["Sqrt", ["Subtract", x2, 1]], "x"],
                "trigonometric-substitution",
            ),
            (["Add", "x", ["Multiply", "x", exp("x")]], "parts"),
        ],
    )
    def test_technique(self, post, expr, technique):
        assert (
            ok(post("/expr/integrationTechnique", x="x", expr=expr))["technique"]
            == technique
        )

    def test_substitution_gives_u(self, post):
        found = ok(
            post("/expr/integrationTechnique", x="x", expr=["Multiply", "x", cos(x2)])
        )
        assert found["u"] == x2

    def test_parts_gives_u_and_dv(self, post):
        found = ok(
            post("/expr/integrationTechnique", x="x", expr=["Multiply", "x", exp("x")])
        )
        assert (found["u"], found["dv"]) == ("x", exp("x"))

    def test_trigonometric_substitution_gives_x_in_the_angle_named(self, post):
        root = ["Sqrt", ["Subtract", 4, x2]]
        found = ok(post("/expr/integrationTechnique", x="x", angle="theta", expr=root))
        assert found["x"] == ["Multiply", 2, sin("theta")]
        found = ok(post("/expr/integrationTechnique", x="x", angle="phi", expr=root))
        assert found["x"] == ["Multiply", 2, sin("phi")]

    def test_without_an_angle_a_trigonometric_substitution_leaves_x_out(self, post):
        found = ok(
            post(
                "/expr/integrationTechnique", x="x", expr=["Sqrt", ["Subtract", 4, x2]]
            )
        )
        assert found["technique"] == "trigonometric-substitution"
        assert found["x"] is None

    def test_the_same_integral_asked_at_once_finds_its_technique_each_time(self, post):
        root = ["Sqrt", ["Subtract", 9, x2]]

        def ask(angle):
            body = {"x": "x", "expr": root} | ({"angle": angle} if angle else {})
            return ok(post("/expr/integrationTechnique", **body))

        with ThreadPoolExecutor(8) as pool:
            found = list(pool.map(ask, [None, "theta"] * 8))
        assert all(f and f["technique"] == "trigonometric-substitution" for f in found)

    def test_another_variable(self, post):
        t2 = ["Power", "t", 2]
        found = ok(
            post("/expr/integrationTechnique", x="t", expr=["Multiply", "t", cos(t2)])
        )
        assert (found["technique"], found["u"]) == ("substitution", t2)

    def test_the_cyclic_case_gives_the_relation_before_isolating_i(self, post):
        found = ok(
            post(
                "/expr/integrationTechnique",
                x="x",
                expr=["Multiply", exp("x"), sin("x")],
            )
        )
        assert found["coefficient"] == -1
        remainder = [
            "Subtract",
            ["Multiply", exp("x"), sin("x")],
            ["Multiply", exp("x"), cos("x")],
        ]
        assert (
            ok(post("/expr/equal", expr1=found["remainder"], expr2=remainder)) is True
        )

    def test_earlier_integrations_change_nothing(self, post):
        # sympy counts the integrations by parts on each u across calls, never resetting the count:
        # the count three integrals of e^x sin x or e^x cos x leave, which refuses u = sin x.
        from sympy.integrals import manualintegrate

        manualintegrate._parts_u_cache[sympy.sin(manualintegrate._cache_dummy)] = 3
        f = ["Multiply", exp("x"), sin("x")]
        assert (
            ok(post("/expr/integrationTechnique", x="x", expr=f))["technique"]
            == "cyclic-parts"
        )

    def test_a_sum_names_the_term_that_needs_it(self, post):
        found = ok(
            post(
                "/expr/integrationTechnique",
                x="x",
                expr=["Add", "x", ["Multiply", "x", exp("x")]],
            )
        )
        assert found["at"] == ["Multiply", "x", exp("x")]


class TestSubstitution:
    def test_a_fitting_u_gives_the_integrand_in_u(self, post):
        in_u = ok(
            post(
                "/expr/substitution",
                x="x",
                expr=["Multiply", "x", cos(x2)],
                variable="u",
                value=x2,
            )
        )
        assert (
            ok(post("/expr/equal", expr1=in_u, expr2=["Divide", cos("u"), 2])) is True
        )

    def test_another_fitting_u(self, post):
        # u = sin x and u = cos x both fit sin x cos x.
        for u in (sin("x"), cos("x")):
            assert ok(
                post(
                    "/expr/substitution",
                    x="x",
                    expr=["Multiply", sin("x"), cos("x")],
                    variable="u",
                    value=u,
                )
            )

    def test_a_u_that_leaves_x_doesnt_fit(self, post):
        u = ["Add", "x", sin("x")]
        assert (
            ok(
                post(
                    "/expr/substitution",
                    x="x",
                    expr=["Multiply", "x", cos(x2)],
                    variable="u",
                    value=u,
                )
            )
            is None
        )

    def test_a_u_that_fits_but_complicates_still_gives_the_integrand(self, post):
        # du = -2x sin(x^2) dx: the integral in u, -u / (2 sqrt(1 - u^2)), is harder, which the step judges.
        assert ok(
            post(
                "/expr/substitution",
                x="x",
                expr=["Multiply", "x", cos(x2)],
                variable="u",
                value=cos(x2),
            )
        )

    def test_the_new_variable_and_the_old_are_named(self, post):
        t2 = ["Power", "t", 2]
        in_v = ok(
            post(
                "/expr/substitution",
                x="t",
                variable="v",
                value=t2,
                expr=["Multiply", "t", cos(t2)],
            )
        )
        assert (
            ok(post("/expr/equal", expr1=in_v, expr2=["Divide", cos("v"), 2])) is True
        )


class TestParts:
    def test_gives_du_and_v(self, post):
        found = ok(post("/expr/parts", x="x", expr=["Multiply", "x", exp("x")], u="x"))
        assert found == {"du": 1, "v": exp("x")}

    def test_none_when_the_rest_has_no_antiderivative_students_know(self, post):
        # The rest, e^{x^2}, integrates to erfi.
        assert (
            ok(post("/expr/parts", x="x", expr=["Multiply", "x", exp(x2)], u="x"))
            is None
        )


class TestTrigonometricSubstitution:
    @pytest.mark.parametrize(
        "expr, substitution, integrand",
        [
            (["Sqrt", ["Subtract", 1, x2]], sin("theta"), ["Power", cos("theta"), 2]),
            (
                ["Sqrt", ["Subtract", 4, x2]],
                ["Multiply", 2, sin("theta")],
                ["Multiply", 4, ["Power", cos("theta"), 2]],
            ),
            (
                ["Divide", 1, ["Sqrt", ["Add", x2, 1]]],
                ["Tan", "theta"],
                ["Divide", 1, cos("theta")],
            ),
        ],
    )
    def test_the_integrand_in_theta(self, post, expr, substitution, integrand):
        found = ok(
            post(
                "/expr/trigonometricSubstitution",
                x="x",
                angle="theta",
                expr=expr,
                substitution=substitution,
            )
        )
        assert ok(post("/expr/equal", expr1=found, expr2=integrand)) is True

    def test_another_variable_and_angle(self, post):
        found = ok(
            post(
                "/expr/trigonometricSubstitution",
                x="t",
                angle="phi",
                expr=["Sqrt", ["Subtract", 1, ["Power", "t", 2]]],
                substitution=sin("phi"),
            )
        )
        assert (
            ok(post("/expr/equal", expr1=found, expr2=["Power", cos("phi"), 2])) is True
        )

    def test_a_substitution_that_leaves_a_root_fits_nothing(self, post):
        found = post(
            "/expr/trigonometricSubstitution",
            x="x",
            angle="theta",
            expr=["Sqrt", ["Subtract", 4, x2]],
            substitution=["Multiply", 2, ["Tan", "theta"]],
        )
        assert ok(found) is None

    def test_a_substitution_without_theta_fits_nothing(self, post):
        assert (
            ok(
                post(
                    "/expr/trigonometricSubstitution",
                    x="x",
                    angle="theta",
                    expr=["Sqrt", ["Subtract", 1, x2]],
                    substitution="x",
                )
            )
            is None
        )


class TestCandidates:
    def test_a_substitution_offers_the_insides_and_factors(self, post):
        found = ok(
            post(
                "/expr/candidates",
                x="x",
                expr=["Multiply", "x", cos(x2)],
                technique="substitution",
            )
        )
        assert ok(post("/expr/equal", expr1=found["right"], expr2=x2)) is True
        assert len(found["others"]) == 1
        assert ok(post("/expr/equal", expr1=found["others"][0], expr2=cos(x2))) is True

    def test_parts_offers_the_factors(self, post):
        found = ok(
            post(
                "/expr/candidates",
                x="x",
                expr=["Multiply", "x", exp("x")],
                technique="parts",
            )
        )
        assert found["right"] == "x"
        assert len(found["others"]) == 1

    def test_no_right_choice_for_another_technique(self, post):
        found = ok(
            post(
                "/expr/candidates",
                x="x",
                expr=["Multiply", "x", exp("x")],
                technique="substitution",
            )
        )
        assert found["right"] is None
