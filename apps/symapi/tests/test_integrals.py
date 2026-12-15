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
            ok(post("/expr/integrationTechnique", expr=expr))["technique"] == technique
        )

    def test_substitution_gives_u(self, post):
        found = ok(post("/expr/integrationTechnique", expr=["Multiply", "x", cos(x2)]))
        assert found["u"] == x2

    def test_parts_gives_u_and_dv(self, post):
        found = ok(post("/expr/integrationTechnique", expr=["Multiply", "x", exp("x")]))
        assert (found["u"], found["dv"]) == ("x", exp("x"))

    def test_trigonometric_substitution_gives_x(self, post):
        found = ok(
            post("/expr/integrationTechnique", expr=["Sqrt", ["Subtract", 4, x2]])
        )
        assert found["x"] == ["Multiply", 2, sin("theta")]

    def test_the_cyclic_case_gives_the_relation_before_isolating_i(self, post):
        found = ok(
            post("/expr/integrationTechnique", expr=["Multiply", exp("x"), sin("x")])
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
            ok(post("/expr/integrationTechnique", expr=f))["technique"]
            == "cyclic-parts"
        )

    def test_a_sum_names_the_term_that_needs_it(self, post):
        found = ok(
            post(
                "/expr/integrationTechnique",
                expr=["Add", "x", ["Multiply", "x", exp("x")]],
            )
        )
        assert found["at"] == ["Multiply", "x", exp("x")]


class TestSubstitution:
    def test_a_fitting_u_gives_the_integrand_in_u(self, post):
        in_u = ok(post("/expr/substitution", expr=["Multiply", "x", cos(x2)], u=x2))
        assert (
            ok(post("/expr/equal", expr1=in_u, expr2=["Divide", cos("u"), 2])) is True
        )

    def test_another_fitting_u(self, post):
        # u = sin x and u = cos x both fit sin x cos x.
        for u in (sin("x"), cos("x")):
            assert ok(
                post("/expr/substitution", expr=["Multiply", sin("x"), cos("x")], u=u)
            )

    def test_a_u_that_leaves_x_doesnt_fit(self, post):
        u = ["Add", "x", sin("x")]
        assert (
            ok(post("/expr/substitution", expr=["Multiply", "x", cos(x2)], u=u)) is None
        )

    def test_a_u_that_fits_but_complicates_still_gives_the_integrand(self, post):
        # du = -2x sin(x^2) dx: the integral in u, -u / (2 sqrt(1 - u^2)), is harder, which the step judges.
        assert ok(
            post("/expr/substitution", expr=["Multiply", "x", cos(x2)], u=cos(x2))
        )


class TestParts:
    def test_gives_du_and_v(self, post):
        found = ok(post("/expr/parts", expr=["Multiply", "x", exp("x")], u="x"))
        assert found == {"du": 1, "v": exp("x")}

    def test_none_when_the_rest_has_no_antiderivative_students_know(self, post):
        # The rest, e^{x^2}, integrates to erfi.
        assert ok(post("/expr/parts", expr=["Multiply", "x", exp(x2)], u="x")) is None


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
                "/expr/trigonometricSubstitution", expr=expr, substitution=substitution
            )
        )
        assert ok(post("/expr/equal", expr1=found, expr2=integrand)) is True

    def test_a_substitution_that_leaves_a_root_fits_nothing(self, post):
        found = post(
            "/expr/trigonometricSubstitution",
            expr=["Sqrt", ["Subtract", 4, x2]],
            substitution=["Multiply", 2, ["Tan", "theta"]],
        )
        assert ok(found) is None

    def test_a_substitution_without_theta_fits_nothing(self, post):
        assert (
            ok(
                post(
                    "/expr/trigonometricSubstitution",
                    expr=["Sqrt", ["Subtract", 1, x2]],
                    substitution="x",
                )
            )
            is None
        )


class TestUCandidates:
    def test_a_substitution_offers_the_insides_and_factors(self, post):
        found = ok(
            post(
                "/expr/uCandidates",
                expr=["Multiply", "x", cos(x2)],
                technique="substitution",
            )
        )
        assert ok(post("/expr/equal", expr1=found["u"], expr2=x2)) is True
        assert len(found["others"]) == 1
        assert ok(post("/expr/equal", expr1=found["others"][0], expr2=cos(x2))) is True

    def test_parts_offers_the_factors(self, post):
        found = ok(
            post(
                "/expr/uCandidates",
                expr=["Multiply", "x", exp("x")],
                technique="parts",
            )
        )
        assert found["u"] == "x"
        assert len(found["others"]) == 1

    def test_no_right_u_for_another_technique(self, post):
        found = ok(
            post(
                "/expr/uCandidates",
                expr=["Multiply", "x", exp("x")],
                technique="substitution",
            )
        )
        assert found["u"] is None
