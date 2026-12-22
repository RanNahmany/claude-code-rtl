import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectDir, stripNeutralLtr } from '../src/webview/detect.ts';

test('Hebrew is rtl, English is ltr', () => {
    assert.equal(detectDir('שלום, מה שלומך?'), 'rtl');
    assert.equal(detectDir('Hello, how are you?'), 'ltr');
});

test('a Hebrew sentence that starts with English words is rtl', () => {
    assert.equal(detectDir('Claude Code הוא כלי שעובד ישירות מתוך סביבת הפיתוח'), 'rtl');
    assert.equal(detectDir('React ו-Next.js הם הבסיס של האפליקציה'), 'rtl');
});

test('code, paths and URLs do not decide', () => {
    assert.equal(detectDir('`npm install` מתקין את כל החבילות'), 'rtl');
    assert.equal(detectDir('src/app/page.tsx הוא הקובץ הראשי'), 'rtl');
    assert.equal(detectDir('https://example.com/a/b/c ראו כאן'), 'rtl');
    assert.equal(stripNeutralLtr('see https://x.io/a and src/a.ts').includes('x.io'), false);
});

test('an English paragraph quoting one Hebrew word stays ltr', () => {
    assert.equal(detectDir('The greeting "שלום" is used both for hello and goodbye in everyday speech'), 'ltr');
});

test('no letters means no decision', () => {
    assert.equal(detectDir('123 — 45%'), null);
    assert.equal(detectDir(''), null);
    assert.equal(detectDir('  '), null);
});

test('Arabic and Persian are rtl', () => {
    assert.equal(detectDir('مرحبا بك في Claude Code'), 'rtl');
    assert.equal(detectDir('این یک آزمایش است'), 'rtl');
});

test('labels with an English suffix', () => {
    assert.equal(detectDir('הכול תקין (Recommended)'), 'rtl');
    assert.equal(detectDir('Other'), 'ltr');
});
