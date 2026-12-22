import * as esbuild from 'esbuild';

const production = process.argv.includes('--production');
const watch = process.argv.includes('--watch');

const common = { bundle: true, minify: production, sourcemap: !production, logLevel: 'info' };

const builds = [
    // extension host (Node)
    { ...common, entryPoints: ['src/extension.ts'], outfile: 'dist/extension.js', platform: 'node', format: 'cjs', target: 'node18', external: ['vscode'] },
    { ...common, entryPoints: ['src/uninstall.ts'], outfile: 'dist/uninstall.js', platform: 'node', format: 'cjs', target: 'node18' },
    // the engine injected into Claude Code's webview and Plan preview (browser, no sourcemap: it's inlined)
    { ...common, sourcemap: false, entryPoints: ['src/webview/engine.ts'], outfile: 'dist/webview.js', platform: 'browser', format: 'iife', target: 'chrome114' },
];

if (watch) {
    for (const b of builds) (await esbuild.context(b)).watch();
} else {
    await Promise.all(builds.map(b => esbuild.build(b)));
}
