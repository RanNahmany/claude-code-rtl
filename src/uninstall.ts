// Runs once VS Code has fully uninstalled the extension ("vscode:uninstall"),
// without the VS Code API. Removes the patch from every Claude Code install we can find.
import * as os from 'os';
import * as path from 'path';
import { findInstalls, unpatch } from './patcher';

const home = os.homedir();
const candidates = [
    process.env.VSCODE_EXTENSIONS,
    ...['.vscode', '.vscode-insiders', '.vscode-oss', '.cursor', '.windsurf', '.kiro', '.antigravity', '.antigravity-ide', '.trae', '.positron'].flatMap(d => [
        path.join(home, d, 'extensions'),
        path.join(home, `${d}-server`, 'extensions'),
    ]),
].filter((d): d is string => !!d);

(async () => {
    for (const dir of new Set(candidates)) {
        for (const install of await findInstalls(dir)) {
            try {
                if (await unpatch(install)) console.log(`claude-code-rtl: restored ${install.dir}`);
            } catch (e) {
                console.error(`claude-code-rtl: could not restore ${install.dir}: ${(e as Error).message}`);
            }
        }
    }
})();
