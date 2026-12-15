/** Post-fold re-anchor line (lean fork addition, absorbed from the Boring
 *  Harness PostCompact idea): appended at render time to the newest active
 *  block's summary so a model continuing from folded context re-reads the
 *  authoritative files instead of trusting the summary. Render-time only —
 *  the stored block summary is never modified, so re-folding cannot stack
 *  copies, and the rendered text is byte-stable across turns (cache-safe).
 *
 *  Config: `compress.reanchor` in acp.json. Unset = default line,
 *  "" = disabled, any other string = custom line. */

export const DEFAULT_REANCHOR =
  "上下文已折叠。继续前先重读当前 Unit/任务文件并核对 git status；以上摘要只作参考，与文件不一致时以文件为准。";

export function resolveReanchor(value: string | undefined): string | null {
  if (value === undefined) return DEFAULT_REANCHOR;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function appendReanchor(summary: string, reanchor: string): string {
  if (summary.trimEnd().endsWith(reanchor)) return summary;
  return `${summary.trimEnd()}\n${reanchor}`;
}
