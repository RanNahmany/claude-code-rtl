// Direction detection for mixed Hebrew/Arabic/Persian + English text.
//
// Plain "first strong character" detection fails on the way people actually
// write: "Claude Code הוא כלי ש..." starts with English words but is a Hebrew
// sentence. So a block is RTL when its first strong letter is RTL, or when
// enough of its words are RTL. URLs, paths, emails and `inline code` don't vote.

export type Dir = 'rtl' | 'ltr';

const RTL_RANGES = '\\u0590-\\u05FF\\u0600-\\u06FF\\u0700-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFF';
export const RTL_CHAR = new RegExp(`[${RTL_RANGES}]`);
const RTL_WORD = new RegExp(`[${RTL_RANGES}]+`, 'g');
const LTR_WORD = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]+/g;
const STRONG = new RegExp(`[${RTL_RANGES}]|[A-Za-z\\u00C0-\\u024F\\u0370-\\u03FF\\u0400-\\u04FF]`);

/** Share of RTL words above which a block that starts in English is still RTL. */
export const RTL_WORD_SHARE = 0.2;

/** Remove the parts of a text that are LTR by nature and shouldn't decide its direction. */
export function stripNeutralLtr(text: string): string {
    return text
        .replace(/`[^`]*`/g, ' ')
        .replace(/\b(?:https?|ftp|file|vscode):\/\/\S+/gi, ' ')
        .replace(/\bwww\.\S+/gi, ' ')
        .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')
        // paths and file names: src/app/page.tsx, ./foo, C:\x\y, package.json
        .replace(/(?:[A-Za-z]:)?[\w.~-]*[\\/][\w.~\\/-]+/g, ' ')
        .replace(/\b[\w-]+\.(?:[a-z]{1,5})\b/gi, ' ');
}

export function hasRtl(text: string | null | undefined): boolean {
    return !!text && RTL_CHAR.test(text);
}

/**
 * Direction of a block of text, or null when it has no letters at all
 * (numbers, emoji, punctuation), so the caller can leave it alone.
 */
export function detectDir(text: string | null | undefined): Dir | null {
    if (!text) return null;
    const clean = stripNeutralLtr(text);
    const rtlWords = (clean.match(RTL_WORD) || []).length;
    const ltrWords = (clean.match(LTR_WORD) || []).length;
    if (rtlWords === 0) {
        if (ltrWords > 0) return 'ltr';
        // only code / URLs / paths: fall back to the raw text
        return hasRtl(text) ? 'rtl' : /[A-Za-z]/.test(text) ? 'ltr' : null;
    }
    const first = clean.match(STRONG);
    if (first && RTL_CHAR.test(first[0])) return 'rtl';
    return rtlWords / (rtlWords + ltrWords) >= RTL_WORD_SHARE ? 'rtl' : 'ltr';
}

/** Literal BiDi escapes ("\u200F") that models sometimes print as text. */
export const LITERAL_BIDI_ESCAPE = /\\u(?:200[EF]|202[A-E]|206[6-9])/g;
