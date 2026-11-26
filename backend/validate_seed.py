import json
import sys
from pathlib import Path

FILE = Path(__file__).parent / "seed_data" / "questions.json"
data = json.loads(FILE.read_text(encoding="utf-8"))

problems = []
seen = set()

for cat in data["categories"]:
    for q in cat["questions"]:
        label = f'[{cat["slug"]}] {q["text"][:50]}'

        if q["text"] in seen:
            problems.append(f"{label}: duplicate question text")
        seen.add(q["text"])

        if q["difficulty"] not in {"easy", "medium", "hard"}:
            problems.append(f"{label}: bad difficulty '{q['difficulty']}'")

        words = len(q["reference_answer"].split())
        if not 40 <= words <= 200:
            problems.append(f"{label}: reference answer has {words} words (expected 40-200)")

        concepts = q["concepts"]
        if not 3 <= len(concepts) <= 8:
            problems.append(f"{label}: {len(concepts)} concepts (expected 3-8)")
        if not any(c.get("weight") == 3 for c in concepts):
            problems.append(f"{label}: no concept with weight 3")

        for c in concepts:
            name = c.get("name", "?")
            if c.get("weight") not in (1, 2, 3):
                problems.append(f"{label} / {name}: weight must be 1, 2 or 3")
            if not c.get("keywords"):
                problems.append(f"{label} / {name}: no keywords")
            if len(c.get("description", "").split()) < 6:
                problems.append(f"{label} / {name}: description too short")

if problems:
    print("\n".join(problems))
    sys.exit(1)

print(f"Seed file looks good: {len(seen)} questions")