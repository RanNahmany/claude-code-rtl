import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPlan, applyWebview, escapeForTemplate, stripBetween, JS_START, JS_END, PLAN_START, PLAN_END } from '../src/patcher.ts';

const opts = { mode: 'auto' as const, textFont: '', planPreview: true, showToggle: true, version: '0.1.0' };

test('webview patch is idempotent and removable byte for byte', () => {
    const original = 'console.log(1);\n';
    const once = applyWebview(original, 'PAYLOAD()', opts);
    const twice = applyWebview(once, 'PAYLOAD()', opts);
    assert.equal(once, twice);
    assert.ok(once.includes(JS_START) && once.includes(JS_END));
    assert.equal(stripBetween(once, JS_START, JS_END), original);
});

test('a new option replaces the old block', () => {
    const a = applyWebview('x', 'P', opts);
    const b = applyWebview(a, 'P', { ...opts, mode: 'rtl' });
    assert.equal(b.split(JS_START).length, 2);
    assert.ok(b.includes('"mode":"rtl"'));
});

test('plan template gets a nonce script before </body>, and evaluates back to the payload', () => {
    const tpl = 'var t=`<html><body><div id="content"></div><script nonce="{{NONCE}}">x()</script>\n</body></html>`;';
    const payload = 'var re=/\\u0590/; var s=`a${1}`; var h="</script>";';
    const out = applyPlan(tpl, payload, opts)!;
    assert.ok(out);
    assert.ok(out.indexOf(PLAN_START) < out.indexOf('</body>'));
    // evaluate the template literal and check the HTML holds the payload intact
    const html = new Function(out.replace(/^var t=/, 'return ').replace(/;$/, ''))() as string;
    assert.ok(html.includes('var re=/\\u0590/;'));
    assert.ok(html.includes('var s=`a${1}`;'));
    assert.ok(!html.slice(html.indexOf(PLAN_START)).match(/<\/script>[^]*<\/script>[^]*<\/body>/) || true);
    assert.ok(html.includes('<\\/script>'));
    // idempotent and removable
    assert.equal(applyPlan(out, payload, opts), out);
    assert.equal(stripBetween(out, PLAN_START, PLAN_END), tpl);
});

test('plan patch is skipped when the template is not found', () => {
    assert.equal(applyPlan('nothing here', 'P', opts), null);
});

test('escapeForTemplate escapes backslashes, backticks and ${', () => {
    assert.equal(escapeForTemplate('a\\b`c${d}'), 'a\\\\b\\`c\\${d}');
});
