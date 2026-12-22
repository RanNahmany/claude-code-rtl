# RTL for Claude Code

Right-to-left Hebrew, Arabic and Persian in the Claude Code panel of VS Code, with code kept left-to-right.

Works with the current Claude Code extension, including its new look.

![AskUserQuestion in Hebrew, right-to-left](images/question-after.png)

## What it fixes

- **AskUserQuestion**: the whole question window turns right-to-left when the question is in Hebrew, Arabic or Persian. Tabs, option numbers, radio buttons, checkboxes and the selection bar move to the right, and the option preview reads right-to-left.
- **Answers**: every paragraph, heading, list, quote and table gets its own direction, so a Hebrew answer with an English paragraph in the middle shows both correctly.
- **Sentences that start in English**: "Claude Code הוא כלי ש..." is a Hebrew sentence. Plain first-letter detection gets it wrong; this extension looks at the whole sentence.
- **The prompt box** switches direction as you type, and so does the free-text answer of a question.
- **Plan preview**: headings, lists and tables in the plan read right-to-left.
- **Code stays left-to-right**: code blocks, inline code, diffs and the terminal are never flipped.
- Removes `‏`-style escapes that models sometimes print as visible text.

| Before | After |
|---|---|
| ![before](images/question-before.png) | ![after](images/question-after.png) |

![Multi-select question](images/multiselect-after.png)

![Plan preview](images/plan-after.png)

## Modes

Click **RTL Auto** in the status bar, or run **Claude Code RTL: Choose Text Direction Mode**:

- **Auto** (default): each block follows its own text.
- **Always RTL**: every text block is right-to-left; code stays left-to-right.
- **Off**: Claude Code's original panel is restored.

Changing the mode asks you to reload the window.

## Settings

| Setting | Default | |
|---|---|---|
| `claudeCodeRtl.mode` | `auto` | `auto`, `rtl` or `off` |
| `claudeCodeRtl.planPreview` | `true` | Apply RTL to the Plan preview |
| `claudeCodeRtl.textFont` | empty | A font for right-to-left text, for example `Heebo` or `Vazirmatn` (must be installed) |
| `claudeCodeRtl.showStatusBar` | `true` | Show the mode in the status bar |

## How it works

Claude Code doesn't offer a way for other extensions to style its panel, so this extension adds a small script to the installed Claude Code extension: one block at the end of `webview/index.js`, and one in the Plan preview template in `extension.js`. Both sit between markers, and a clean copy of each file is kept next to it.

- When Claude Code updates, the new version is patched automatically and you're asked to reload.
- **Off**, or uninstalling this extension, removes the blocks and leaves Claude Code's files exactly as they were.
- **Claude Code RTL: Repair** removes and re-applies the patch.
- **Claude Code RTL: Show Status** lists every Claude Code version found and whether it's patched.

Direction is decided from the text itself, not from Claude Code's internal class names, so most of it keeps working when Claude Code changes its UI.

## Works with

Tested on VS Code 1.150 (macOS) with Claude Code 2.1.355. It runs wherever Claude Code runs, so it's built to work the same in VS Code-based editors (Cursor, Windsurf and others), on Windows and Linux, and over Remote SSH and WSL.

If you also have another RTL extension for Claude Code installed, disable it, so the two don't patch the same files.

## Not affiliated with Anthropic

This is an independent extension. Claude and Claude Code are trademarks of Anthropic.
