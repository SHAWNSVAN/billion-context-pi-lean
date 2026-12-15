import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { NudgeDecision } from "acp-kernel";
import { type AdapterConfig } from "./config.js";
export declare function createAcpExtension(adapter?: AdapterConfig): ExtensionFactory;
declare const _default: ExtensionFactory;
export default _default;
/** Lean cache-warn: folding rewrites history from the earliest range on,
 * so the next request re-sends everything after it uncached. When the
 * reclaimable total is small against the whole context, that cache cost
 * can exceed the saving — say so in the nudge itself. */
export declare function cacheWarnLine(nudge: NudgeDecision): string | null;
export declare function formatNudgeRecord(nudge: NudgeDecision, emergency: boolean): string;
/** Hard-floor predicate: true when a soft growth-band nudge must be
 *  suppressed because usage is below minNudgeUsagePct. Pressure-band
 *  nudges (usage >= maxContextLimitPct, even if the floor is set higher)
 *  and emergency nudges always pass. */
export declare function isBelowNudgeFloor(nudge: {
    shouldInject?: boolean;
    contextUsage: number;
    breakdown?: {
        emergencyOverride?: number;
    };
} | undefined, maxContextLimitPct: number, minNudgeUsagePct: unknown): boolean;
