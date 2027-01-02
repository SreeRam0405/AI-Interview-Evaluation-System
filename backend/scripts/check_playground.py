"""Run the three playground samples per question through the live scoring path."""
from .playground import CATALOG, RUBRICS, evaluate


def main():
    failures = []
    count = 0
    print("Question       Correct    Partial    Incorrect")
    for subject in CATALOG:
        for item in subject["items"]:
            scores = []
            for kind in ("correct", "partial", "incorrect"):
                result = evaluate(RUBRICS[item["id"]], item["samples"][kind])
                count += 1
                value = result.coverage
                scores.append(f"{value:.2%}" if value is not None else result.status)
                valid = value is not None and {
                    "correct": value == 1, "partial": 0 < value < 1, "incorrect": value == 0,
                }[kind]
                if result.status != "evaluated" or not valid:
                    details = [(f.concept, f.state.value, f.reason) for f in result.findings
                               if f.state != ("covered" if kind == "correct" else "missing")]
                    failures.append((item["id"], kind, details))
            print(f"{item['id']:<14}", "  ".join(s.rjust(9) for s in scores), flush=True)
    print(f"{count - len(failures)} of {count} checks passed")
    for failure in failures:
        print(failure)
    if failures or count != 96:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
