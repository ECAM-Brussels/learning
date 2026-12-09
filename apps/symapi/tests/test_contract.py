import json
from pathlib import Path

import pytest

# Recorded from the tests of each package, contracts/core.json from packages/core,
# which answer SymAPI requests from them.
contract = [
    exchange
    for file in sorted((Path(__file__).parent / "contracts").glob("*.json"))
    for exchange in json.loads(file.read_text())
]


def describe(exchange) -> str:
    body = json.dumps(exchange["body"], separators=(",", ":"))
    return f"{exchange['path']} {body[:120]}"


def test_the_contract_is_recorded():
    assert contract, "run `bun run test:record` at the root with SymAPI running"


@pytest.mark.parametrize("exchange", contract, ids=describe)
def test_gives_the_recorded_response(post, exchange):
    response = post(exchange["path"], **exchange["body"])
    assert response.status_code == exchange["status"]
    assert response.json() == exchange["response"]
