# Claude Code RTL Support (Hebrew)

**Right-to-left Hebrew, Arabic and Persian (Farsi) for Claude Code in VS Code.** Answers, AskUserQuestion, the Plan preview and the prompt box read right-to-left, and code stays left-to-right. Built for the current Claude Code extension, including its new look.

[![Version](https://vsmarketplacebadges.dev/version-short/RanNahmany.claude-code-rtl-hebrew.svg?color=D97757&label=Marketplace)](https://marketplace.visualstudio.com/items?itemName=RanNahmany.claude-code-rtl-hebrew)
[![Installs](https://vsmarketplacebadges.dev/installs-short/RanNahmany.claude-code-rtl-hebrew.svg?color=D97757)](https://marketplace.visualstudio.com/items?itemName=RanNahmany.claude-code-rtl-hebrew)
[![Rating](https://vsmarketplacebadges.dev/rating-star/RanNahmany.claude-code-rtl-hebrew.svg?color=D97757)](https://marketplace.visualstudio.com/items?itemName=RanNahmany.claude-code-rtl-hebrew&ssr=false#review-details)

[עברית](#עברית) · [العربية](#العربية) · [فارسی](#فارسی)

![Before and after: an AskUserQuestion window in Hebrew](https://raw.githubusercontent.com/RanNahmany/claude-code-rtl/main/images/demo.gif)

## Install

1. Install **Claude Code RTL Support (Hebrew)** from the Extensions view, or run `ext install RanNahmany.claude-code-rtl-hebrew` in Quick Open (`Ctrl+P` / `Cmd+P`).
2. Click **Reload Window** when it asks.

That's it. There is nothing to configure.

## What it fixes

- **AskUserQuestion in Hebrew, Arabic or Persian.** The whole question window turns right-to-left: tabs, option numbers, radio buttons, checkboxes and the selection bar move to the right, and the option preview reads right-to-left. English options in a Hebrew question line up on the right too.
- **Sentences that start in English.** "Claude Code הוא כלי ש..." is a Hebrew sentence. Simple first-letter detection shows it left-to-right; this extension reads the whole sentence. `inline code`, file paths and links don't change the direction.
- **Answers.** Every paragraph, heading, list, quote and table gets its own direction. A Hebrew answer with an English paragraph in the middle shows both correctly. Numbered lists keep their numbers next to the text.
- **The prompt box** switches direction while you type, and so does the free-text "Other" answer in a question.
- **Plan preview.** Headings, lists and tables in the plan read right-to-left, and tables sit on the right.
- **Code stays left-to-right.** Code blocks, inline code, diffs and the terminal are never flipped.
- Removes `\u200F`-style escapes that models sometimes print as visible text.

| Before | After |
|---|---|
| ![AskUserQuestion before](https://raw.githubusercontent.com/RanNahmany/claude-code-rtl/main/images/question-before.png) | ![AskUserQuestion after](https://raw.githubusercontent.com/RanNahmany/claude-code-rtl/main/images/question-after.png) |

**Multi-select question**

![Multi-select AskUserQuestion in Hebrew](https://raw.githubusercontent.com/RanNahmany/claude-code-rtl/main/images/multiselect-after.png)

**Plan preview**

![Plan preview in Hebrew](https://raw.githubusercontent.com/RanNahmany/claude-code-rtl/main/images/plan-after.png)

**An answer with a table, code and lists**

![Hebrew answer with a table, code blocks and lists](https://raw.githubusercontent.com/RanNahmany/claude-code-rtl/main/images/answer-after.png)

## Switch direction from the Claude Code panel

A **⇄ Auto** button sits in the Claude Code panel's header, next to the session buttons. Click it to switch the open panel between:

- **Auto**: each paragraph follows its own text
- **RTL**: everything right-to-left
- **LTR**: everything left-to-right

It changes the panel right away, with no reload. Code always stays left-to-right, and Claude Code's own tool rows keep their layout. Turn the button off with `claudeCodeRtl.showToggle`.

## Default mode

Click **RTL Auto** in the status bar, or run **Claude Code RTL: Choose Text Direction Mode** from the Command Palette:

- **Auto** (default): each block follows its own text.
- **Always RTL**: every text block is right-to-left; code stays left-to-right.
- **Off**: Claude Code's original panel is restored.

## Settings

| Setting | Default | |
|---|---|---|
| `claudeCodeRtl.mode` | `auto` | `auto`, `rtl` or `off` |
| `claudeCodeRtl.planPreview` | `true` | Apply RTL to the Plan preview |
| `claudeCodeRtl.textFont` | empty | A font for right-to-left text, for example `Heebo`, `Rubik`, `Vazirmatn` or `Noto Naskh Arabic` (must be installed) |
| `claudeCodeRtl.showToggle` | `true` | Show the Auto / RTL / LTR button in the panel's header |
| `claudeCodeRtl.showStatusBar` | `true` | Show the mode in the status bar |

## FAQ

**Hebrew or Arabic text in Claude Code shows backwards or aligned to the left. Will this fix it?**
Yes. That is exactly what it does, in the chat, in AskUserQuestion, in the Plan preview and in the prompt box.

**Does Claude Code already support RTL on its own?**
Partly. Recent versions give some answer paragraphs a direction, but the AskUserQuestion window, its preview, the prompt box and sentences that start with an English word are still left-to-right. This extension covers all of them.

**My old RTL extension stopped working after a Claude Code update.**
Claude Code's new look loads a different stylesheet, so extensions that only patch `index.css` no longer have any effect. This one doesn't depend on that file. Disable the old extension, so the two don't patch the same files.

**What happens when Claude Code updates?**
The new version is patched automatically, and you're asked to reload the window.

**How do I remove it?**
Choose **Off**, or uninstall the extension. Either one leaves Claude Code's files exactly as they were.

## How it works

Claude Code doesn't let other extensions style its panel, so this extension adds a small script to the installed Claude Code extension: one block at the end of `webview/index.js`, and one in the Plan preview template in `extension.js`. Both sit between markers, and a clean copy of each file is kept next to it.

The direction of each block is decided from its text, not from Claude Code's internal class names, so most of it keeps working when Claude Code changes its UI.

- **Claude Code RTL: Repair** removes and re-applies the patch.
- **Claude Code RTL: Show Status** lists every Claude Code version found and whether it's patched.

## Compatibility

Tested on VS Code 1.150 (macOS) with Claude Code 2.1.355, new look. It runs wherever Claude Code runs, so it's built to work the same in VS Code-based editors such as Cursor and Windsurf, on Windows and Linux, and over Remote SSH and WSL.

---

<div dir="rtl">

## עברית

**תמיכה מלאה בעברית מימין לשמאל ב-Claude Code בתוך VS Code.** התשובות, חלונות השאלות (AskUserQuestion), תצוגת ה-Plan ותיבת הכתיבה מוצגים מימין לשמאל, והקוד נשאר משמאל לימין. עובד עם הגרסה העדכנית של Claude Code, כולל העיצוב החדש (new look).

### התקנה

1. מתקינים את **Claude Code RTL Support (Hebrew)** מחלון התוספים של VS Code.
2. לוחצים **Reload Window** כשהתוסף מבקש.

אין שום דבר להגדיר.

### מה זה מתקן

- **חלון השאלות של Claude (AskUserQuestion) בעברית.** כל החלון מתהפך: הלשוניות, המספרים, העיגולים ותיבות הסימון עוברים לימין, והתצוגה המקדימה של כל תשובה נקראת מימין לשמאל.
- **משפטים שמתחילים באנגלית.** משפט בעברית שפותח במילה באנגלית, למשל כזה שמתחיל ב-Claude Code, מוצג מימין לשמאל כמו שצריך. קוד, נתיבי קבצים וקישורים בתוך המשפט לא משנים את הכיוון.
- **תשובות.** כל פסקה, כותרת, רשימה, ציטוט וטבלה מקבלים כיוון לפי הטקסט שלהם. המספרים ברשימה ממוספרת נשארים צמודים לטקסט.
- **תיבת הכתיבה** מחליפה כיוון תוך כדי הקלדה, וגם תשובה חופשית ב-Other.
- **תצוגת ה-Plan** מוצגת מימין לשמאל, כולל טבלאות.
- **קוד נשאר משמאל לימין**: בלוקי קוד, קוד בתוך שורה, השוואות קבצים (diff) והטרמינל.

### החלפת כיוון מתוך החלון של Claude Code

בשורה העליונה של החלון, ליד כפתורי השיחה, יש כפתור **⇄ Auto**. כל לחיצה מחליפה את הכיוון של החלון הפתוח, מיד ובלי טעינה מחדש:

- **Auto**: כל פסקה לפי הטקסט שלה
- **RTL**: הכול מימין לשמאל
- **LTR**: הכול משמאל לימין

קוד נשאר תמיד משמאל לימין.

### ברירת המחדל

לוחצים על **RTL Auto** בשורת הסטטוס: **Auto** (כל קטע לפי הטקסט שלו), **Always RTL** (הכול מימין לשמאל חוץ מקוד) או **Off** (Claude Code חוזר למקור).

### שאלות נפוצות

**העברית ב-Claude Code מוצגת הפוך או מיושרת לשמאל. זה יעזור?**
כן. זה בדיוק מה שהתוסף מתקן, בצ'אט, בחלון השאלות, ב-Plan ובתיבת הכתיבה.

**התוסף הישן שלי ל-RTL הפסיק לעבוד אחרי עדכון של Claude Code.**
העיצוב החדש של Claude Code טוען קובץ עיצוב אחר, ולכן תוספים שמשנים רק את `index.css` כבר לא משפיעים. התוסף הזה לא תלוי בקובץ הזה. כדאי לכבות את התוסף הישן, כדי ששניהם לא ישנו את אותם קבצים.

**איך מסירים?**
בוחרים **Off** או מסירים את התוסף. בשני המקרים הקבצים של Claude Code חוזרים בדיוק למצבם המקורי.

</div>

---

<div dir="rtl">

## العربية

**دعم كامل للعربية من اليمين إلى اليسار في Claude Code داخل VS Code.** تظهر الإجابات ونافذة الأسئلة (AskUserQuestion) ومعاينة الخطة (Plan) ومربع الكتابة من اليمين إلى اليسار، ويبقى الكود من اليسار إلى اليمين. يعمل مع أحدث إصدار من Claude Code، بما في ذلك التصميم الجديد.

### التثبيت

1. ثبّت **Claude Code RTL Support (Hebrew)** من نافذة الإضافات في VS Code.
2. اضغط **Reload Window** عندما يُطلب منك.

لا حاجة لأي إعداد.

### ماذا يُصلح

- **نافذة أسئلة Claude (AskUserQuestion) بالعربية:** تنقلب النافذة بالكامل، فتنتقل الأرقام وأزرار الاختيار إلى اليمين، وتُقرأ المعاينة من اليمين إلى اليسار.
- **الجمل العربية التي تبدأ بكلمة إنجليزية**، مثل جملة تبدأ بـ Claude Code، تظهر من اليمين إلى اليسار كما يجب.
- **الإجابات:** كل فقرة وعنوان وقائمة وجدول يأخذ اتجاهه حسب نصه.
- **مربع الكتابة** يغيّر اتجاهه أثناء الكتابة.
- **زر ⇄ في أعلى نافذة Claude Code** يبدّل الاتجاه فوراً بين Auto وRTL وLTR.
- **الكود يبقى من اليسار إلى اليمين.**

</div>

---

<div dir="rtl">

## فارسی

**پشتیبانی کامل از فارسی راست به چپ در Claude Code داخل VS Code.** پاسخ‌ها، پنجرهٔ سؤال‌ها (AskUserQuestion)، پیش‌نمایش Plan و کادر نوشتن راست به چپ نمایش داده می‌شوند و کد چپ به راست می‌ماند. با جدیدترین نسخهٔ Claude Code و طراحی جدید آن کار می‌کند. برای فونت فارسی، در تنظیمات `claudeCodeRtl.textFont` مقدار `Vazirmatn` را وارد کنید.

### نصب

1. افزونهٔ **Claude Code RTL Support (Hebrew)** را از بخش Extensions در VS Code نصب کنید.
2. وقتی خواسته شد، روی **Reload Window** کلیک کنید.

### چه چیزی را درست می‌کند

- **پنجرهٔ سؤال‌های Claude (AskUserQuestion) به فارسی:** کل پنجره راست به چپ می‌شود.
- **جمله‌هایی که با یک کلمهٔ انگلیسی شروع می‌شوند** درست نمایش داده می‌شوند.
- **پاسخ‌ها:** هر پاراگراف، عنوان، فهرست و جدول جهت خودش را می‌گیرد.
- **دکمهٔ ⇄ در بالای پنجرهٔ Claude Code** جهت را فوراً بین Auto و RTL و LTR عوض می‌کند.
- **کد همیشه چپ به راست می‌ماند.**

</div>

---

Claude and Claude Code are trademarks of Anthropic. This is an independent extension, not made or endorsed by Anthropic.

[Report a problem](https://github.com/RanNahmany/claude-code-rtl/issues) · [Source code](https://github.com/RanNahmany/claude-code-rtl) · MIT License
