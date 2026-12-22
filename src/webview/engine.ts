// Runs inside Claude Code's webview (the chat panel) and inside its Plan preview.
//
// It does not depend on Claude Code's CSS-module class names for the basics:
// every text block (paragraph, list item, heading, table cell, and any element
// that holds text directly) gets its direction from its own text, code stays
// left-to-right, and inputs switch direction as you type. Class-name hints are
// used only to flip whole components (the AskUserQuestion / permission panel),
// and the engine still works on text if those names change.

import { detectDir, hasRtl, LITERAL_BIDI_ESCAPE, type Dir } from './detect';

interface Config {
    mode: 'auto' | 'rtl' | 'off';
    textFont: string;
    showToggle: boolean;
    version: string;
}

type Override = 'auto' | 'rtl' | 'ltr';

declare global {
    interface Window {
        __CCRTL_CONFIG__?: Partial<Config>;
        __CCRTL_RUNNING__?: boolean;
    }
}

(function main() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__CCRTL_RUNNING__) return;
    window.__CCRTL_RUNNING__ = true;

    const cfg: Config = { mode: 'auto', textFont: '', showToggle: true, version: '', ...(window.__CCRTL_CONFIG__ || {}) };
    if (cfg.mode === 'off') return;

    // The direction mode of this panel. Starts from the setting; the header button switches it live.
    let override: Override = cfg.mode === 'rtl' ? 'rtl' : 'auto';

    const ATTR = 'data-ccrtl';            // the direction we set: "rtl" | "ltr"
    const ALIGN_ATTR = 'data-ccrtl-align'; // set when the element was hard-aligned left/right
    const INPUT_ATTR = 'data-ccrtl-input';
    const LEAF_ATTR = 'data-ccrtl-leaf';   // flipped by the "element holds text" rule

    // Elements whose content is code or an editor: always LTR, never scanned.
    const CODE_SEL = 'pre, code, kbd, samp, .monaco-editor, .monaco-diff-editor, [class*="codeBlockWrapper_"], [class*="diffEditor"], [class*="terminal"], .katex, math, svg';
    const BLOCK_SEL = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, dt, dd, summary, figcaption, caption';
    const LIST_SEL = 'ul, ol';
    const TABLE_SEL = 'table';
    // Components that should flip as a whole (layout, not only text) when their text is RTL.
    const PANEL_SEL = '[class*="permissionRequestContent_"], [class*="questionsContainer_"], [class*="questionBlock_"], [class*="todoList_"], [class*="answers_"]';
    const PANEL_TEXT_SEL = '[class*="questionTextLarge_"], [class*="questionHeader_"], [class*="optionLabel_"], [class*="optionDescription_"], [class*="navTabLabel_"], [class*="previewCaption_"], [class*="permissionRequestDescription_"], [class*="todoItem_"], [class*="answer"]';
    const INPUT_SEL = '[contenteditable]:not([contenteditable="false"]), textarea, input[type="text"], input[type="search"], input:not([type])';
    const SKIP_SEL = '[data-ccrtl-skip], script, style, noscript, template';
    // Claude Code's own UI rows (tool calls and their timeline). They are layout, not prose: never
    // flipped, in any mode. Claude Code isolates the user text inside them (<bdi>) by itself.
    const TOOL_SEL = '[class*="toolUse_"], [class*="toolSummary_"], [class*="toolCall"], [class*="toolBody"], [class*="toolResult_"], [class*="toolName"]';

    // ── styles ────────────────────────────────────────────────────────────
    const css = `
[${ATTR}="rtl"] { direction: rtl; unicode-bidi: isolate !important; }
[${ATTR}="ltr"] { direction: ltr; unicode-bidi: isolate !important; }
[${ALIGN_ATTR}] { text-align: start !important; }
[data-ccrtl-end] { text-align: right !important; unicode-bidi: isolate !important; }
[${INPUT_ATTR}][dir] { unicode-bidi: isolate !important; text-align: start !important; }
[${INPUT_ATTR}][dir="rtl"] { direction: rtl !important; }
[${INPUT_ATTR}][dir="ltr"] { direction: ltr !important; }
table[${ATTR}="rtl"], [data-ccrtl-wrap] { margin-left: auto !important; margin-right: 0 !important; }
ul[${ATTR}="rtl"], ol[${ATTR}="rtl"] { padding-left: 0 !important; padding-right: var(--ccrtl-list-pad, 1.6em) !important; }
blockquote[${ATTR}="rtl"] { border-left: none !important; border-right: var(--ccrtl-bq-border, 3px solid rgba(128,128,128,.5)) !important; padding-left: 0 !important; padding-right: var(--ccrtl-bq-pad, 12px) !important; }
[${ATTR}="rtl"] :is(${CODE_SEL.split(', ').filter(s => !s.includes('svg') && !s.includes('math')).join(', ')}) { direction: ltr !important; unicode-bidi: isolate !important; }
[${ATTR}="rtl"] :is(pre, [class*="codeBlockWrapper_"]) { text-align: left !important; }
#ccrtl-toggle { width: auto !important; min-width: 0 !important; padding: 0 6px !important; gap: 4px; display: inline-flex !important; align-items: center; font-size: 11px; font-weight: 600; letter-spacing: .02em; font-family: var(--vscode-font-family); white-space: nowrap; }
#ccrtl-toggle[data-state="rtl"], #ccrtl-toggle[data-state="ltr"] { color: var(--app-accent-color, var(--vscode-textLink-foreground)) !important; }
/* AskUserQuestion: the highlight bar and the old look's floated option number */
[${ATTR}="rtl"] [class*="optionHighlighted_"] { background-position: right center !important; }
[${ATTR}="rtl"] [class*="optionHighlighted_"]:not([data-look="new"] *) { box-shadow: inset -2px 0 0 0 var(--app-accent-color, var(--vscode-focusBorder)) !important; }
[${ATTR}="rtl"] [class*="optionLabel_"]:not([data-look="new"] *)::before { float: left !important; margin-left: 0 !important; margin-right: 8px !important; }
${cfg.textFont ? `[${ATTR}="rtl"], [${INPUT_ATTR}][dir="rtl"] { font-family: "${cfg.textFont.replace(/["<>{};]/g, '')}", var(--vscode-font-family), sans-serif !important; }` : ''}
`;

    function installStyle(): void {
        if (document.getElementById('ccrtl-style')) return;
        const style = document.createElement('style');
        style.id = 'ccrtl-style';
        style.textContent = css;
        (document.head || document.documentElement).appendChild(style);
    }

    // ── helpers ───────────────────────────────────────────────────────────
    function inCode(el: Element): boolean {
        return !!el.closest(CODE_SEL);
    }

    function skipped(el: Element): boolean {
        return !!el.closest(SKIP_SEL);
    }

    /** The element's text without code (code doesn't decide direction). */
    function proseText(el: Element): string {
        let out = '';
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
            acceptNode(node) {
                if (node.nodeType === 1) {
                    const e = node as Element;
                    if (e !== el && (e.matches(CODE_SEL) || e.matches(SKIP_SEL))) return NodeFilter.FILTER_REJECT;
                    return NodeFilter.FILTER_SKIP;
                }
                return NodeFilter.FILTER_ACCEPT;
            },
        });
        let n: Node | null;
        while ((n = walker.nextNode())) {
            out += (n as Text).nodeValue;
            if (out.length > 4000) break;
        }
        return out;
    }


    function decideFor(_el: Element, text: string): Dir | null {
        return decide(text);
    }

    function inToolRow(el: Element): boolean {
        return !!el.closest(TOOL_SEL);
    }

    function decide(text: string): Dir | null {
        if (override === 'auto') return detectDir(text);
        // forced: any text with letters gets the forced direction
        return /[^\d\s\p{P}\p{S}]/u.test(text) ? override : null;
    }

    function setDir(el: HTMLElement, dir: Dir | null): void {
        const cur = el.getAttribute(ATTR);
        if (dir === null) {
            if (cur !== null) {
                el.removeAttribute(ATTR);
                if (el.getAttribute('dir') === cur && el.hasAttribute('data-ccrtl-owns-dir')) el.removeAttribute('dir');
                el.removeAttribute('data-ccrtl-owns-dir');
                el.removeAttribute(ALIGN_ATTR);
            }
            return;
        }
        if (cur !== dir) el.setAttribute(ATTR, dir);
        if (el.getAttribute('dir') !== dir) {
            el.setAttribute('dir', dir);
            el.setAttribute('data-ccrtl-owns-dir', '');
        }
        fixAlignment(el, dir);
    }

    /** Elements styled `text-align: left|right` against their direction get `start`. */
    function fixAlignment(el: HTMLElement, dir: Dir): void {
        if (el.hasAttribute(ALIGN_ATTR)) return;
        const align = getComputedStyle(el).textAlign;
        if ((dir === 'rtl' && align === 'left') || (dir === 'ltr' && align === 'right')) {
            el.setAttribute(ALIGN_ATTR, '');
        }
    }

    // ── processing ────────────────────────────────────────────────────────
    function processCode(root: ParentNode): void {
        for (const el of qsa(root, 'pre, [class*="codeBlockWrapper_"]')) {
            if (el.getAttribute('dir') !== 'ltr') el.setAttribute('dir', 'ltr');
        }
    }

    function processBlocks(root: ParentNode): void {
        for (const el of qsa(root, BLOCK_SEL)) {
            if (inCode(el) || skipped(el) || el.closest(INPUT_SEL)) continue;
            if (inToolRow(el)) {
                setDir(el, null);
                continue;
            }
            setDir(el, decideFor(el, proseText(el)));
        }
        for (const el of qsa(root, LIST_SEL)) {
            if (inCode(el) || skipped(el) || el.closest(INPUT_SEL)) continue;
            // a list follows its items: the first item with letters decides
            let dir: Dir | null = null;
            for (const li of Array.from(el.children)) {
                dir = decide(proseText(li));
                if (dir) break;
            }
            setDir(el, dir);
        }
        for (const el of qsa(root, TABLE_SEL)) {
            if (inCode(el) || skipped(el)) continue;
            const head = el.querySelector('th, td');
            const dir = decide(head ? proseText(head) : proseText(el));
            setDir(el, dir);
            // a shrink-wrapped table box (the Plan preview's .table-box) must move to the right too
            const wrap = el.parentElement;
            if (wrap && wrap.children.length === 1 && !wrap.matches(PANEL_SEL)) {
                if (dir === 'rtl') wrap.setAttribute('data-ccrtl-wrap', '');
                else wrap.removeAttribute('data-ccrtl-wrap');
            }
        }
    }

    /** Any other element that holds text directly (labels, titles, chips, todo items...). */
    function processLeaves(root: ParentNode): void {
        const walker = document.createTreeWalker(root instanceof Document ? root.body || root : (root as Node), NodeFilter.SHOW_TEXT);
        const seen = new Set<Element>();
        let n: Node | null;
        while ((n = walker.nextNode())) {
            const parent = (n as Text).parentElement;
            if (!parent || seen.has(parent)) continue;
            seen.add(parent);
            if (!hasRtl((n as Text).nodeValue)) {
                // an element we flipped earlier whose text is no longer RTL
                if (parent.hasAttribute(LEAF_ATTR) && !hasRtl(proseText(parent))) {
                    parent.removeAttribute(LEAF_ATTR);
                    setDir(parent, null);
                }
                continue;
            }
            if (parent.matches(BLOCK_SEL) || parent.closest(BLOCK_SEL) || inCode(parent) || skipped(parent)) continue;
            if (parent.closest(INPUT_SEL) || inToolRow(parent)) continue;
            const target = blockOf(parent);
            if (!target || target.matches(`${BLOCK_SEL}, ${LIST_SEL}, ${TABLE_SEL}, ${PANEL_SEL}`)) continue;
            const dir = decideFor(target, proseText(target));
            if (dir === 'rtl') target.setAttribute(LEAF_ATTR, '');
            setDir(target, dir);
        }
    }

    /** Nearest ancestor (or self) that is laid out as a block, within a few levels. */
    function blockOf(el: HTMLElement): HTMLElement | null {
        let cur: HTMLElement | null = el;
        for (let i = 0; cur && i < 4; i++) {
            const d = getComputedStyle(cur).display;
            if (d !== 'inline' && d !== 'contents') return cur;
            // an inline span inside a flex/grid parent is laid out as a block item
            const pd = cur.parentElement ? getComputedStyle(cur.parentElement).display : '';
            if (/flex|grid/.test(pd)) return cur;
            cur = cur.parentElement;
        }
        return null;
    }

    /** Flip whole components (layout) when their text is RTL. */
    function processPanels(root: ParentNode): void {
        for (const panel of qsa(root, PANEL_SEL)) {
            if (skipped(panel)) continue;
            // the outermost matching panel decides for the nested ones
            const outer = panel.parentElement?.closest(PANEL_SEL);
            if (outer) continue;
            const texts = Array.from(panel.querySelectorAll(PANEL_TEXT_SEL)).map(e => proseText(e)).join(' ');
            const dir = decide(texts.trim() ? texts : proseText(panel));
            setDir(panel, dir);
            if (dir === 'rtl') mirror(panel);
            else unmirror(panel);
        }
    }

    // ── mirroring physical left/right styles inside a flipped panel ───────
    // Claude Code's components use padding-left, border-left and absolutely
    // positioned ::before numbers. dir="rtl" doesn't move those, so swap them.
    const mirrored = new WeakMap<HTMLElement, string[]>();
    let pseudoSheet: HTMLStyleElement | null = null;
    let pseudoSeq = 0;

    function px(v: string): number {
        const n = parseFloat(v);
        return Number.isFinite(n) ? n : 0;
    }

    function setImportant(el: HTMLElement, props: string[], prop: string, value: string): void {
        el.style.setProperty(prop, value, 'important');
        props.push(prop);
    }

    function mirror(panel: HTMLElement): void {
        for (const el of [panel, ...Array.from(panel.querySelectorAll<HTMLElement>('*'))]) {
            if (mirrored.has(el) || el instanceof SVGElement || inCode(el)) continue;
            // lists and quotes are flipped by the stylesheet
            if (el.matches('ul, ol, blockquote') || el.closest('[class*="previewBody_"] ul, [class*="previewBody_"] ol')) continue;
            const cs = getComputedStyle(el);
            if (cs.direction !== 'rtl') continue;
            const props: string[] = [];
            if (cs.paddingLeft !== cs.paddingRight) {
                setImportant(el, props, 'padding-left', cs.paddingRight);
                setImportant(el, props, 'padding-right', cs.paddingLeft);
            }
            if (cs.borderLeftWidth !== cs.borderRightWidth || cs.borderLeftStyle !== cs.borderRightStyle) {
                const l = [cs.borderLeftWidth, cs.borderLeftStyle, cs.borderLeftColor];
                const r = [cs.borderRightWidth, cs.borderRightStyle, cs.borderRightColor];
                setImportant(el, props, 'border-left', r.join(' '));
                setImportant(el, props, 'border-right', l.join(' '));
            }
            for (const pseudo of ['::before', '::after'] as const) {
                const ps = getComputedStyle(el, pseudo);
                if (ps.content === 'none' || ps.content === 'normal' || ps.position !== 'absolute') continue;
                const left = px(ps.left);
                const right = px(ps.right);
                if (ps.left !== 'auto' && left < right) {
                    const id = String(++pseudoSeq);
                    el.setAttribute('data-ccrtl-m', id);
                    props.push('@pseudo');
                    if (!pseudoSheet) {
                        pseudoSheet = document.createElement('style');
                        pseudoSheet.id = 'ccrtl-mirror';
                        (document.head || document.documentElement).appendChild(pseudoSheet);
                    }
                    pseudoSheet.textContent += `[data-ccrtl-m="${id}"]${pseudo}{left:auto!important;right:${ps.left}!important}\n`;
                }
            }
            mirrored.set(el, props);
        }
    }

    function unmirror(panel: HTMLElement): void {
        for (const el of [panel, ...Array.from(panel.querySelectorAll<HTMLElement>('*'))]) {
            const props = mirrored.get(el);
            if (!props) continue;
            for (const p of props) {
                if (p === '@pseudo') el.removeAttribute('data-ccrtl-m');
                else el.style.removeProperty(p);
            }
            mirrored.delete(el);
        }
    }

    /** English labels inside a right-to-left panel keep their own direction but line up on the right. */
    function alignLtrInRtlPanels(root: ParentNode): void {
        for (const panel of qsa(root, `[${ATTR}="rtl"]`)) {
            if (!panel.matches(PANEL_SEL)) continue;
            for (const el of Array.from(panel.querySelectorAll<HTMLElement>(PANEL_TEXT_SEL))) {
                if (el.closest(BLOCK_SEL) || inCode(el)) continue;
                const text = proseText(el);
                if (hasRtl(text) || !text.trim()) {
                    el.removeAttribute('data-ccrtl-end');
                    continue;
                }
                if (el.getAttribute('dir') !== 'ltr') el.setAttribute('dir', 'ltr');
                el.setAttribute('data-ccrtl-end', '');
            }
        }
    }

    function processInputs(root: ParentNode): void {
        for (const el of qsa(root, INPUT_SEL)) watchInput(el);
    }

    const watchedInputs = new WeakSet<Element>();
    const inputUpdaters = new Set<() => void>();
    function watchInput(el: HTMLElement): void {
        if (watchedInputs.has(el) || inCode(el)) return;
        watchedInputs.add(el);
        el.setAttribute(INPUT_ATTR, '');
        const update = () => {
            const text = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : el.innerText || el.textContent || '';
            const dir = text.trim() ? decide(text) : null;
            if (dir) {
                if (el.getAttribute('dir') !== dir) el.setAttribute('dir', dir);
            } else if (el.hasAttribute('dir')) {
                el.removeAttribute('dir');
            }
        };
        el.addEventListener('input', update);
        el.addEventListener('keyup', update);
        el.addEventListener('paste', () => setTimeout(update, 0));
        new MutationObserver(update).observe(el, { childList: true, subtree: true, characterData: true });
        inputUpdaters.add(() => (el.isConnected ? update() : undefined));
        update();
    }

    /** Remove "‏"-style escapes printed as text outside code. */
    function stripLiteralEscapes(root: ParentNode): void {
        const start = root instanceof Document ? root.body : (root as Node);
        if (!start) return;
        const walker = document.createTreeWalker(start, NodeFilter.SHOW_TEXT);
        let n: Node | null;
        while ((n = walker.nextNode())) {
            const v = (n as Text).nodeValue;
            if (!v || v.indexOf('\\u') === -1) continue;
            const p = (n as Text).parentElement;
            if (!p || inCode(p) || p.closest(INPUT_SEL)) continue;
            const nv = v.replace(LITERAL_BIDI_ESCAPE, '');
            if (nv !== v) (n as Text).nodeValue = nv;
        }
    }

    function qsa(root: ParentNode, sel: string): HTMLElement[] {
        const out = Array.from(root.querySelectorAll<HTMLElement>(sel));
        if (root instanceof HTMLElement && root.matches(sel)) out.unshift(root);
        return out;
    }

    function processAll(root: ParentNode): void {
        processCode(root);
        stripLiteralEscapes(root);
        processBlocks(root);
        processLeaves(root);
        processPanels(root);
        alignLtrInRtlPanels(root instanceof Element ? (root.closest(PANEL_SEL) || root) : root);
        processInputs(root);
    }

    // ── the header button: Auto → RTL → LTR, live, for this panel ────────
    const TOGGLE_ID = 'ccrtl-toggle';
    const NEXT: Record<Override, Override> = { auto: 'rtl', rtl: 'ltr', ltr: 'auto' };
    const LABEL: Record<Override, string> = { auto: 'Auto', rtl: 'RTL', ltr: 'LTR' };
    const HINT: Record<Override, string> = {
        auto: 'each paragraph follows its own text',
        rtl: 'everything right-to-left',
        ltr: 'everything left-to-right',
    };
    const ICON =
        '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M2.5 5h10M10 2.5 12.5 5 10 7.5"/><path d="M13.5 11h-10M6 8.5 3.5 11 6 13.5"/></svg>';

    /** One of Claude Code's own header buttons (Bookmarks / Session history / New session). */
    function headerAnchor(): HTMLElement | null {
        return document.querySelector<HTMLElement>(
            'button[aria-label="Bookmarks"], button[aria-label="Session history"], button[aria-label="New session"]',
        );
    }

    function renderToggle(btn: HTMLElement): void {
        const label = btn.querySelector('span');
        if (label) label.textContent = LABEL[override];
        const text = `Text direction: ${LABEL[override]} (${HINT[override]}). Click for ${LABEL[NEXT[override]]}.`;
        btn.title = text;
        btn.setAttribute('aria-label', text);
        btn.setAttribute('data-state', override);
    }

    function ensureToggle(): void {
        if (!cfg.showToggle) return;
        const anchor = headerAnchor();
        if (!anchor || !anchor.parentElement) return;
        const existing = document.getElementById(TOGGLE_ID);
        if (existing && existing.parentElement === anchor.parentElement) return;
        existing?.remove();
        const btn = document.createElement('button');
        btn.id = TOGGLE_ID;
        btn.type = 'button';
        btn.className = anchor.className; // look like Claude Code's own header buttons
        btn.setAttribute('data-ccrtl-skip', '');
        btn.innerHTML = ICON + '<span></span>';
        btn.addEventListener('click', e => {
            e.preventDefault();
            e.stopPropagation();
            setOverride(NEXT[override]);
        });
        anchor.parentElement.insertBefore(btn, anchor);
        renderToggle(btn);
    }

    function setOverride(next: Override): void {
        override = next;
        const btn = document.getElementById(TOGGLE_ID);
        if (btn) renderToggle(btn);
        try {
            processAll(document);
        } catch (e) {
            console.warn('[claude-code-rtl]', e);
        }
        inputUpdaters.forEach(fn => fn());
    }

    // ── scheduling ────────────────────────────────────────────────────────
    const pending = new Set<Element>();
    let scheduled = false;

    function schedule(el: Element | null): void {
        if (!el) return;
        // process from the nearest block, so a streamed token re-checks its paragraph and list
        const anchor = el.closest(`${LIST_SEL}, ${TABLE_SEL}, blockquote`) || el.closest(BLOCK_SEL) || el;
        pending.add(anchor);
        const panel = el.closest(PANEL_SEL);
        if (panel) pending.add(panel);
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(flush);
    }

    function flush(): void {
        scheduled = false;
        ensureToggle();
        const roots = Array.from(pending);
        pending.clear();
        for (const r of roots) {
            if (!r.isConnected) continue;
            // skip roots contained in another pending root
            if (roots.some(o => o !== r && o.isConnected && o.contains(r))) continue;
            try {
                processAll(r);
            } catch (e) {
                console.warn('[claude-code-rtl]', e);
            }
        }
    }

    function start(): void {
        installStyle();
        processAll(document);
        ensureToggle();
        new MutationObserver(muts => {
            for (const m of muts) {
                if (m.type === 'characterData') {
                    schedule((m.target as Text).parentElement);
                } else if (m.type === 'childList') {
                    schedule(m.target as Element);
                } else if (m.type === 'attributes' && m.attributeName === 'dir') {
                    // someone (React) reset a direction we own
                    const el = m.target as Element;
                    const ours = el.getAttribute(ATTR);
                    if (ours && el.getAttribute('dir') !== ours) schedule(el);
                }
            }
        }).observe(document.documentElement, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['dir'],
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }
})();
