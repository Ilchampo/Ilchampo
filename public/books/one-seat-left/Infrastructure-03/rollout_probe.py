"""Generate and score the six fictional release windows on page 17.
Python 3.9+. No network, packages or persistent data needed.
Run from Learning with python3 Infrastructure-03/rollout_probe.py
"""
from fractions import Fraction
from math import ceil
from statistics import mean

LIMIT_MS = 500
MIN_SAMPLE = 1000
# Values are bad events, total attempts. A duplicate is one of the bad attempts.
CASES = [
    ((45, 9000), (35, 1000), False),
    ((45, 9000), (6, 1000), False),
    ((45, 9000), (0, 100), False),
    ((270, 9000), (30, 1000), False),
    ((18, 9000), (8, 1000), False),
    ((45, 9000), (5, 1000), True),
]


def generate(counts, duplicate=False):
    """Rows are (latency_ms, duplicate_flag). No real buyer data."""
    bad, total = counts
    assert 0 <= bad <= total and (not duplicate or bad > 0)
    return [(1800 if i < bad else 120, duplicate and i == 0)
            for i in range(total)]


def summary(rows):
    times = sorted(t for t, _ in rows)
    n = len(times)
    failed = sum(ms > LIMIT_MS or duplicate for ms, duplicate in rows)
    return {"n": n, "bad": failed, "rate": Fraction(failed, n),
            "p99": times[ceil(99 * n / 100) - 1], "mean": mean(times),
            "duplicate": any(duplicate for _, duplicate in rows)}


def gate(stable, new):
    """The order of checks is part of the exercise. This is a training policy."""
    if new["duplicate"]:
        return "Revert"
    if min(stable["n"], new["n"]) < MIN_SAMPLE:
        return "Hold"
    if stable["rate"] > Fraction(1, 100):
        return "Hold"
    if new["rate"] > Fraction(1, 100) or new["rate"] - stable["rate"] >= Fraction(5, 1000):
        return "Revert"
    return "Expand"


def main():
    expected = ["Revert", "Expand", "Hold", "Hold", "Revert", "Revert"]
    for number, (baseline, candidate, duplicate) in enumerate(CASES, 1):
        a, b = generate(baseline), generate(candidate, duplicate)
        stable, new = summary(a), summary(b)
        decision = gate(stable, new)
        print(f"Case {number}   stable {float(stable['rate']):.1%}   "
              f"new {float(new['rate']):.1%}   {decision}")
        assert decision == expected[number - 1]
        if number == 1:
            whole = summary(a + b)
            assert whole["p99"] == 120 and new["p99"] == 1800
            assert whole["bad"] == 80 and whole["mean"] == 133.44
            print(f"  Combined mean {whole['mean']:.2f} ms, p99 {whole['p99']} ms")
            print(f"  New version p99 {new['p99']} ms")
    # A half-point jump triggers the rule even at exactly 1% total bad.
    assert gate(summary(generate((5, 1000))), summary(generate((10, 1000)))) == "Revert"
    print("Six cases and the threshold boundary passed.")


if __name__ == "__main__":
    main()

