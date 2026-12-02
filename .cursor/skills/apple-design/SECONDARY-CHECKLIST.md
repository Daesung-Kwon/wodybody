# Secondary review checklist

Summarized from [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill) by Peilin Wu (MIT, commit `ab027f02f51572fcf494cbc182dd26b888a1d2bd`).

Use this after the primary `SKILL.md` (Emil Kowalski's motion and foundations). The primary skill is how an interface should *feel*. This checklist is how to *review* a screen against Apple's Human Interface Guidelines, translated for a React + MUI web app. It does not replace the HIG pages. Cite the upstream file when you quote a guideline, for example `buttons.md › Style`. If no page covers the point, label it as judgment.

WodyBody is a web app, not UIKit. Apply the principles and the foundations (accessibility, color, typography, layout, writing). Do not demand iOS-only chrome such as a system tab bar or a menu bar.

## Principles, in order

From upstream `design-principles.md` (June 2026 wording). A screen that breaks a principle has a bigger problem than any single component rule.

| Principle | Question |
| --- | --- |
| Purpose | What is this screen for, and does every element serve that? |
| Agency | Can people explore, skip, and recover? |
| Responsibility | Are data use and AI intent transparent? |
| Familiarity | Do controls behave the way they look, and stay in the same place? |
| Flexibility | Does it survive phone width, text scaling, keyboard, and both appearances? |
| Simplicity | Has every element earned its place? |
| Craft | Can you defend the spacing, type, color, and alignment? |
| Delight | Is there a feeling, and is it the product's feeling rather than decoration? |

## Five lenses

Severity follows the upstream skill. Critical findings are accessibility failures or conventions that make the screen unusable. High is real friction, poor contrast, or a generic look with no point of view. Medium is a suboptimal pattern. Low is polish.

### 1. Accessibility (Critical)

Distilled from `accessibility.md`, `typography.md`, `color.md`:

- Text scales with the browser. Do not set `maximum-scale=1` or `user-scalable=no`.
- Mobile body text defaults around 17px. Do not go below 15px for text someone must read. Avoid light weights at small sizes.
- Contrast, computed from the hex values: under 18px needs 4.5:1; 18px or bold text needs 3:1. White on `#0284c7` is about 4.1:1 and fails for 16px button labels. White on `#0369a1` is about 5.9:1. White on `#16a34a` is about 3.3:1 and fails; `#15803d` is about 5.0:1.
- Controls default to 44×44px. Spacing between controls matters as much as size.
- Nothing is communicated by color alone. Icon-only buttons have an accessible name.
- Reduced motion, reduced transparency, and increased contrast each have an answer. Motion is never the only carrier of meaning.

### 2. Platform conventions (usually High)

Translated from `tab-bars.md`, `toolbars.md`, `sheets.md`, `sidebars.md`, `materials.md`:

- Top-level navigation switches sections. It does not perform actions. The current section is obvious.
- The primary action of a screen is one button. Secondary actions are quieter.
- A sheet has one short task, an obvious way out, and enough padding that the last control is not cramped against the edge.
- Blur and translucency belong on floating chrome (bars, sheets), not on content cards. Do not stack two translucent layers.
- Light and dark appearances both use semantic colors. Do not hard-code `#1976d2`, `#ffffff`, or a gradient that ignores the theme.

### 3. Visual craft (High or Medium)

Distilled from `color.md`, `typography.md`, `layout.md`, `icons.md`, `motion.md`, plus the upstream craft lens:

- One accent means one thing. Brand color is saved for the primary action and the selected section, not painted on titles, icons, and banners at once.
- Hierarchy comes from size, weight, and space together. Large type gets tighter tracking (about `-0.02em`) and tighter leading. Body stays near `0` to `-0.01em`.
- Group with proximity. A 1px rule is not a substitute for space.
- Icons share one language. Emoji are not the icon set.
- Cards are quiet surfaces: hairline border, little or no shadow, no hover-lift unless the card itself is a control.
- Press feedback is immediate (`:active` scale around `0.98`) and does not add a drop shadow.
- The design needs a point of view. A purple-to-green stat row, a Material gradient header, and a chip for every metadata field read as a 2018 template.
- Spend boldness in one place. Remove one accessory and check that nothing important was lost.

### 4. Interaction (usually Medium)

Distilled from `feedback.md`, `modality.md`, `alerts.md`, `sheets.md`:

- Loading, empty, and error states say what to do next.
- Alerts are rare. A consent or status note is not a system alert.
- Destructive or easy-to-mis-tap actions (skip, logout) are visually distinct and still reversible when the product allows it.
- A dialog does not open on top of another dialog.

### 5. Writing (usually Medium)

Distilled from `writing.md`:

- The button says what happens: "시작하기", "대결방 입장", "저장".
- One language per control. Mixed Korean and English labels on the same bar ("오늘", "History", "Library") are a finding.
- Errors say what went wrong and how to fix it.

## Report shape

Use this when writing a design review. Include only the sections that have content. Summary is required.

```text
## Design review: <screen>

### Summary
Two or three sentences. Rating: Excellent / Good / Needs work / Critical issues.
Name the screen's job and the one thing it will be remembered by, or that it lacks one.

### Critical
### Improvements
Tag each item High, Medium, or Low.
- What, with numbers
- Why, cited
- Fix, in React / MUI terms

### What works
```

Rating: Critical issues if any Critical finding exists. Needs work when several High findings exist. Good when nothing is Critical and at most a couple of High findings remain.

## What this checklist does not include

The upstream repository also covers Liquid Glass misuse, Apple Pay artwork, iPhone Duo, widgets, and a code audit for native frameworks. Those do not apply to this web app unless a screen actually introduces that pattern. Do not restyle WodyBody into a glassmorphism template to satisfy them.
