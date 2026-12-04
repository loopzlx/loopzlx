## One rule: no hard-coded colours

Every component reads `--primary`, `--bg-base`, `--text-main`, `--glass-border` and friends.
Switching theme just swaps those variables, so Blog gets all eight themes for free.

## What makes it Swiss

- A white ground, black text and a single red accent.
- 1px black rules instead of shadows; zero border radius.
- Inter in tight, heavy headlines.

```css
html.theme-paper .card { border: 1px solid #0a0a0a; border-radius: 0; box-shadow: none; }
```
