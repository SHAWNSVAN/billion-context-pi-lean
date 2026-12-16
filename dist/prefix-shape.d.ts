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
export declare function stableStringify(value: unknown): string;
export declare function capturePrefixShape(input: {
    system: string;
    tools: ToolLike[];
    blocks: BlockLike[];
}): PrefixShape;
export declare function diffPrefixShape(prev: PrefixShape, cur: PrefixShape): PrefixCause[];
/** Per-session shape memory. In-process only; a restart starts fresh, which
 *  is honest — the first observed turn has no predecessor to diff against. */
export declare class PrefixShapeTracker {
    private sessions;
    observe(sid: string, shape: PrefixShape, at?: number): PrefixCause[];
    report(sid: string): string | null;
}
