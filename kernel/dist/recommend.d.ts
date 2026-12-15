/**
 * Recommendation engine — compression protection + recommendation.
 *
 * Clean-room reimplementation of the recommendation algorithm (MIT, ours).
 * These pure functions answer two questions every turn:
 *
 *  1. **Protection** — which messages must NOT be compressed? (protected tools,
 *     recent messages, recent tokens)
 *  2. **Recommendation** — which remaining ranges are actually WORTH compressing?
 *     (growth-aware threshold; suppress nudges when ranges are too small)
 *
 * Called by the `recommend` pipeline node. No side effects, no state mutation.
 */
import type { CompressibleRange, Config, ContextRanges, CoreMessage } from "./types.js";
import type { CompressionState } from "./types.js";
/**
 * Compute the set of protected message refs (mNNNNN) that form the
 * "soft-protected zone" at the tail of the conversation.
 *
 * Combines three rules:
 *   1. Last N messages (`config.preserveRecentMessages`)
 *   2. Last N tokens expanding backward (`config.preserveRecentTokens`)
 *   3. Last visible user message (couples to Rule 1)
 *
 * Then closes the tool-pair gap (#2886): if either half of a (tool-call,
 * tool-result) pair is protected, both are. Without this, `neverPreserveRecentTools`
 * excludes list-matching results from `visible` while their paired call stays
 * protectable, so the zone can hold the call but not its result — the advisory
 * carve keeps the call visible and folds the result, stranding an orphan
 * function_call that strict Responses validators reject (HTTP 400).
 *
 * Only considers visible, non-synthetic, non-pruned messages that have refs.
 */
export declare function computeProtectedRefs(messages: CoreMessage[], state: CompressionState, config: Config, countTokens?: (text: string) => number): Set<string>;
/**
 * Build compressible and protected range groups from the message list.
 *
 * Messages are classified into:
 *   - **compressible**: normal messages outside the protected zone
 *   - **protected**: messages from protected tools (e.g., skill, task)
 *   - **skipped**: covered by blocks, synthetic, or in the protected zone
 *
 * Compressible messages are grouped into contiguous ranges. The protected
 * zone (from `computeProtectedRefs`) splits groups — the unprotected head
 * survives as its own range.
 */
export declare function buildCompressibleRanges(messages: CoreMessage[], state: CompressionState, config: Config, protectedZoneRefs?: Set<string>, countTokens?: (text: string) => number, 
/** #2663: the array class the fold gate judges at apply time (the full
 *  resent log — compress.ts passes input.messages). Turn grouping and
 *  call/result pairing are array-dependent, so integrity withdrawal must be
 *  computed on it; screening on a pruned view withdraws different messages
 *  than apply does. Defaults to `messages` for direct callers. */
integritySource?: CoreMessage[]): ContextRanges;
/** Merge adjacent ranges into batches that clear `minChars` of REAL text —
 *  the same accounting `applyCompression` uses — so a recommended range is
 *  never below the threshold the kernel would atomically reject. Batching by
 *  token estimates (tokens*4) instead broke whenever the host injected a
 *  tokenizer where tokens != chars/4 (CJK-aware estimators are ~1:1, so
 *  tokens*4 overestimated size ~4x and nudge recommended ranges the apply
 *  side then refused). Invariant: EVERY returned batch alone clears
 *  `minChars`. A sub-threshold tail is folded into the preceding batch
 *  (overshoot allowed); if no batch precedes it, nothing is emitted — the
 *  whole remainder is below the gate, so no selection of it can pass and
 *  offering it only yields guaranteed-rejected calls (billion-context #847).
 *
 *  Exception — span-safe gap bridging (production 2026-11-09 mega-turn):
 *  batches accumulate ACROSS a gap the apply side tolerates inside a spanning
 *  fold (`bridgeableGapBefore`: gaps made exclusively of protected-tool
 *  exchanges — carved at apply, filterProtectedToolMessages "Bug 39" — and/or
 *  integrity-withdrawn members — withdrawn again at apply, they stay visible)
 *  instead of closing at it. The per-CALL #847 gate sums chars over every
 *  range in the request, so a bridged span clears the gate that each island
 *  individually missed. Hard gaps (blocks, carriers, media, dead-ref holes,
 *  unrefed messages, soft zone — whose interior hits truncate the fold at the
 *  first protected message, #3953) still close the batch — their spans are
 *  doomed or carve-to-nothing (#498 / #2663). Sub-threshold remnants STILL
 *  emit nothing: the apply gate is per-call, but a lone island below it has
 *  no legal partner to ride with, and advertising it only yields the
 *  guaranteed-rejected call #847 exists to prevent. */
export declare function mergeRangesToThreshold(ranges: CompressibleRange[], minChars: number): CompressibleRange[];
/**
 * #3236: re-screen each merged recommended unit through the SAME judgment
 * applySingleRange executes (projectUnit, unit-projection.ts). A unit that
 * would be rejected wholesale — protected-zone-only span, turn/pair split, or
 * nothing new to fold — is demoted to a gap instead of advertised. Without
 * this, global integrity screening passes turns whose partners sit in ANOTHER
 * advertised unit, and every submission of such a range throws "Range would
 * split N turn(s)" — a permanent advertise/reject loop observed in production
 * (billion-context#3236). No re-merge after filtering: re-merging could
 * resurrect a doomed unit under different groupings and oscillate; a dropped
 * unit simply stops being offered until the geometry changes.
 */
export declare function screenRecommendedUnits(units: CompressibleRange[], source: CoreMessage[], state: CompressionState, config: Config, protectedRefs: Set<string>, 
/** #7791: inherited from createCore's Ports. Omitted = the screen's legacy
 *  `console.warn` leg, so direct callers keep working unchanged. */
warn?: WarnSink, 
/** #8434: the production token estimator, threaded into the shared
 *  projection so the turn-aligned protection cap is judged with the same
 *  estimator apply will use. Omitted = tokenize.ts default. */
countTokens?: (text: string) => number): CompressibleRange[];
export type WarnSink = (message: string) => void;
/** The pre-#7791 console leg, named so guarded files can reference it without
 *  an in-file `console` access (verif/subset-guard.ts treats console as an
 *  environment read; the sink itself is an injected, uninterpreted port). */
export declare const consoleWarnSink: WarnSink;
/** #8016: a FRESH console sink per call. `createCore` without a `warn` port
 *  used to fall back to the module-level `consoleWarnSink` singleton, so every
 *  such core shared ONE screen-drop budget — the counter in `warnScreenDrop`
 *  is keyed by the sink OBJECT, and the singleton is one object for the whole
 *  process. A busy core exhausted the 40 and silently dropped a sibling core's
 *  diagnostics (shadow core, parallel tests, multi-session host). Each core now
 *  gets its own sink, so budgets are per-core. The singleton `consoleWarnSink`
 *  stays for direct callers of `screenRecommendedUnits` that pass no sink (the
 *  documented legacy leg, which keeps its historical shared budget). */
export declare function createConsoleWarnSink(): WarnSink;
export declare function warnScreenDrop(warn: WarnSink, detail: string): void;
//# sourceMappingURL=recommend.d.ts.map