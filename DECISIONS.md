# Architecture decisions

## 1. Reuse Astryx components and translate their primitives

Keep the upstream Astryx component as the source of its behavior. The plugin’s job is to translate the primitives that component renders into React Native equivalents. Examples include `span` for inline text, `div` for layout, a text `input` for editable text, and `button` for presses.

When adding support for a component, inspect its upstream implementation first. If it depends on a missing primitive or interaction, implement that translation at the primitive level so other components can reuse it. Avoid creating a separate native implementation of the Astryx component.

A separate implementation gives us two versions of the same behavior. Every upstream fix or API change then requires a compatibility review, and often a matching change and another round of tests. Reusing the upstream implementation keeps that maintenance work focused on the web-to-native translations.

A component-specific native implementation is a rare exception. For example, the [Switch presentation translation](./plugin/controls.jsx) uses React Native’s platform switch for dragging and animation, which upstream implements with browser gesture listeners and DOM measurements. The source transform retains upstream state, change actions, labels, and status messages; it replaces only the input and track presentation. Before taking this approach, identify the behavior that primitive translation would miss and explain why the native control is worth maintaining. Keep the adapter narrow, verify its props, events, and accessibility behavior against upstream Astryx, and revisit those checks when upgrading Astryx.

## 2. Render mobile hosts directly

The plugin must not build or maintain a DOM tree. Use native layout events for measurements, native refs for scrolling and focus, and React state or context for interactions between controls. Upstream refs that expect an HTMLElement stay unattached. Code that needs selectors or browser observers belongs in the web implementation.

The native runtime owns rendering that requires a native component or library. The default spinner uses React Native's ActivityIndicator. The plugin and runtime do not depend on React Strict DOM or a consuming app's components.

Dialogs and drawers use React Native Modal because mobile owns their presentation and back-button handling. Bottom sheets are the exception to section 1: they use `@gorhom/bottom-sheet` inside a React Native Modal with its own gesture root, a custom native presentation rather than a translation of the upstream sheet (scrim over the whole screen, grab bar, drag to close, content-sized height, safe-area bottom inset). Upstream still owns the open state and the content; `purpose` decides whether a drag or a scrim tap may close it. Toasts use the native toast provider and screen reader announcements use AccessibilityInfo. The upstream callers still own their open state and content.

## 3. Link is for text, not complex layout

The native Astryx Link contract supports text and inline typography. Complex children such as stacks, avatars, cards, or compound rows are outside this contract, even if they render successfully on the web. This is a project support boundary, not a restriction of HTML anchors.

Do not add automatic text/layout discovery, switch native host types after mounting, or add a layout mode to Link to accommodate these compositions. Discovering an opaque child component's layout after mounting introduces remounts that can reset state and rerun effects. Keep upstream Link behavior and focus native support on text flow, typography, accessibility, and navigation. Changes to Text conversion must not expand Link's content contract.
