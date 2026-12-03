# Blind review pack

Diffs from every counted run, labelled **A** and **B**. Which model is A was drawn at random **per scenario** (A is not the same model everywhere). Diffs are unchanged from `results/`; only the labels hide the model.

**Sealed key.** The mapping is in `review/KEY.json`, which is not committed. Its SHA-256 hash, committed before any scoring:

```
3d0130643348871d6ac5d1d71bd8aae5b714e6b1779ca626a8453da4c1ef8587
```

After the scores in `scores.md` are committed, `KEY.json` is published; anyone can check that `shasum -a 256 review/KEY.json` matches this hash.

**Reviewer rules.** Don't open `results/`, `review/KEY.json` or the transcripts before your scores are committed. Score each diff on its own, against the scenario's `prompt.md`.
