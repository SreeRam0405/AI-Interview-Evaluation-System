# Phase 5 · Local answer evaluation

The entry point is `app.evaluation.engine.evaluate(rubric, answer)`. It returns evidence about a single English answer. Phase 6 owns the API, persisted results, final marks and student feedback. The engine reads no identity, duration, microphone state or interview history. A future transcript can use the same interface. Never send the internal evidence object or instructor rubric directly to a client.

## Run locally

From the repository root on Windows with the backend virtual environment installed, run the following in PowerShell.

```powershell
Set-Location backend
$py = '.\venv\Scripts\python.exe'
& $py -m pip check
& $py validate_seed.py
& $py -m unittest discover -s tests
& $py -m scripts.verify_ai_environment
& $py -m scripts.evaluate_sample
'UNION removes duplicates. UNION ALL keeps duplicates.' | & $py -m scripts.evaluate_sample --stdin --category dbms-sql --number 13
& $py -m scripts.benchmark_evaluation
```

Install dependencies from `backend/requirements.txt` when setting up a new environment. The model loader requires a cached copy of the pinned MiniLM revision. On another machine, the following optional one-time network operation downloads the model files into the local Hugging Face cache. Run it from the backend directory with network access, before enabling offline mode.

```powershell
& $py -c "from huggingface_hub import snapshot_download; from app.evaluation.config import MODEL; snapshot_download(repo_id=MODEL.name, revision=MODEL.revision, allow_patterns=['*.json','model.safetensors','vocab.txt','1_Pooling/config.json'])"
```

Evaluation uses local files only. A load failure raises `ModelUnavailable`. Keep the answer and permit a retry. A long-lived process can load the encoder once and reuse the cached reference vectors. CPU inference is serialized with two Torch threads and batches of eight. Each separate process loads its own copy, which matters on an 8 GB laptop. Console examples start a new process each time.

## How to interpret an answer

1. Validate an immutable rubric using `Rubric.model_validate(question)`. All 32 seed questions and 157 criteria are covered by structural tests. Evaluation needs the concept names, descriptions, keywords and weights alongside the question text and reference.
2. Separate skipped and insufficient answers before inference. Preserve technical operators and negation, flag prompt echoes and repetition, and check for keyword lists. The interview limit is 5,000 characters. Never execute submitted code or SQL.
3. Compare passages with the reference and each concept description using cosine similarity on normalized 384-dimensional vectors. Split long passages into windows that fit 256 tokens. The in-memory cache stores only rubric vectors. Answer text can appear in the returned evidence, so keep it out of logs.
4. A matching keyword or alias in the same passage adds 0.07 once. The provisional full-coverage threshold is 0.71. The lower partial and uncertain bands begin 0.14 and 0.26 below it. Claims, weak evidence, possible negation, missing property cues and SQL patterns can override the bands. Similarity measures closeness of meaning. It cannot establish factual correctness. The keyword rules and claim checks cover selected technical patterns and can miss negation, alternative wording or complex corrections.
5. Inspect `status`, `relevance`, flags and each finding's state, reason, matched terms and evidence. Covered earns one unit of internal coverage, partially covered earns half, and missing, contradicted and uncertain earn zero. Divide weighted units by the available weight. For the second-highest salary question, take the best of the three alternative methods and assess handling duplicates separately. Query patterns cannot validate SQL syntax or execution outcomes.

For example, “Lists are mutable, but tuples are immutable” supports the weight-three mutability criterion out of eight available units. Coverage is 0.375. It does not establish syntax, memory, dictionary keys or use cases. Keep uncertain findings visible for review before assigning any grade.

## Calibration and limitations

`scripts/evaluation_cases.py` combines `evaluation_data/examples.json` with the seed references, an unrelated sentence and keyword lists. The 320 synthetic cases come from 32 questions with ten cases each. Each case tests whether **one named concept is fully covered**. A reference, two paraphrases and a short correct answer are positive examples. Two partial answers, an incorrect answer, a contradiction, an unrelated response and a keyword list are negative examples. The proposed labels have no independent human verification. Some inputs repeat across questions.

Every fourth question per category formed the original holdout of eight questions (80 cases). The other 24 questions (240 cases) select separate semantic and hybrid thresholds by maximum development F1, breaking ties in favor of a higher threshold. Keyword presence uses any matched term. Semantic matching uses the best passage cosine for the named concept. The hybrid method requires the engine's covered state.

| Original holdout, before inspecting errors | Precision | Recall | F1 |
| --- | ---: | ---: | ---: |
| Keyword presence | 0.531 | 0.813 | 0.642 |
| Semantic similarity at 0.65 | 0.649 | 0.750 | 0.696 |
| Initial hybrid at 0.54 | 0.667 | 0.813 | 0.732 |

The initial hybrid produced 26 true positives, 13 false positives, 6 false negatives and 35 true negatives. It explicitly detected 2 of 8 contradiction probes. That first grid spanned 0.54 to 0.82. After inspecting mistakes we refined the claim and evidence checks and extended the grid down to 0.46. The same eight questions are now **regression cases**. They can no longer estimate performance on unseen questions.

The revised hybrid selected 0.71 and reached development F1 of 0.809. On the reused regression split it had 25 true positives, 0 false positives, 7 false negatives and 48 true negatives (F1 of 0.877). It flagged 12 of 24 development contradictions and 7 of 8 regression contradictions explicitly. Other errors may yield uncertain or partial findings. The seven regression misses include valid paraphrases and a short reference-counting answer. See [the full report](evaluation_data/benchmark.json) for the exact cases, confusion matrices and threshold curves. These figures measure only the targeted concept decision. They cannot establish grading accuracy.

In the recorded CPU run, loading took 42.55 seconds. After warm-up, 32 short paraphrases had a median latency of 58.62 ms and a 95th percentile of 83.23 ms. Peak process memory was 349.4 MiB. These timings include cached rubrics and vary with machine load and input length. The benchmark writes JSON to standard output and progress messages to standard error. The unit tests work without loading the model.

## Faculty review and project references

To prepare a private copy for each reviewer, run the following from the backend directory.

```powershell
& $py -m scripts.export_evaluation_review "$env:TEMP\phase5-review.json"
```

This creates a shuffled JSON file with stable review IDs for the current dataset, hiding case keys, predictions and proposed labels. It refuses to overwrite an existing file. Ask reviewers to record true or false under `fully_covered` and explain ambiguity in `notes`. Compare independent decisions before adjudicating disagreements. Keep reviewed material outside source control. For defensible validation, freeze the rubric and thresholds and collect a separate set of new questions and consented, de-identified answers. Include different writing styles and short correct answers. Measure agreement among reviewers as well as per-topic precision, recall, missed contradictions and incorrect awards. Validate partial credit and whole-answer marks separately.

- The submitted abstract motivates technical knowledge, relevance, completeness, keywords and semantic comparison. Typed answers and later speech transcripts share the same input. Voice delivery and communication measures belong to separate phases.
- L. M. Chandrapati and C. K. Rao (2024), *Descriptive Answers Evaluation Using Natural Language Processing Approaches*, IEEE Access, Algorithm 1, p. 87342, motivated combining topical evidence with semantic similarity. This project uses explicit instructor-weighted concepts and a local sentence encoder. It does not implement the paper's full LDA and T5 pipeline.
- M. F. Bashir et al. (2021), *Subjective Answers Evaluation Using Machine Learning and Natural Language Processing*, IEEE Access, Fig. 3 and Algorithm 1, pp. 158978–158980, motivated passage matching, comparison against simpler baselines and independent human annotation. No study performance figures transfer to this implementation.

The two supplied papers are supplemental sources. Include them in the Phase 11 bibliography if discussing these design choices. Keep original abstract submissions unchanged.
