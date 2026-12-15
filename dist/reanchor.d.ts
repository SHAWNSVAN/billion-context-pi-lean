/** Post-fold re-anchor line (lean fork addition, absorbed from the Boring
 *  Harness PostCompact idea): appended at render time to the newest active
 *  block's summary so a model continuing from folded context re-reads the
 *  authoritative files instead of trusting the summary. Render-time only —
 *  the stored block summary is never modified, so re-folding cannot stack
 *  copies, and the rendered text is byte-stable across turns (cache-safe).
 *
 *  Config: `compress.reanchor` in acp.json. Unset = default line,
 *  "" = disabled, any other string = custom line. */
export declare const DEFAULT_REANCHOR = "\u4E0A\u4E0B\u6587\u5DF2\u6298\u53E0\u3002\u7EE7\u7EED\u524D\u5148\u91CD\u8BFB\u5F53\u524D Unit/\u4EFB\u52A1\u6587\u4EF6\u5E76\u6838\u5BF9 git status\uFF1B\u4EE5\u4E0A\u6458\u8981\u53EA\u4F5C\u53C2\u8003\uFF0C\u4E0E\u6587\u4EF6\u4E0D\u4E00\u81F4\u65F6\u4EE5\u6587\u4EF6\u4E3A\u51C6\u3002";
export declare function resolveReanchor(value: string | undefined): string | null;
export declare function appendReanchor(summary: string, reanchor: string): string;
