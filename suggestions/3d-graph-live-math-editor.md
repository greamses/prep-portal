# 3D Graph: live mathematical editor, labels and presentation mode

## Motivation

The 3D graph should offer the same polished, readable mathematical editing experience as Cartesian Art's 2D equation workflow. During the Santa/reindeer/PrepBot recording, raw source expressions were difficult to follow; the recording needed a separate formatted equation display, scrolling and removal of unrelated controls. These should be native capabilities of the 3D graph, rather than post-production work.

## 1. Live editable mathematical notation

- Replace the plain surface-equation textarea with a math-aware, editable field that renders LaTeX as the learner types. Reuse the established 2D math-field approach where practical. MathJax may render read-only mathematical labels; a math-aware editor is needed for interactive caret and selection.
- Support fractions, radicals, superscripts, subscripts where applicable, Greek symbols (especially `pi`/π), trig functions, parentheses, absolute values, parametric tuples `(x(u,v), y(u,v), z(u,v))`, explicit surfaces and named functions. Include the same experience in parameter/domain fields where formulas are accepted.
- Maintain a reliable round-trip between the formatted expression and the existing parser's canonical expression syntax. Never evaluate unsupported input as arbitrary JavaScript. Preserve existing mathematics, named functions, domains and saved models.
- The rendered mathematics is the actual editing experience, not a second preview below raw syntax. Typing, deleting, selecting, arrow navigation, editing inside a fraction or radical, undo/redo, copy/paste and touch input should work without losing the caret.
- Update the 3D preview as valid equations change, with debouncing where needed. While an expression is incomplete or invalid, retain the last valid surface and show a quiet inline message, rather than deleting geometry or interrupting the typing.
- Keep the active equation visible in the scrollable panel as it grows, wraps, or moves to another card. Auto-scroll only as necessary; do not fight manual scrolling. Keep typing and graph updates responsive in Lite/Auto rendering modes and on mobile.

## 2. Native 3D labels and annotations

- Let learners name individual surfaces, groups and whole models; allow names to be displayed directly in the viewport.
- Add independent text/math annotation objects that can be anchored to a 3D point, a surface or a group. Support free-text names and formatted LaTeX, including coordinates, equations, dimensions and measurements.
- Labels anchored to an object should follow it through rotation, translation, dilation, reflection and group transformations. Where appropriate, dynamic measurements should update with the model.
- Use camera-facing labels that remain readable when orbiting, with configurable size, colour, visibility, anchor/offset and optional leader lines or arrows. Keep the anchor accurate even if the text is offset to avoid overlap.
- Give individual and global toggle controls for annotations, including separate axis/grid labels and object labels. Provide unobtrusive handling of occlusion and overlapping labels, with optional hiding behind other geometry. Do not clutter the graph by default.
- Allow labels to be created, selected, moved, edited and removed from the existing model/equation workflow, supporting a touch-friendly alternative to mouse interactions. Save, restore and duplicate labels together with their associated geometry.
- Use PrepPortal's existing receipt/sticky-note design system, typography and colour palette. Keep the labels legible in both desktop and mobile layouts and the WebGL/Canvas fallback.

## 3. Clean presentation/recording mode

Provide a reversible presentation toggle that hides the site navigation and reset/zoom buttons without removing the equation panel or the 3D viewport. Continue to show formatted equation typing, caret, and scrolling; preserve normal keyboard/touch zoom and orbit interactions. Allow labels to remain visible or be toggled independently. Do not permanently remove the regular editing controls.

## Acceptance checks

1. Type a parametric sphere with trig functions, fractions, powers and π into a blank surface field. Confirm every typed symbol renders immediately and the geometry updates once the expression is valid; no raw LaTeX or parser strings are exposed during normal editing.
2. Edit the middle of a formula and a fraction denominator; undo and redo. Confirm caret position, saved expression and graph stay synchronized. Enter an incomplete expression and verify that the last valid geometry remains.
3. Create an annotation named "Radius", a mathematical label with a coordinate or measurement, and a label with a leader line. Rotate and translate the object; confirm labels follow their anchors and stay legible. Save and reopen; confirm labels and their controls persist.
4. Enter a long series of equations: verify the active field remains visible while scrolling, without jumping, skipping typing or losing focus.
5. Enable/disable presentation mode; verify the equation panel and graph remain accessible, unwanted controls are hidden, and normal editing controls return upon exit.
6. Repeat the essentials on Android and in Lite/Canvas mode; check responsiveness, readable labels, and no regression to existing saved 3D models.

This is a proposal for future implementation, not a request to replace the existing graph engine or redesign the website.
