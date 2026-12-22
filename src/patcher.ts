// Adds the RTL engine to an installed Claude Code extension, and removes it.
//
// Two places are patched, both by appending/inserting a block between markers,
// so removing it restores the file byte for byte:
//   1. webview/index.js — the chat panel's script (always loaded, whatever
//      stylesheet the panel uses). The engine brings its own <style>.
//   2. extension.js — the Plan preview's HTML template gets a <script nonce>.
// A pristine copy of each file is kept next to it the first time, as a safety net.

import * as fs from 'fs/promises';
import * as path from 'path';

export const JS_START = '/*__CLAUDE_CODE_RTL_START__*/';
export const JS_END = '/*__CLAUDE_CODE_RTL_END__*/';
export const PLAN_START = '<!--__CLAUDE_CODE_RTL_PLAN_START__-->';
export const PLAN_END = '<!--__CLAUDE_CODE_RTL_PLAN_END__-->';
const BACKUP_SUFFIX = '.claude-code-rtl.orig';
const PLAN_ANCHOR = '<div id="content"></div>';

/** Markers left by the older "Claude Code RTL Support" extension (yechielby). */
const LEGACY_MARKERS = ['/* RTL Toggle Button - Added by script */', '/* RTL Plan Preview Start */'];

export interface ClaudeInstall {
    dir: string;
    version: string;
    webviewJs: string;
    extensionJs: string | null;
}

export interface PatchOptions {
    mode: 'auto' | 'rtl' | 'off';
    textFont: string;
    planPreview: boolean;
    showToggle: boolean;
    version: string;
}

export interface InstallState {
    install: ClaudeInstall;
    webviewPatched: boolean;
    planPatched: boolean;
    /** the stamp written into the patch: extension version + options hash */
    stamp: string | null;
    legacyPatchFound: boolean;
}

async function exists(p: string): Promise<boolean> {
    try {
        await fs.access(p);
        return true;
    } catch {
        return false;
    }
}

/** All Claude Code installs in an extensions folder (every version present). */
export async function findInstalls(extensionsDir: string): Promise<ClaudeInstall[]> {
    let names: string[];
    try {
        names = await fs.readdir(extensionsDir);
    } catch {
        return [];
    }
    const out: ClaudeInstall[] = [];
    for (const name of names.filter(n => /^anthropic\.claude-code-\d/.test(n)).sort()) {
        const dir = path.join(extensionsDir, name);
        const webviewJs = path.join(dir, 'webview', 'index.js');
        if (!(await exists(webviewJs))) continue;
        const extensionJs = path.join(dir, 'extension.js');
        out.push({
            dir,
            version: (name.match(/^anthropic\.claude-code-(\d[\w.-]*?)(?:-(?:darwin|win32|linux|alpine|web)[\w-]*)?$/) || [])[1] || name,
            webviewJs,
            extensionJs: (await exists(extensionJs)) ? extensionJs : null,
        });
    }
    return out;
}

export function makeStamp(opts: PatchOptions): string {
    return `${opts.version}|${opts.mode}|${opts.textFont}|${opts.planPreview ? 'plan' : 'noplan'}|${opts.showToggle ? 'toggle' : 'notoggle'}`;
}

function readStamp(content: string): string | null {
    const i = content.indexOf(JS_START);
    if (i === -1) return null;
    const m = content.slice(i, i + 400).match(/\/\*stamp:([^*]*)\*\//);
    return m ? m[1] : null;
}

export async function getState(install: ClaudeInstall): Promise<InstallState> {
    const js = await fs.readFile(install.webviewJs, 'utf-8').catch(() => '');
    const ext = install.extensionJs ? await fs.readFile(install.extensionJs, 'utf-8').catch(() => '') : '';
    return {
        install,
        webviewPatched: js.includes(JS_START),
        planPatched: ext.includes(PLAN_START),
        stamp: readStamp(js),
        legacyPatchFound: LEGACY_MARKERS.some(m => js.includes(m) || ext.includes(m)),
    };
}

// ── text transforms (pure, tested) ───────────────────────────────────────

export function stripBetween(content: string, start: string, end: string, leadingNewline = start === JS_START): string {
    let out = content;
    for (;;) {
        const i = out.indexOf(start);
        if (i === -1) return out;
        const j = out.indexOf(end, i);
        if (j === -1) return out;
        let from = i;
        if (leadingNewline && from > 0 && out[from - 1] === '\n') from -= 1;
        out = out.slice(0, from) + out.slice(j + end.length);
    }
}

export function buildWebviewBlock(payload: string, opts: PatchOptions): string {
    const config = JSON.stringify({ mode: opts.mode, textFont: opts.textFont, showToggle: opts.showToggle, version: opts.version });
    return `\n${JS_START}/*stamp:${makeStamp(opts).replace(/\*\//g, '')}*/\n;(function(){try{window.__CCRTL_CONFIG__=${config};\n${payload}\n}catch(e){console.warn('[claude-code-rtl]',e)}})();\n${JS_END}`;
}

export function applyWebview(original: string, payload: string, opts: PatchOptions): string {
    return stripBetween(original, JS_START, JS_END) + buildWebviewBlock(payload, opts);
}

/** Escape a script so it can sit inside a JS template literal and an HTML <script>. */
export function escapeForTemplate(code: string): string {
    return code
        .replace(/\\/g, '\\\\')
        .replace(/`/g, '\\`')
        .replace(/\$\{/g, '\\${')
        .replace(/<\/(script)/gi, '<\\\\/$1');
}

export function applyPlan(original: string, payload: string, opts: PatchOptions): string | null {
    const clean = stripBetween(original, PLAN_START, PLAN_END);
    const anchor = clean.indexOf(PLAN_ANCHOR);
    if (anchor === -1) return null;
    const bodyEnd = clean.indexOf('</body>', anchor);
    if (bodyEnd === -1) return null;
    // the template must be a template literal with a nonce placeholder, as in every version so far
    if (clean.indexOf('{{NONCE}}', anchor) === -1 || clean.indexOf('{{NONCE}}', anchor) > bodyEnd) return null;
    const config = JSON.stringify({ mode: opts.mode, textFont: opts.textFont, showToggle: opts.showToggle, version: opts.version });
    const script = `window.__CCRTL_CONFIG__=${config};\n${payload}`;
    const block = `${PLAN_START}<script nonce="{{NONCE}}">${escapeForTemplate(script)}</script>${PLAN_END}`;
    return clean.slice(0, bodyEnd) + block + clean.slice(bodyEnd);
}

// ── file IO ─────────────────────────────────────────────────────────────

async function atomicWrite(file: string, data: string): Promise<void> {
    const tmp = `${file}.ccrtl-tmp-${process.pid}`;
    try {
        await fs.writeFile(tmp, data, 'utf-8');
        await fs.rename(tmp, file);
    } catch (e) {
        await fs.rm(tmp, { force: true }).catch(() => undefined);
        throw e;
    }
}

/** Every open window runs its own copy of this extension; patch one at a time. */
async function withLock<T>(dir: string, fn: () => Promise<T>): Promise<T> {
    const lock = path.join(dir, '.claude-code-rtl.lock');
    const started = Date.now();
    let handle: fs.FileHandle | undefined;
    for (;;) {
        try {
            handle = await fs.open(lock, 'wx');
            break;
        } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
            const st = await fs.stat(lock).catch(() => null);
            if (st && Date.now() - st.mtimeMs > 30_000) {
                await fs.rm(lock, { force: true }).catch(() => undefined);
                continue;
            }
            if (Date.now() - started > 15_000) break;
            await new Promise(r => setTimeout(r, 100));
        }
    }
    try {
        return await fn();
    } finally {
        if (handle) {
            await handle.close().catch(() => undefined);
            await fs.rm(lock, { force: true }).catch(() => undefined);
        }
    }
}

async function ensureBackup(file: string): Promise<void> {
    const backup = file + BACKUP_SUFFIX;
    if (await exists(backup)) return;
    const content = await fs.readFile(file, 'utf-8');
    // never back up a file that already carries a patch
    const clean = stripBetween(stripBetween(content, JS_START, JS_END), PLAN_START, PLAN_END);
    await fs.writeFile(backup, clean, 'utf-8');
}

export interface PatchResult {
    install: ClaudeInstall;
    changed: boolean;
    planApplied: boolean;
    notes: string[];
}

export async function patch(install: ClaudeInstall, payload: string, opts: PatchOptions): Promise<PatchResult> {
    return withLock(install.dir, async () => {
        const notes: string[] = [];
        let changed = false;
        let planApplied = false;

        const js = await fs.readFile(install.webviewJs, 'utf-8');
        const nextJs = applyWebview(js, payload, opts);
        if (nextJs !== js) {
            await ensureBackup(install.webviewJs);
            // the patch only adds: a shorter result means we read a torn file
            if (nextJs.length < stripBetween(js, JS_START, JS_END).length) throw new Error('webview/index.js looks truncated; left untouched');
            await atomicWrite(install.webviewJs, nextJs);
            changed = true;
        }

        if (install.extensionJs) {
            const ext = await fs.readFile(install.extensionJs, 'utf-8');
            let nextExt: string | null;
            if (opts.planPreview && opts.mode !== 'off') {
                nextExt = applyPlan(ext, payload, opts);
                if (nextExt === null) notes.push('Plan preview template not found in this Claude Code version; skipped.');
            } else {
                nextExt = stripBetween(ext, PLAN_START, PLAN_END);
            }
            if (nextExt !== null && nextExt !== ext) {
                await ensureBackup(install.extensionJs);
                await atomicWrite(install.extensionJs, nextExt);
                changed = true;
            }
            planApplied = !!nextExt && nextExt.includes(PLAN_START);
        }
        return { install, changed, planApplied, notes };
    });
}

export async function unpatch(install: ClaudeInstall): Promise<boolean> {
    return withLock(install.dir, async () => {
        let changed = false;
        for (const [file, start, end] of [
            [install.webviewJs, JS_START, JS_END],
            [install.extensionJs, PLAN_START, PLAN_END],
        ] as const) {
            if (!file) continue;
            const content = await fs.readFile(file, 'utf-8').catch(() => null);
            if (content === null) continue;
            const clean = stripBetween(content, start, end);
            if (clean !== content) {
                await atomicWrite(file, clean);
                changed = true;
            }
            await fs.rm(file + BACKUP_SUFFIX, { force: true }).catch(() => undefined);
        }
        return changed;
    });
}
