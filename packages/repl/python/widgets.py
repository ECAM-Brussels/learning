"""
An imitation of the part of ipywidgets that students meet first, `interact` and `fixed`,
installed as `ipywidgets` so that the same code runs in Jupyter, with the real library.
`interact` records a control for each parameter, which the page draws,
and calls the function with the values the page sent, or the defaults:
moving a control runs the whole code again with its new value.
The abbreviations and default values follow ipywidgets'.
"""

import inspect
from collections.abc import Iterable, Mapping
from numbers import Integral, Real

# What the page sends, keyed "group.name", a group being one call of `interact`;
# a dropdown sends the index of its option.
_values = {}
# The controls of this run, in order, for the page.
_controls = []
_calls = 0


class fixed:
    """A value passed to the function as it is, without a control."""

    def __init__(self, value):
        self.value = value


def _is_number(value):
    return isinstance(value, Real) and not isinstance(value, bool)


def _slider(low, high, step, default, sent, is_float):
    if low > high:
        raise ValueError(f"le minimum {low} dépasse le maximum {high}")
    if step is None:
        step = 0.1 if is_float else 1
    elif step <= 0:
        raise ValueError(f"le pas doit être positif, pas {step}")
    # ipywidgets starts at the middle of the range, on a step.
    value = low + int((high - low) / 2 / step) * step
    if _is_number(default):
        value = default
    if _is_number(sent):
        value = sent
    value = min(max(value, low), high)
    value = round(value, 10) if is_float else int(round(value))
    control = {"kind": "slider", "min": low, "max": high, "step": step, "value": value}
    return control, value


def _slider_from_value(value, sent):
    """A single number gives a slider from -value to 3 × value, as in ipywidgets."""
    is_float = not isinstance(value, Integral)
    if value == 0:
        low, high = 0, 1
    elif value > 0:
        low, high = -value, 3 * value
    else:
        low, high = 3 * value, -value
    return _slider(low, high, None, value, sent, is_float)


def _options(abbrev):
    items = abbrev.items() if isinstance(abbrev, Mapping) else abbrev
    options = []
    for item in items:
        if isinstance(item, tuple) and len(item) == 2 and isinstance(item[0], str):
            options.append(item)
        else:
            options.append((str(item), item))
    return options


def _same(a, b):
    try:
        return a is b or bool(a == b)
    except Exception:
        return False


def _dropdown(abbrev, default, sent):
    options = _options(abbrev)
    if not options:
        raise ValueError("une liste de choix vide ne donne pas de menu")
    index = next((i for i, (_, value) in enumerate(options) if _same(value, default)), 0)
    if isinstance(sent, int) and 0 <= sent < len(options):
        index = sent
    control = {"kind": "dropdown", "options": [label for label, _ in options], "value": index}
    return control, options[index][1]


def _control(name, abbrev, default, sent):
    """The control for an abbreviation, or None for a fixed value, and the value to pass."""
    if isinstance(abbrev, fixed):
        return None, abbrev.value
    if (
        isinstance(abbrev, tuple)
        and len(abbrev) in (2, 3)
        and all(_is_number(part) for part in abbrev)
    ):
        is_float = not all(isinstance(part, Integral) for part in abbrev)
        step = abbrev[2] if len(abbrev) == 3 else None
        return _slider(abbrev[0], abbrev[1], step, default, sent, is_float)
    if isinstance(abbrev, bool):
        value = sent if isinstance(sent, bool) else abbrev
        return {"kind": "checkbox", "value": value}, value
    if isinstance(abbrev, str):
        value = sent if isinstance(sent, str) else abbrev
        return {"kind": "text", "value": value}, value
    if _is_number(abbrev):
        return _slider_from_value(abbrev, sent)
    if isinstance(abbrev, Iterable):
        return _dropdown(abbrev, default, sent)
    raise ValueError(f"{abbrev!r} ne donne pas de contrôle pour le paramètre {name}")


def interact(__interact_f=None, **abbrevs):
    """
    Calls the function with a control for each parameter, given by `abbrevs` or its default value:
    (min, max) or (min, max, step) gives a slider, of decimals if one is a float,
    a list or a dict a dropdown, a boolean a checkbox, a string a text field, and fixed(value) none.
    Without a function, gives a decorator.
    """
    if __interact_f is None:
        return lambda f: interact(f, **abbrevs)
    global _calls
    f = __interact_f
    group = _calls
    _calls += 1
    parameters = inspect.signature(f).parameters.values()
    names = {p.name for p in parameters}
    takes_any = any(p.kind is p.VAR_KEYWORD for p in parameters)
    unknown = [name for name in abbrevs if name not in names]
    if unknown and not takes_any:
        raise TypeError(f"{f.__name__} n'a pas de paramètre {', '.join(unknown)}")
    arguments = {}
    controls = []
    for p in parameters:
        if p.kind in (p.VAR_POSITIONAL, p.VAR_KEYWORD, p.POSITIONAL_ONLY):
            continue
        default = None if p.default is p.empty else p.default
        if p.name in abbrevs:
            abbrev = abbrevs[p.name]
        elif p.default is not p.empty:
            abbrev = p.default
        else:
            raise ValueError(
                f"le paramètre {p.name} n'a ni valeur par défaut ni contrôle donné à interact"
            )
        control, arguments[p.name] = _control(
            p.name, abbrev, default, _values.get(f"{group}.{p.name}")
        )
        if control is not None:
            controls.append({"group": group, "name": p.name, **control})
    for name in unknown:
        control, arguments[name] = _control(
            name, abbrevs[name], None, _values.get(f"{group}.{name}")
        )
        if control is not None:
            controls.append({"group": group, "name": name, **control})
    # Recorded before the call: a control whose value makes the function fail stays on the page.
    _controls.extend(controls)
    result = f(**arguments)
    if result is not None:
        print(repr(result))
    return f


def __getattr__(name):
    # hasattr(), used by Python's import system and by Jedi, expects AttributeError.
    if name.startswith("__"):
        raise AttributeError(name)
    raise ImportError(
        f"ipywidgets n'est disponible ici qu'en partie : interact et fixed, pas {name}"
    )
