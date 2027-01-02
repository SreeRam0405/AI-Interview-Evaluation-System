"""Reproducible local sensitivity study. Does not train a model or use student data."""
from collections import Counter
import json
import os
import sys
from statistics import median
from time import perf_counter, process_time

from app.evaluation.answer_validator import validate
from app.evaluation.concept_evaluator import State
from app.evaluation.config import COVERAGE_THRESHOLD, MODEL
from app.evaluation.engine import assess, evaluate
from app.evaluation.keyword_matcher import matches
from app.evaluation.model_loader import get_model
from app.evaluation.preprocessing import tokens
from app.evaluation.semantic_similarity import compare
from .evaluation_cases import cases


def peak_mib():
    if os.name != "nt":
        import resource
        scale = 1024**2 if sys.platform == "darwin" else 1024
        return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / scale, 1)
    import ctypes as ct
    from ctypes import wintypes as w

    class Counters(ct.Structure):
        _fields_ = [("cb", w.DWORD), ("faults", w.DWORD), ("peak", ct.c_size_t),
                    ("other", ct.c_size_t * 7)]
    counters = Counters()
    counters.cb = ct.sizeof(counters)
    if ct.windll.psapi.GetProcessMemoryInfo(w.HANDLE(-1), ct.byref(counters), counters.cb):
        return round(counters.peak / 1024**2, 1)
    return None


def metrics(pairs):
    counts = Counter(pairs)
    tp, fp = counts[True, True], counts[False, True]
    fn, tn = counts[True, False], counts[False, False]
    return dict(tp=tp, fp=fp, fn=fn, tn=tn, precision=round(tp/max(1, tp+fp), 4),
                recall=round(tp/max(1, tp+fn), 4), f1=round(2*tp/max(1, 2*tp+fp+fn), 4),
                false_positive_rate=round(fp/max(1, fp+tn), 4),
                false_negative_rate=round(fn/max(1, fn+tp), 4))


def probe(case, thresholds):
    q = case.question
    quality = validate(case.text, q)
    sim = compare(quality.text or case.text, q.reference_answer, tuple(c.description for c in q.concepts))
    i = q.concepts.index(case.focus)
    options = {}
    for threshold in thresholds:
        state = None
        if quality.text:
            result = assess(q, quality, sim, threshold)
            if result.findings:
                state = result.findings[i].state
        options[threshold] = dict(keyword=bool(matches(tokens(case.text), case.focus)),
                                  semantic=bool(sim.matrix[i].max() >= threshold),
                                  hybrid=state == State.COVERED,
                                  contradiction=state == State.CONTRADICTED)
    return options


def summarize(rows, method, threshold):
    return metrics((c.expected, pred[threshold][method]) for c, pred in rows)


def main():
    data = list(cases())
    start = perf_counter()
    get_model()
    load_seconds = perf_counter() - start
    print(f"Loaded offline in {load_seconds:.2f}s", file=sys.stderr, flush=True)
    grid = (.46, .50, .54, .58, .62, .65, .68, .71, .74, .78, .82)
    dev = [(c, probe(c, grid)) for c in data if c.split == "development"]
    methods = ("keyword", "semantic", "hybrid")
    curves = {m: {t: summarize(dev, m, t)["f1"] for t in grid} for m in methods[1:]}
    # Prefer the more conservative threshold for ties. No holdout labels used.
    chosen = {m: max(grid, key=lambda t: (curve[t], t)) for m, curve in curves.items()}
    chosen["keyword"] = grid[0]  # keyword presence is independent of threshold
    print("Development thresholds", chosen, file=sys.stderr, flush=True)
    test = [(c, probe(c, set(chosen.values()))) for c in data if c.split == "holdout"]
    threshold = chosen["hybrid"]
    if threshold != COVERAGE_THRESHOLD:
        print("Development optimum differs from the configured threshold. Review before adopting.",
              file=sys.stderr)
    times = []
    cpu_start = process_time()
    for c, predictions in dev + test:
        if c.kind == "paraphrase_a":
            start = perf_counter()
            result = evaluate(c.question, c.text, threshold=threshold)
            times.append((perf_counter() - start) * 1000)
            covered = any(f.concept == c.focus.name and f.state == State.COVERED
                          for f in result.findings)
            if covered != predictions[threshold]["hybrid"] or result.coverage_threshold != threshold:
                raise RuntimeError(f"Benchmark and evaluation disagree for {c.key}")
    report = {
        "source": "synthetic single-concept probes, no human grades",
        "scope": "Regression only. Rules were revised after inspecting first-run holdout errors.",
        "model_revision": MODEL.revision,
        "development_f1": curves,
        "thresholds": {m: chosen[m] for m in methods[1:]},
        "development": {m: summarize(dev, m, chosen[m]) for m in methods},
        "holdout": {m: summarize(test, m, chosen[m]) for m in methods},
        "holdout_errors": [c.key for c, pred in test if pred[threshold]["hybrid"] != c.expected],
        "contradictions_flagged": {split: sum(pred[threshold]["contradiction"]
                                     for c, pred in rows if c.kind == "contradiction")
                                   for split, rows in (("development", dev), ("holdout", test))},
        "load_seconds": round(load_seconds, 2),
        "warm_cpu_seconds": round(process_time() - cpu_start, 3),
        "warm_n": len(times), "warm_median_ms": round(median(times), 2),
        "warm_p95_ms": round(sorted(times)[int(len(times)*.95)], 2),
        "peak_process_mib": peak_mib(),
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
