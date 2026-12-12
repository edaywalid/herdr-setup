**Title:** Antigravity usage fails for the whole account when an unused model group has `reset_time: null`

**Version:** ccswap 1.1.1 (macOS)

**What happens**

`ccswap list --json` reports `usageError: "Antigravity returned invalid or unavailable quota data"` and
falls back to `windowsSource: "lastGood"`, so the usage shown can be days old (mine was 5 days old and
showed 8% when the real weekly use was 90%).

**Why**

`agy -p /usage --output-format json` succeeds, but buckets for a model group that hasn't been used in the
current window have no reset time yet:

```text
Gemini Models          | window weekly | remaining_fraction 0.0998 | reset_time 2026-12-12T22:49:08Z
Gemini Models          | window 5h     | remaining_fraction 0.6616 | reset_time 2026-12-11T12:47:41Z
Claude and GPT models  | window weekly | remaining_fraction 1      | reset_time null
Claude and GPT models  | window 5h     | remaining_fraction 1      | reset_time null
```

`parse_usage` in `ccswap/agy.py` requires `isinstance(reset, str)` for every bucket and raises on the
first `null`, which discards the valid Gemini buckets too.

**Suggested fix**

Treat a bucket with `reset_time: null` (and `remaining_fraction == 1`) as an unused window instead of
invalid data: keep it with `resets_at: None` (or skip it), and still validate and return the other buckets.
For example:

```python
if reset is None:
    if fraction != 1:
        raise ValueError
    windows.append({..., "pct": 0.0, "resets_at": None})
    continue
```

**Steps to reproduce**

1. Use only Gemini models in Antigravity during a week.
2. Run `agy -p /usage --output-format json`: the Claude/GPT group shows `reset_time: null`.
3. Run `ccswap list --json`: the agy provider reports the usage error and stale `lastGood` windows.
