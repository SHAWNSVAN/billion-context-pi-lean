# Changelog

Only this fork's changes. Earlier history:
[kunkun9527/billion-context-pi-lean](https://github.com/kunkun9527/billion-context-pi-lean/blob/main/CHANGELOG.md).

## Unreleased (1M-window fork)

- feat: verbatim user messages are never folded (full-history provenance hard reject; host-injected custom messages still fold). Ranges hitting user speech are refused whole with a split hint; recommended ranges route around them.
- feat: blocks record verifiedReadings (paths read inside their coverage), rendered next to the summary source line.

- removed: the dedicated cheap summary model (`compressionModelId`, `/acp compact`, panel Summary model). The main model writes summaries itself; an old `compressionModelId` key in acp.json is ignored as unknown. Idle compact is unchanged.
- feat: `compress.minNudgeUsagePct` (default 40%, panel: Nudge floor) — soft growth nudges are not injected below this share of the window; pressure and emergency nudges are unaffected. `0` disables.
- changed defaults for large windows (≥500K): Nudge interval 50K → 150K, Context threshold 75% → 65%, Emergency threshold 95% → 85%, Minimum benefit → 20K, Recent messages 5 → 20, Recent tokens 5K → 50K, minimum compress range 5K → 20K, max summary length 20K → 60K chars. Explicit acp.json values still win; small windows keep upstream defaults.
- docs: README slimmed to upstream chain + personal changes; CONFIGURATION/MAINTENANCE/HANDOFF removed (see upstream).
