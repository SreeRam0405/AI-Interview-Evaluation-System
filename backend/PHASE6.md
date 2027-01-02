# Interview practice reports

Use a single local FastAPI process with MySQL 8 and the pinned model cache described in [EVALUATION.md](EVALUATION.md). Run these commands from the repository root in PowerShell. Apply migrations before starting the API.

```powershell
Set-Location backend
.\venv\Scripts\python.exe -m alembic upgrade head
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

In another terminal run the frontend from the repository root.

```powershell
Set-Location frontend
npm.cmd run dev
```

Sign in, start a practice session, submit an answer and skip a question. Finish the interview. Review the score, expand a concept, and refresh the page. The practice score also appears in History. For a completed interview from before this migration, select **Evaluate interview** to use the current question bank. Drafts remain private during an interview.

## Processing and recovery

Completion and the queue entry commit together. The local worker releases the database connection during CPU inference. On restart it can reclaim an abandoned job after its five-minute lease expires. Pending sessions have a null mark. A failed evaluation preserves the submitted answers. Restore the pinned model files or correct the underlying issue, then select **Retry evaluation**. A retry uses the saved rubric. A malformed snapshot requires instructor investigation. A ready report is immutable.

Only the authenticated owner of a completed session can use these endpoints.

| Method and path | Behavior |
| --- | --- |
| POST /api/sessions/{id}/complete | Finalizes the session and queues its first evaluation once. |
| GET /api/sessions/{id}/evaluation | Returns not_requested, queued, running, failed or ready. Only ready reports include the score and answer feedback. |
| POST /api/sessions/{id}/evaluation | Requests a past interview or retries a failure. Repeated requests return the existing job or report. |
| GET /api/sessions | Includes evaluation_status and practice_score on the existing recent sessions. |

Each answer gets weighted concept credit from Phase 5. Full credit counts as one, partial credit counts as half, and all other states count as zero. Alternative methods share a single weight. Skipped, off-topic and insufficient answers earn zero. The session mark is the arithmetic mean of the displayed marks across all assigned questions, rounded half up to two decimal places. Timing, input mode, and the separate diagnostic similarity add no extra credit. These practice scores still need validation against independent faculty assessments.

Treat stored text, evidence, and rubric snapshots as private. Session reports include the candidate’s own excerpts and concept names. Reference answers, rubric weights and model internals stay on the server.

## Reproduce verification

From backend, install requirements-test.txt in the project virtual environment if preparing a new test environment. Set the test configuration in a fresh PowerShell window.

```powershell
$env:DATABASE_URL = "sqlite://"
$env:SECRET_KEY = "temporary-local-testing-secret-key-only"
.\venv\Scripts\python.exe -m unittest discover -s tests
.\venv\Scripts\python.exe validate_seed.py
.\venv\Scripts\python.exe -m scripts.verify_evaluation_api
```

The integration check uses a temporary SQLite file, a test user and the real FastAPI lifecycle with the local encoder. It runs 12 interviews across both subjects and checks correct, partial and incorrect examples for each of the 32 questions, including repeat completion, reload and the history endpoint. It requires the cached model. The faster unit tests use isolated fixtures.

From frontend, run the following.

```powershell
npm.cmd run lint
node --test tests/*.test.js
npm.cmd run build
```
