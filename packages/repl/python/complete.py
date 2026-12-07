"""Completions, signatures and help for the editor, from Jedi.

Jedi reads the code as it is, and the objects its last run left in __main__:
an array or an expression the student has computed completes with its own methods.
NumPy and SymPy are introspected rather than parsed: Jedi infers their source too slowly in Pyodide.
"""

import json

import __main__
import jedi

jedi.settings.auto_import_modules = ["numpy", "sympy", "mpmath"]

def _script(code):
    return jedi.Interpreter(code, [vars(__main__)])


def _completions(script, line, column):
    return [
        {"name": c.name, "type": c.type, "detail": c.description}
        for c in script.complete(line, column)[:100]
    ]


def _signatures(script, line, column):
    return [
        {
            "label": s.to_string(),
            "doc": s.docstring(raw=True)[:2000],
            "params": [p.to_string() for p in s.params],
            "index": s.index,
        }
        for s in script.get_signatures(line, column)
    ]


def _help(script, line, column):
    return [
        {"name": h.name, "type": h.type, "doc": h.docstring()[:4000]}
        for h in script.help(line, column)
        if h.docstring()
    ]


def answer(kind, code, line, column):
    """What the editor asked for, as JSON: line counts from 1, column from 0."""
    script = _script(code)
    if kind == "completions":
        result = _completions(script, line, column)
    elif kind == "signatures":
        result = _signatures(script, line, column)
    else:
        result = _help(script, line, column)
    return json.dumps(result)
