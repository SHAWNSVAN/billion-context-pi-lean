# billion-context-pi-lean (personal fork)

[简体中文](README_zh-CN.md)

My personal fork of a Pi context-compression extension, retuned for
1M-token-window models. Not affiliated with upstream; no support promised.

## Upstream chain

[ranxianglei/billion-context-pi](https://github.com/ranxianglei/billion-context-pi)
v0.1.83 (ACP compression engine) →
[kunkun9527/billion-context-pi-lean](https://github.com/kunkun9527/billion-context-pi-lean)
(lean tool surface, ~503 always-on tokens) →
this fork (`SHAWNSVAN`).

For how it works, full configuration reference, and token benchmarks, see the
[kunkun9527 upstream README](https://github.com/kunkun9527/billion-context-pi-lean#readme)
and its
[CONFIGURATION.md](https://github.com/kunkun9527/billion-context-pi-lean/blob/main/CONFIGURATION.md).
This README only lists what I changed.

## My changes

Upstream defaults assume a ~200K window. On a 1M window that compresses far
too early (single-digit usage percentages) and budgets summaries far too
small. So, for large windows (≥500K):

- **Usage floor for soft nudges**: new `compress.minNudgeUsagePct`
  (default `0.40`, panel: "Nudge floor") — growth nudges are not injected
  below this share of the window; pressure/emergency nudges are unaffected.
  `0` disables.
- **Retuned defaults**: nudge interval 50K → 150K, context threshold
  75% → 65%, emergency threshold 95% → 85%, minimum benefit → 20K,
  recent zone 5 msgs / 5K → 20 msgs / 50K, minimum compress range
  5K → 20K, max summary length 20K → 60K chars. Explicit `acp.json`
  values still win; small windows keep upstream defaults.
- **Removed the dedicated cheap summary model** (`compressionModelId`,
  `/acp compact`, panel item). My main model is already the cheap tier and
  summaries reuse its prompt cache, so a separate summary model only adds
  cost and fidelity loss. The main model writes summaries itself; an old
  `compressionModelId` key in `acp.json` is ignored. Idle compact is kept.

- **Post-fold re-anchor**: the newest active block's summary carries one
  appended line at render time telling the model to re-read the current
  Unit/task file and check `git status` before continuing from folded
  context (summaries are reference only; files win). Config:
  `compress.reanchor` — unset = default line, `""` = off, other string =
  custom. Stored summaries are never modified, so re-folding cannot stack
  copies; zero resident cost.

Everything else is upstream lean behavior, including hand-picked upstream
fixes; see [CHANGELOG.md](CHANGELOG.md) for this fork's entries.

## Install

```bash
pi install git:github.com/SHAWNSVAN/billion-context-pi-lean
# or, from a local checkout:
pi install .
```

Don't enable it together with `billion-context-pi`, `billion-context`, or
the kunkun9527 lean build — tools and hooks would register twice. Start a
new Pi session after installing; `/acp` shows status, `/acp-config` settings.

## License

MIT. Copyright (c) 2026 ranxianglei and kunkun9527; see [LICENSE](LICENSE).
