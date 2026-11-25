import json
from pathlib import Path
from sqlalchemy import select
from app.database import SessionLocal
from app.models import Category, Question, Concept

SEED_FILE = Path(__file__).parent / "seed_data" / "questions.json"
VALID_DIFFICULTIES = {"easy", "medium", "hard"}


def run():
    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    db = SessionLocal()
    added = 0
    try:
        for cat in data["categories"]:
            category = db.scalar(select(Category).where(Category.slug == cat["slug"]))
            if category is None:
                category = Category(
                    name=cat["name"],
                    slug=cat["slug"],
                    description=cat.get("description"),
                )
                db.add(category)
                db.flush()  # assigns category.id

            for q in cat["questions"]:
                if q["difficulty"] not in VALID_DIFFICULTIES:
                    raise ValueError(f"Bad difficulty in question: {q['text']}")

                exists = db.scalar(
                    select(Question).where(
                        Question.category_id == category.id,
                        Question.text == q["text"],
                    )
                )
                if exists:
                    continue

                question = Question(
                    category_id=category.id,
                    text=q["text"],
                    difficulty=q["difficulty"],
                    reference_answer=q["reference_answer"],
                )
                question.concepts = [
                    Concept(
                        name=c["name"],
                        description=c["description"],
                        keywords=c.get("keywords", []),
                        weight=c.get("weight", 1),
                    )
                    for c in q["concepts"]
                ]
                db.add(question)
                added += 1

        db.commit()
        print(f"Done. Added {added} new question(s).")
    finally:
        db.close()


if __name__ == "__main__":
    run()