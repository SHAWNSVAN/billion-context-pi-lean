/**
 * Turn-aligned folding classification (#8432).
 *
 * Turn-aligned mode splits the user channel into two roles:
 *
 *   - **turn anchors** — the user message that STARTS a turn. They join the
 *     soft-protected zone (computeProtectedRefs Rule 4): no recommended
 *     range may span one, and the #3953 truncation is the apply-side
 *     backstop. User text therefore stays verbatim on the wire, and the
 *     summary never has to re-quote it (the nudge says so explicitly).
 *   - **mid-turn appends ("steers")** — user messages the host injects
 *     while the model is still working (opencode's `delivery: "steer"`,
 *     queued prompts that land mid-work, follow-ups typed during a run).
 *     They are carved from fold ranges exactly like protected exchanges
 *     (span-safe: a range may span them, the carve keeps them visible),
 *     and they never act as a fold boundary — the turn they were appended
 *     to owns the boundary.
 *
 * Classification is wire-shape only (the kernel never sees host metadata):
 * the nearest VISIBLE, non-synthetic predecessor message decides.
 *
 *   - predecessor is a tool-call / tool-result / another user message
 *     → the model was still working (or the user chained messages): append.
 *   - predecessor is an assistant / system / reasoning message, or there is
 *     none (session start) → a new turn started: anchor.
 *
 * Skipped as predecessors AND as candidates: summary carriers (SUMMARY_HEADER
 * prefix or summaryOfBlockId), covered (folded) ids, and host-declared
 * injection reminders (virtualToolPathOf, #5109 family) — none of them is
 * work the turn produced.
 *
 * Known heuristic limit: a prompt typed right after an ESC interrupt also
 * follows a tool-result, so it classifies as an append. The consequence is
 * only one lost fold boundary (the message stays visible either way) — never
 * a wrong fold.
 *
 * Protection cap: a user message over TURN_ANCHOR_MAX_TOKENS is neither
 * anchor nor append — it stays foldable, so a pasted log cannot pin an
 * un-reclaimable block of context forever (#8432 point 8). The cap is a
 * kernel constant, not a config knob: it is a memory guard, in the same
 * order of magnitude as absorb.minToolTokens.
 */
import type { Config, CoreMessage } from "./types.js";
/** Protection cap (#8432): user messages larger than this (estimated tokens)
 *  are neither anchors nor steers — they stay foldable like ordinary work. */
export declare const TURN_ANCHOR_MAX_TOKENS = 8000;
export interface TurnClassification {
    /** Raw ids of turn-anchor user messages (soft-zone members). */
    anchors: Set<string>;
    /** Raw ids of mid-turn appends (span-safe carve, never a boundary). */
    steers: Set<string>;
}
/**
 * Classify user-channel messages into turn anchors and mid-turn appends.
 *
 * `covered` is the covered-id set (coveredMessageIds(state)). Callers MUST
 * pass the real set wherever the classification gates a fold (#8434
 * Finding B): a folded assistant predecessor changes the nearest VISIBLE
 * predecessor, so an empty set can classify the first message after a fold
 * differently than the screening side did. The default estimator is the
 * production one (CJK-aware, tokenize.ts): the protection cap must be
 * judged with the same estimator on the advertise and execute sides
 * (#8434 Finding A) — chars/4 underestimates CJK mass and would advertise
 * an oversized message as foldable while the cap check rejects it.
 *
 * Returns empty sets when turnAligned is not enabled (zero behavior change).
 */
export declare function classifyTurnMessages(messages: CoreMessage[], covered: ReadonlySet<string>, config: Pick<Config, "turnAligned" | "messagePathOf">, countTokens?: (text: string) => number): TurnClassification;
//# sourceMappingURL=turn-anchors.d.ts.map