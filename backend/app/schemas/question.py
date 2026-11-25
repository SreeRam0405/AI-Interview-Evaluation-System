from pydantic import BaseModel, ConfigDict

class CategoryOut(BaseModel):
    id: int
    name: str
    slug: str
    description: str | None = None
    question_count: int

class QuestionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    text: str
    difficulty: str

class ConceptAdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    description: str
    keywords: list[str]
    weight: int

class QuestionAdminOut(QuestionOut):
    reference_answer: str
    category_id: int
    is_active: bool
    concepts: list[ConceptAdminOut]