// Runs the built webview engine in jsdom against markup shaped like Claude Code's panel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

// jsdom can't compute ::before styles; the engine handles that, so keep the output quiet
const quiet = new VirtualConsole();

const engine = fs.readFileSync(new URL('../dist/webview.js', import.meta.url), 'utf8');

async function run(html: string, mode = 'auto', extra: Record<string, unknown> = {}) {
    const dom = new JSDOM(`<!DOCTYPE html><html><head></head><body>${html}</body></html>`, { runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: quiet });
    dom.window.eval(`window.__CCRTL_CONFIG__ = ${JSON.stringify({ mode, ...extra })};`);
    dom.window.eval(engine);
    await new Promise(r => setTimeout(r, 50));
    return dom.window.document;
}

const tick = () => new Promise(r => setTimeout(r, 60));

test('markdown blocks, lists and tables get their direction; code stays ltr', async () => {
    const doc = await run(`
      <span class="root_abc">
        <h2>Tailwind בתחילת כותרת</h2>
        <p>Claude Code הוא כלי שעובד מתוך העורך</p>
        <p>This paragraph is English.</p>
        <ol>\n<li>מעדכנים את הקובץ</li>\n<li><code>npm install</code> מתקין חבילות</li>\n</ol>
        <table>\n<thead>\n<tr><th>מצב</th><th>צבע</th></tr></thead><tbody><tr><td>רגיל</td><td>#2563eb</td></tr></tbody></table>
        <pre><code>npm run dev # הערה</code></pre>
      </span>`);
    const [h2, p1, p2] = [doc.querySelector('h2')!, doc.querySelectorAll('p')[0], doc.querySelectorAll('p')[1]];
    assert.equal(h2.getAttribute('dir'), 'rtl');
    assert.equal(p1.getAttribute('dir'), 'rtl');
    assert.equal(p2.getAttribute('dir'), 'ltr');
    assert.equal(doc.querySelector('ol')!.getAttribute('dir'), 'rtl');
    assert.equal(doc.querySelector('table')!.getAttribute('dir'), 'rtl');
    assert.equal(doc.querySelector('pre')!.getAttribute('dir'), 'ltr');
    assert.ok(doc.getElementById('ccrtl-style'));
});

test('the AskUserQuestion panel flips as a whole; English labels align right', async () => {
    const doc = await run(`
      <div class="permissionRequestContainer_x">
        <div class="permissionRequestContent_x">
          <div class="questionsContainer_x"><div class="questionBlock_x">
            <div class="questionHeader_x"><span class="questionTextLarge_x">איך נראית התצוגה?</span></div>
            <div class="optionsContainer_x">
              <div class="option_x"><div class="optionContent_x"><div class="optionLabel_x">הכול תקין (Recommended)</div></div></div>
              <div class="option_x"><div class="optionContent_x"><div class="optionLabel_x">Other</div></div></div>
            </div>
          </div></div>
        </div>
      </div>`);
    assert.equal(doc.querySelector('.permissionRequestContent_x')!.getAttribute('dir'), 'rtl');
    const other = Array.from(doc.querySelectorAll<HTMLElement>('.optionLabel_x')).find(e => e.textContent === 'Other')!;
    assert.equal(other.getAttribute('dir'), 'ltr');
    assert.ok(other.hasAttribute('data-ccrtl-end'));
});

test('an English question panel is left alone', async () => {
    const doc = await run(`
      <div class="permissionRequestContent_x"><span class="questionTextLarge_x">Which library?</span>
      <div class="optionLabel_x">React</div></div>`);
    assert.equal(doc.querySelector('.permissionRequestContent_x')!.getAttribute('dir'), 'ltr');
    assert.ok(!doc.querySelector('[data-ccrtl-end]'));
});

test('streamed text re-decides its paragraph', async () => {
    const doc = await run(`<span class="root_abc"><p>Hello</p></span>`);
    const p = doc.querySelector('p')!;
    assert.equal(p.getAttribute('dir'), 'ltr');
    p.textContent = 'Hello שלום לכולם, מה שלומכם היום';
    await tick();
    assert.equal(p.getAttribute('dir'), 'rtl');
});

test('the prompt box follows what is typed', async () => {
    const doc = await run(`<div contenteditable="plaintext-only" class="messageInput_x"></div>`);
    const box = doc.querySelector('[contenteditable]') as HTMLElement;
    box.textContent = 'Claude Code הוא כלי מעולה, נכון?';
    await tick();
    assert.equal(box.getAttribute('dir'), 'rtl');
    box.textContent = 'fix the build';
    await tick();
    assert.equal(box.getAttribute('dir'), 'ltr');
    box.textContent = '';
    await tick();
    assert.equal(box.hasAttribute('dir'), false);
});

test('literal \\u200F escapes are removed outside code', async () => {
    const doc = await run(`<p>שלום\\u200F עולם</p><code>keep \\u200F</code>`);
    assert.equal(doc.querySelector('p')!.textContent, 'שלום עולם');
    assert.equal(doc.querySelector('code')!.textContent, 'keep \\u200F');
});

test('mode "off" does nothing', async () => {
    const doc = await run(`<p>שלום עולם</p>`, 'off');
    assert.equal(doc.querySelector('p')!.hasAttribute('dir'), false);
});

test('the header button switches Auto -> RTL -> LTR -> Auto live', async () => {
    const doc = await run(`
      <div class="header_x"><button class="iconButton_x" aria-label="Bookmarks"></button><button class="iconButton_x" aria-label="Session history"></button></div>
      <span class="root_abc"><p>Hello world, this is English</p><p>שלום עולם</p><pre><code>npm i</code></pre></span>
      <div contenteditable="plaintext-only">שלום</div>`);
    const btn = doc.getElementById('ccrtl-toggle') as HTMLButtonElement;
    assert.ok(btn, 'button inserted');
    assert.equal(btn.parentElement!.className, 'header_x');
    assert.equal(btn.nextElementSibling!.getAttribute('aria-label'), 'Bookmarks');
    assert.equal(btn.className, 'iconButton_x');
    assert.equal(btn.textContent, 'Auto');
    const [en, he] = Array.from(doc.querySelectorAll('p'));
    const box = doc.querySelector('[contenteditable]')!;
    assert.equal(en.getAttribute('dir'), 'ltr');
    assert.equal(he.getAttribute('dir'), 'rtl');

    btn.click();
    assert.equal(btn.textContent, 'RTL');
    assert.equal(en.getAttribute('dir'), 'rtl');
    assert.equal(doc.querySelector('pre')!.getAttribute('dir'), 'ltr');

    btn.click();
    assert.equal(btn.textContent, 'LTR');
    assert.equal(en.getAttribute('dir'), 'ltr');
    assert.equal(he.getAttribute('dir'), 'ltr');
    assert.equal(box.getAttribute('dir'), 'ltr');

    btn.click();
    assert.equal(btn.textContent, 'Auto');
    assert.equal(he.getAttribute('dir'), 'rtl');
    assert.equal(box.getAttribute('dir'), 'rtl');
});

test('the button comes back when the header re-renders, and can be hidden', async () => {
    const doc = await run(`<div class="header_x"><button aria-label="New session"></button></div>`);
    const header = doc.querySelector('.header_x')!;
    header.innerHTML = '<button aria-label="New session"></button>';
    await tick();
    assert.ok(doc.getElementById('ccrtl-toggle'));
    const hidden = await run(`<div class="header_x"><button aria-label="New session"></button></div>`, 'auto', { showToggle: false });
    assert.equal(hidden.getElementById('ccrtl-toggle'), null);
});

test('tool rows are never flipped, in any mode', async () => {
    const doc = await run(`
      <div class="header_x"><button aria-label="New session"></button></div>
      <details class="toolUse_x"><summary class="toolSummary_x">Claude's plan <bdi>שינוי צבע הכפתור</bdi></summary></details>
      <span class="root_abc"><p>Plain English paragraph</p></span>`);
    assert.equal(doc.querySelector('summary')!.hasAttribute('dir'), false);
    (doc.getElementById('ccrtl-toggle') as HTMLButtonElement).click();
    assert.equal(doc.querySelector('summary')!.hasAttribute('dir'), false);
    assert.equal(doc.querySelector('p')!.getAttribute('dir'), 'rtl');
});
