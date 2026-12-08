"""stackline oracle: notice deadlines and business days left, by walking one day at a time with datetime.

A second reading of PRD sections 5 and 6.2, sharing no date code with src/lib/stack/. Python stdlib only; run with -I.

  python3 -I tools/oracle.py --generate --seed 20261208 --count 1000   writes fixtures/generated/{cases,expected}.json
  python3 -I tools/oracle.py --check                                    self-tests, then proves the committed answers
                                                                        are what this file prints
Agreement with the engine is reported as a count, never as proof (PHASE-1-PLAN).
"""
import json
import random
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CAL = ROOT / "config" / "stack" / "calendar.json"
OUT = ROOT / "fixtures" / "generated"
NAMES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
SEED, COUNT = 20261208, 1000


def load_calendar(path=CAL):
    c = json.loads(path.read_text())
    weekend = {NAMES.index(w) for w in c["weekend"]}
    holidays = {date.fromisoformat(h) for h in c["holidays"]}
    return weekend, holidays


def is_business(d, cal):
    weekend, holidays = cal
    return d.weekday() not in weekend and d not in holidays


def deadline(renewal, days, basis, cal):
    if basis == "calendar":
        d = renewal - timedelta(days=days)
        while not is_business(d, cal):
            d -= timedelta(days=1)
        return d
    d, seen = renewal, 0
    while seen < days:
        d -= timedelta(days=1)
        if is_business(d, cal):
            seen += 1
    return d


def left(now, dl, cal):
    if now > dl:
        return None
    n, d = 0, now
    while d < dl:
        d += timedelta(days=1)
        if is_business(d, cal):
            n += 1
    return n


def generate(seed=SEED, count=COUNT):
    rng = random.Random(seed)
    cases = []
    start = date(2027, 1, 1)
    for i in range(count):
        renewal = start + timedelta(days=rng.randrange(0, 730))
        basis = rng.choice(["calendar", "business"])
        days = rng.randrange(1, 121)
        now = renewal - timedelta(days=rng.randrange(-10, 201))
        cases.append({"id": f"G-{i + 1:04d}", "renewalDate": renewal.isoformat(), "noticeDays": days, "noticeBasis": basis, "now": now.isoformat()})
    return cases


def answer(cases, cal):
    out = []
    for c in cases:
        dl = deadline(date.fromisoformat(c["renewalDate"]), c["noticeDays"], c["noticeBasis"], cal)
        out.append({"id": c["id"], "deadline": dl.isoformat(), "businessDaysLeft": left(date.fromisoformat(c["now"]), dl, cal)})
    return out


def dump(o):
    return json.dumps(o, indent=1) + "\n"


def self_test(cal):
    # PRD 6.4 values, as printed there.
    assert deadline(date(2027, 4, 1), 30, "calendar", cal) == date(2027, 3, 2)
    assert deadline(date(2027, 5, 3), 30, "calendar", cal) == date(2027, 4, 2)
    assert deadline(date(2027, 6, 1), 10, "business", cal) == date(2027, 5, 17)
    assert deadline(date(2027, 8, 4), 30, "calendar", cal) == date(2027, 7, 2)
    assert left(date(2027, 3, 5), date(2027, 4, 2), cal) == 20
    assert left(date(2027, 3, 3), date(2027, 3, 2), cal) is None
    assert left(date(2027, 3, 2), date(2027, 3, 2), cal) == 0


def main(argv):
    cal = load_calendar()
    if "--generate" in argv:
        seed = int(argv[argv.index("--seed") + 1]) if "--seed" in argv else SEED
        count = int(argv[argv.index("--count") + 1]) if "--count" in argv else COUNT
        cases = generate(seed, count)
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / "cases.json").write_text(dump({"seed": seed, "count": count, "cases": cases}))
        (OUT / "expected.json").write_text(dump({"seed": seed, "count": count, "answers": answer(cases, cal)}))
        print(f"oracle: wrote {count} cases, seed {seed}")
        return 0
    if "--check" in argv:
        self_test(cal)
        committed = json.loads((OUT / "cases.json").read_text())
        cases = generate(committed["seed"], committed["count"])
        same_cases = dump({"seed": committed["seed"], "count": committed["count"], "cases": cases}) == (OUT / "cases.json").read_text()
        same_answers = dump({"seed": committed["seed"], "count": committed["count"], "answers": answer(cases, cal)}) == (OUT / "expected.json").read_text()
        print(f"oracle: self-tests pass; {committed['count']} cases, seed {committed['seed']}; cases {'match' if same_cases else 'DIFFER'}; answers {'match' if same_answers else 'DIFFER'}")
        return 0 if same_cases and same_answers else 1
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
