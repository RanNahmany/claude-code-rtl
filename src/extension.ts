import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { findInstalls, getState, makeStamp, patch, unpatch, type ClaudeInstall, type PatchOptions } from './patcher';

const CLAUDE_ID = 'anthropic.claude-code';
const SECTION = 'claudeCodeRtl';

let output: vscode.OutputChannel;
let statusItem: vscode.StatusBarItem;
let ctx: vscode.ExtensionContext;
let queue: Promise<boolean> = Promise.resolve(false);

function log(line: string): void {
    output.appendLine(`[${new Date().toLocaleTimeString()}] ${line}`);
}

function options(): PatchOptions {
    const c = vscode.workspace.getConfiguration(SECTION);
    return {
        mode: c.get<'auto' | 'rtl' | 'off'>('mode', 'auto'),
        textFont: (c.get<string>('textFont', '') || '').trim(),
        planPreview: c.get<boolean>('planPreview', true),
        showToggle: c.get<boolean>('showToggle', true),
        version: String(ctx.extension.packageJSON.version),
    };
}

/** The folders where Claude Code may be installed for this IDE (local or remote host). */
function extensionsDirs(): string[] {
    const dirs = new Set<string>();
    const claude = vscode.extensions.getExtension(CLAUDE_ID);
    if (claude) dirs.add(path.dirname(claude.extensionPath));
    // our own folder sits next to Claude Code's in the same extensions dir
    dirs.add(path.dirname(ctx.extensionPath));
    return [...dirs];
}

async function allInstalls(): Promise<ClaudeInstall[]> {
    const out: ClaudeInstall[] = [];
    for (const d of extensionsDirs()) out.push(...(await findInstalls(d)));
    return out;
}

async function payload(): Promise<string> {
    return fs.readFile(path.join(ctx.extensionPath, 'dist', 'webview.js'), 'utf-8');
}

async function promptReload(message: string): Promise<void> {
    const choice = await vscode.window.showInformationMessage(message, 'Reload Window');
    if (choice === 'Reload Window') await vscode.commands.executeCommand('workbench.action.reloadWindow');
}

/** Make every Claude Code install match the current settings. Returns true when files changed. */
function sync(reason: string, opts: { quiet?: boolean } = {}): Promise<boolean> {
    // one sync at a time; a change made while one runs is applied right after it
    queue = queue.catch(() => false).then(() => syncNow(reason, opts));
    return queue;
}

async function syncNow(reason: string, opts: { quiet?: boolean }): Promise<boolean> {
    {
        const o = options();
        const installs = await allInstalls();
        if (installs.length === 0) {
            log(`${reason}: Claude Code is not installed in ${extensionsDirs().join(', ')}`);
            updateStatus('missing');
            return false;
        }
        const code = await payload();
        let changed = false;
        let legacy = false;
        for (const install of installs) {
            try {
                const state = await getState(install);
                legacy ||= state.legacyPatchFound;
                if (o.mode === 'off') {
                    if (state.webviewPatched || state.planPatched) {
                        changed = (await unpatch(install)) || changed;
                        log(`${reason}: removed from Claude Code ${install.version}`);
                    }
                    continue;
                }
                const wantPlan = o.planPreview;
                if (state.webviewPatched && state.stamp === makeStamp(o) && (state.planPatched === wantPlan || !install.extensionJs)) continue;
                const r = await patch(install, code, o);
                r.notes.forEach(n => log(`  ${install.version}: ${n}`));
                if (r.changed) {
                    changed = true;
                    log(`${reason}: patched Claude Code ${install.version} (mode ${o.mode}, plan ${r.planApplied ? 'on' : 'off'})`);
                }
            } catch (e) {
                const err = e as NodeJS.ErrnoException;
                log(`${reason}: failed on Claude Code ${install.version}: ${err.message}`);
                if (err.code === 'EACCES' || err.code === 'EPERM') {
                    vscode.window.showErrorMessage(`Claude Code RTL: no permission to write to ${install.dir}.`);
                }
            }
        }
        updateStatus(o.mode);
        if (legacy && !ctx.globalState.get('legacyWarned')) {
            await ctx.globalState.update('legacyWarned', true);
            const other = vscode.extensions.getExtension('yechielby.claude-code-rtl');
            if (other) {
                vscode.window.showWarningMessage(
                    'Another RTL extension for Claude Code ("Claude Code RTL Support") is installed. Disable it, so the two don\'t patch the same files.',
                    'Show Extension',
                ).then(c => c && vscode.commands.executeCommand('workbench.extensions.search', '@installed yechielby.claude-code-rtl'));
            }
        }
        if (changed && !opts.quiet) {
            await promptReload(
                o.mode === 'off'
                    ? 'Claude Code RTL is off. Reload the window to restore Claude Code\'s original panel.'
                    : 'Claude Code RTL is ready. Reload the window to apply it to the Claude Code panel.',
            );
        }
        return changed;
    }
}

function updateStatus(mode: string): void {
    const show = vscode.workspace.getConfiguration(SECTION).get<boolean>('showStatusBar', true);
    if (!show) {
        statusItem.hide();
        return;
    }
    const labels: Record<string, string> = {
        auto: '$(arrow-swap) RTL Auto',
        rtl: '$(arrow-left) RTL',
        off: '$(circle-slash) RTL Off',
        missing: '$(warning) RTL',
    };
    statusItem.text = labels[mode] || labels.auto;
    statusItem.tooltip =
        mode === 'missing'
            ? 'Claude Code RTL: Claude Code is not installed'
            : 'Claude Code RTL: click to change the direction mode';
    statusItem.show();
}

async function setMode(mode: 'auto' | 'rtl' | 'off'): Promise<void> {
    await vscode.workspace.getConfiguration(SECTION).update('mode', mode, vscode.ConfigurationTarget.Global);
    // onDidChangeConfiguration runs sync
}

async function pickMode(): Promise<void> {
    const cur = options().mode;
    const items: (vscode.QuickPickItem & { mode: 'auto' | 'rtl' | 'off' })[] = [
        { mode: 'auto', label: '$(arrow-swap) Auto', description: 'Each paragraph, list, question and input follows its own text' },
        { mode: 'rtl', label: '$(arrow-left) Always RTL', description: 'Every text block right-to-left; code stays left-to-right' },
        { mode: 'off', label: '$(circle-slash) Off', description: 'Restore Claude Code\'s original panel' },
    ];
    for (const i of items) if (i.mode === cur) i.label += '  ✓';
    const choice = await vscode.window.showQuickPick(items, { placeHolder: 'Claude Code RTL: text direction' });
    if (choice && choice.mode !== cur) await setMode(choice.mode);
}

async function showStatus(): Promise<void> {
    const installs = await allInstalls();
    const o = options();
    output.clear();
    output.appendLine(`Claude Code RTL ${o.version} — mode: ${o.mode}, plan preview: ${o.planPreview ? 'on' : 'off'}${o.textFont ? `, font: ${o.textFont}` : ''}`);
    output.appendLine(`Extensions folders: ${extensionsDirs().join(', ')}`);
    if (installs.length === 0) output.appendLine('Claude Code is not installed.');
    const active = vscode.extensions.getExtension(CLAUDE_ID);
    for (const i of installs) {
        const s = await getState(i);
        const inUse = active && path.resolve(active.extensionPath) === path.resolve(i.dir) ? ' (in use)' : '';
        output.appendLine(
            `  Claude Code ${i.version}${inUse}: panel ${s.webviewPatched ? 'patched' : 'not patched'}, plan ${s.planPatched ? 'patched' : 'not patched'}` +
                (s.stamp && s.stamp !== makeStamp(o) ? ' (outdated, will refresh)' : '') +
                (s.legacyPatchFound ? ' — also patched by "Claude Code RTL Support"' : ''),
        );
    }
    output.show(true);
}

export function activate(context: vscode.ExtensionContext): void {
    ctx = context;
    output = vscode.window.createOutputChannel('Claude Code RTL');
    statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
    statusItem.command = 'claudeCodeRtl.pickMode';
    context.subscriptions.push(output, statusItem);

    context.subscriptions.push(
        vscode.commands.registerCommand('claudeCodeRtl.pickMode', pickMode),
        vscode.commands.registerCommand('claudeCodeRtl.enableAuto', () => setMode('auto')),
        vscode.commands.registerCommand('claudeCodeRtl.enableAlways', () => setMode('rtl')),
        vscode.commands.registerCommand('claudeCodeRtl.disable', () => setMode('off')),
        vscode.commands.registerCommand('claudeCodeRtl.repair', async () => {
            const installs = await allInstalls();
            for (const i of installs) await unpatch(i);
            const changed = await sync('repair', { quiet: true });
            await promptReload(changed ? 'Claude Code RTL was re-applied. Reload the window to see it.' : 'Nothing to repair.');
        }),
        vscode.commands.registerCommand('claudeCodeRtl.status', showStatus),
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration(SECTION)) void sync('settings changed');
        }),
        // Claude Code updated or installed: its new folder has no patch yet
        vscode.extensions.onDidChange(() => void sync('extensions changed')),
    );

    void sync('startup');
}

export function deactivate(): void {
    // Files stay patched on purpose: the patch must survive restarts.
    // Uninstalling runs dist/uninstall.js, which removes it.
}
