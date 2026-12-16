// Prefix-shape cache-miss attribution (Reasonix PrefixShape idea, lean cut).
//
// The kernel cache report splits every miss into new content / compression
// re-pay / residual, and the residual explicitly cannot distinguish upstream
// TTL expiry from a client-side wire rewrite. This module closes that gap:
// each turn it short-hashes the three things that define the request prefix
// (system prompt, active tool set, fold-block state) and diffs against the
// previous turn. A residual miss right after a shape change is a wire
// rewrite with a named cause; a residual miss with no shape change is TTL /
// upstream eviction or plain new content.
//
// Diagnostics only: no prompt text, no new tool, nothing injected. The
// result surfaces solely as extra lines in the existing acp_cache report.
import { createHash } from "node:crypto";

export type PrefixCause = "system" | "tools" | "history";

export interface PrefixShape {
  systemHash: string;
  toolsHash: string;
  historyHash: string;
  toolCount: number;
  activeBlocks: number;
}

export interface ToolLike {
  name: string;
  description?: string;
  parameters?: unknown;
  promptGuidelines?: string[];
}

export interface BlockLike {
  blockId: string;
  active: boolean;
  generation?: unknown;
  summary?: string;
}

const shortHash = (text: string): string =>
  createHash("sha256").update(text).digest("hex").slice(0, 8);

// Key-order-independent serialization: schema objects rebuilt per turn must
// hash identically when nothing actually changed.
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

export function capturePrefixShape(input: {
  system: string;
  tools: ToolLike[];
  blocks: BlockLike[];
}): PrefixShape {
  const tools = [...input.tools]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((t) => stableStringify({
      name: t.name,
      description: t.description ?? "",
      parameters: t.parameters ?? null,
      promptGuidelines: t.promptGuidelines ?? [],
    }))
    .join("\n");
  // Every block counts, active or not: deactivation (decompress, distill,
  // orphan GC) rewrites the sent view just as creation does. Summary text is
  // hashed, not embedded, so a tier re-distillation registers as a change.
  const history = [...input.blocks]
    .sort((a, b) => a.blockId.localeCompare(b.blockId))
    .map((b) => `${b.blockId}:${b.active ? 1 : 0}:${String(b.generation ?? "")}:${shortHash(b.summary ?? "")}`)
    .join("\n");
  return {
    systemHash: shortHash(input.system),
    toolsHash: shortHash(tools),
    historyHash: shortHash(history),
    toolCount: input.tools.length,
    activeBlocks: input.blocks.filter((b) => b.active).length,
  };
}

export function diffPrefixShape(prev: PrefixShape, cur: PrefixShape): PrefixCause[] {
  const causes: PrefixCause[] = [];
  if (prev.systemHash !== cur.systemHash) causes.push("system");
  if (prev.toolsHash !== cur.toolsHash) causes.push("tools");
  if (prev.historyHash !== cur.historyHash) causes.push("history");
  return causes;
}

interface SessionShape {
  shape: PrefixShape;
  turns: number;
  counts: Record<PrefixCause, number>;
  lastChangeAt: number | null;
  lastCauses: PrefixCause[];
}

/** Per-session shape memory. In-process only; a restart starts fresh, which
 *  is honest — the first observed turn has no predecessor to diff against. */
export class PrefixShapeTracker {
  private sessions = new Map<string, SessionShape>();

  observe(sid: string, shape: PrefixShape, at: number = Date.now()): PrefixCause[] {
    const prev = this.sessions.get(sid);
    if (!prev) {
      this.sessions.set(sid, {
        shape,
        turns: 1,
        counts: { system: 0, tools: 0, history: 0 },
        lastChangeAt: null,
        lastCauses: [],
      });
      return [];
    }
    const causes = diffPrefixShape(prev.shape, shape);
    prev.shape = shape;
    prev.turns++;
    if (causes.length > 0) {
      for (const c of causes) prev.counts[c]++;
      prev.lastChangeAt = at;
      prev.lastCauses = causes;
    }
    return causes;
  }

  report(sid: string): string | null {
    const s = this.sessions.get(sid);
    if (!s) return null;
    const { shape } = s;
    const lines = [
      `Prefix shape: turns=${s.turns} system=${shape.systemHash} tools=${shape.toolsHash} (${shape.toolCount} active) history=${shape.historyHash} (${shape.activeBlocks} active blocks)`,
    ];
    if (s.lastChangeAt === null) {
      lines.push("Prefix changes: none observed — residual miss is TTL/upstream eviction or new content, not a wire rewrite.");
    } else {
      const when = new Date(s.lastChangeAt).toISOString().slice(11, 19);
      lines.push(
        `Prefix changes: system×${s.counts.system} tools×${s.counts.tools} history×${s.counts.history}; last ${when} UTC (${s.lastCauses.join("+")}) — residual miss on the turn after a change is that wire rewrite; with no change since, residual is TTL/upstream or new content.`,
      );
    }
    return lines.join("\n");
  }
}
