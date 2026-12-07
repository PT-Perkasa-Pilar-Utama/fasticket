# 11 — Formatting

## 11.1 Biome Is the Formatter

Run `bun run format` before hand-off. Biome enforces two-space indentation, double quotes, a 100-character line width, and import organization. Do not hand-format around it. **(enforced)**

## 11.2 Import Order

Biome sorts imports. Do not add blank-line groups by hand. **(enforced)**

## 11.3 Markdown

- Metadata header lines end with two trailing spaces.
- No em dash or double dash in prose. Use a colon, comma, or parentheses.
- Fence code blocks with the language tag.
- Tables have a header row and alignment row.
- UI labels and BA messages stay in Indonesian.

## 11.4 Tailwind and CSS

### 11.4.1 Group utility classes

Order classes by layout, spacing, typography, color, then state. Keep one order across the app.

### 11.4.2 Defensive CSS

- Flex children that hold text get `min-width: 0`.
- Grid tracks use `minmax(0, 1fr)` where content can overflow.
- Long words and URLs break or truncate.
- Images use `max-width: 100%`; fixed frames use `object-fit: cover`.
- Variable grids use `auto-fill`.
- Scrollable panels use `overflow: auto` with `scrollbar-gutter: stable` where the scrollbar shifts layout.
- Hover styles sit inside `@media (hover: hover)`.
- Inputs use at least 16px font size so iOS Safari does not zoom.

### 11.4.3 No fixed heights for variable content

Use `min-height` and padding. A fixed height breaks when a title wraps or a translation is longer.

## 11.5 No Manual Exceptions

Do not add `// biome-ignore` without a comment naming the rule and the reason. A suppression without a reason is a review finding.