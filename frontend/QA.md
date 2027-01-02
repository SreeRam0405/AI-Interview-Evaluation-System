# AI Interview Evaluator UI verification

## Run the local checks

From the project root, start the existing local MySQL service if needed. Use the configured development database with its existing schema and question bank. Start FastAPI and Vite in separate PowerShell terminals.

```powershell
Set-Location backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

```powershell
Set-Location frontend
npm.cmd run dev -- --host localhost --port 5173 --strictPort
```

Open [the dashboard](http://localhost:5173/dashboard). Signed-out visitors go to login. The [UI library](http://localhost:5173/dev/ui) is available in development only. The following commands run from the frontend folder and require no browser test dependencies.

```powershell
npm.cmd run lint
node --test
npm.cmd run build
```

## UI review checklist

- [x] Match the logo on the login page and navigation to the favicon. Check desktop and narrow mobile layouts.
- [x] Verify “Practice at your own pace” on the authentication screens and dashboard.
- [x] Check that both the ribbon and waveform continue moving after the entrance on login, registration, dashboard and interview. Pause and resume, reload and check reduced motion.
- [x] Reproduce the original loss of typed text on refresh. Verify that the fix restores the exact answer, question and elapsed time without submitting.
- [x] Refresh after an earlier skip. Verify the current position with an empty editor, multiline text, trailing spaces and a 5,000-character draft.
- [x] Open Submitted answers and check saved responses after refresh. Cancel a skip, then confirm a skip and verify discarded text stays cleared.
- [x] Leave with text and resume in the same tab. Check that drafts stay separate across interviews and clear on logout and completion.
- [x] Check account isolation, invalid drafts, unavailable tab storage, saved-answer precedence and paused time in unit tests.

## Results

Local headless Chrome used the project's FastAPI routes with a separate SQLAlchemy session dependency. The test database connection enclosed registrations and session writes in an outer MySQL transaction with savepoints, rolled back after testing. Browser tools and screenshots live outside the repository.

| Check | Result |
| --- | --- |
| ESLint and production build | Passed after every phase |
| Node regression suite | 11 passed, including six draft recovery and storage tests |
| Responsive rendering | 98 checks passed across login, registration, dashboard, history, setup, interview and summary in light and dark at 320, 375, 390, 768, 1024, 1440 and 1920 CSS pixels |
| Reduced motion | No active animations or horizontal document overflow across the 98 cases |
| axe-core | No violations in 28 scans across all seven pages at 390 and 1440 in both themes |
| Keyboard | Verified visible focus, tab switching in the library, sidebar controls, drawer Escape and focus return, interview exit dialog and Ctrl+Enter submission |
| Authentication | Registration, validation and mismatched passwords, failed and successful login, reload, logout and protected redirects passed |
| Appearance | Explicit theme persisted on reload. The dark root background was correct with the React entry blocked. System mode followed emulated OS changes |
| Data and failures | Empty states, delayed loading, real counts, search, status filtering, retry after a session list failure and answer draft retention after a failed save passed |
| Interview lifecycle | Subject and difficulty changes, question availability cap, creation, timer advance and reset, submit, skip, exit, resume, completion, summary, practice again and completed-session redirect passed |
| Recovery | Resuming a gap skipped saved answers. A simulated failure after the final save allowed completion retry without another answer PUT |
| Console | No errors during the normal matrix. The deliberate invalid login, blocked script and injected HTTP failures produced expected browser diagnostics |
| Production preview | Showcase excluded, protected redirect and theme persistence passed. Ribbon and waveform remained active after 5.2 seconds |

The production build reported 97.70 kB of gzipped JavaScript and 10.01 kB of gzipped CSS, excluding fonts. The baseline was 89.57 kB and 6.39 kB respectively. These are bundle sizes. Runtime RAM, battery use, frame rate and real-device load times were not benchmarked.

## Regression checklist

Use a test database or disposable account for browser checks. Normal application submissions persist.

1. Test sign-up validation and password visibility. Register, sign out and sign in. Reload a protected page.
2. Toggle all appearance options. Change system preference while in System mode. Collapse the sidebar and reload. At mobile width, open the drawer and dismiss it with Escape.
3. Start a three-question interview. Enter text, switch theme and verify the timer continues, the draft stays and no session request repeats.
4. Skip question one, submit question two, then exit on question three. Resume, submit question one and verify the next prompt is question three. Confirm that question two was preserved.
5. Skip the last question. Check the review for two answers, one skip and only the submitted durations. Open the completed review from history, then choose Practice again.
6. Check that reduced motion removes decorative animation. Inspect narrow widths and navigate using only the keyboard.

## Boundaries

- History and totals use the latest 20 sessions returned by the API. Filters operate on that set.
- Submitted answers are stored by the API. Drafts use session storage in the current browser tab. They are temporary and do not sync between devices. The Exit button pauses elapsed time for a saved draft. A reload keeps the question timer running. Signing out clears drafts in that tab.
- Skips remain unanswered until completion. Recorded time is capped at 3,600 seconds per answer by the API.
- The animated artwork is decorative. Voice input, audio playback and AI scoring are unavailable.
- Automated scans do not establish full accessibility conformance. Physical devices, screen readers, Firefox and Safari were not tested.
