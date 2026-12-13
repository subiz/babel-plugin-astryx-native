import React, {createContext, useContext, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {I18nManager, Linking, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View} from 'react-native';
import {cssLength} from './length.mjs';
import * as SVG from 'react-native-svg';
import {Theme, Typography, HtmlHostContext, RelativeLinkHandler, useStyles, fontStyle, renderImage, textChildren, valueOf} from './runtime';
import {matchesNativeMedia} from './media';
import {ChoiceFieldContext, changeChoice as changeFieldChoice} from './controls';
export {nativeWindow} from './media';

const TableTracks = createContext(null);
const ColumnIndex = createContext(0);
const rootStyle = {};
const ParentStyle = createContext(rootStyle);
const DelegatedControl = createContext(null);
const HorizontalScroll = createContext(null);

const Viewport = createContext(null);
const InText = createContext(false);
const svg = {svg: SVG.Svg, path: SVG.Path, circle: SVG.Circle, rect: SVG.Rect, line: SVG.Line,
  polyline: SVG.Polyline, polygon: SVG.Polygon, g: SVG.G, defs: SVG.Defs, clipPath: SVG.ClipPath,
  linearGradient: SVG.LinearGradient, stop: SVG.Stop, text: SVG.Text, tspan: SVG.TSpan};
const inline = new Set(['span', 'p', 'label', 'a', 'small', 'b', 'strong', 'em', 'time', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const logical = {inlineSize: 'width', blockSize: 'height', minInlineSize: 'minWidth', maxInlineSize: 'maxWidth',
  minBlockSize: 'minHeight', maxBlockSize: 'maxHeight', insetInlineStart: I18nManager.isRTL ? 'right' : 'left', insetInlineEnd: I18nManager.isRTL ? 'left' : 'right',
  insetBlockStart: 'top', insetBlockEnd: 'bottom', marginInline: 'marginHorizontal', marginBlock: 'marginVertical',
  borderBlockStartWidth: 'borderTopWidth', borderBlockStartColor: 'borderTopColor',
  borderBlockEndWidth: 'borderBottomWidth', borderBlockEndColor: 'borderBottomColor'};

const disableable = new Set(['button', 'input', 'select', 'textarea', 'fieldset']);
const simpleSelector = /^([a-z][a-z\d-]*)?((?::disabled|\[[a-z][\w-]*(?:=(?:"[^"]*"|'[^']*'|[^\]"']*))?\])*)$/i;

// Element.matches for one host, read from its own props: a tag, `:disabled` and attribute selectors, comma
// separated (what upstream asks of a pressed control, e.g. `:disabled, [aria-disabled="true"]`). There is no tree,
// so a selector about other elements (descendants, siblings, other pseudo-classes) never matches.
function openHref(href, navigateRelative) {
  if (/^[a-z][a-z\d+.-]*:/i.test(href)) {
    Linking.openURL(href).catch(error => console.warn('Unable to open link', error));
  } else {
    navigateRelative(href);
  }
}

// Astryx's clickable container (ClickableCard, ListItem, Item, SelectableCard, …) on mobile. Upstream finds out from
// the DOM whether a press on the container belongs to a control inside it (`closest`, `instanceof Element`, the text
// selection, the container's ref), none of which exists here, so the press never reached `onClick`. On mobile the
// responder already gives a press to the innermost pressable: a nested button or link takes its own press and the
// container only gets presses on itself. So the container runs the caller's onClick, then opens `href` unless the
// caller prevented it. The hidden interactive element stays for its accessible role only.
export function useClickableContainerProxy({onClick, href, disabled = false}) {
  const navigateRelative = useContext(RelativeLinkHandler);
  const click = event => {
    if (disabled) return;
    onClick?.(event);
    if (event?.defaultPrevented || typeof href !== 'string' || !href.trim()) return;
    if (/^\s*(javascript|data|vbscript):/i.test(href)) return;
    openHref(href.trim(), navigateRelative);
  };
  return {onClick: click, onMouseUp: undefined, onPointerDown: undefined, onPointerDownCapture: undefined};
}

export function useClickableContainer(options) {
  const {onClick, onMouseUp, onPointerDown} = useClickableContainerProxy(options);
  return {onClick, onMouseUp, onPointerDown};
}

export function hostMatches(tag, props, selectors) {
  return String(selectors).split(',').some(selector => {
    const match = simpleSelector.exec(selector.trim());
    if (!match || (!match[1] && !match[2])) return false;
    if (match[1] && match[1].toLowerCase() !== tag) return false;
    for (const [part] of match[2].matchAll(/:disabled|\[[^\]]*\]/g)) {
      if (part === ':disabled') {
        if (!disableable.has(tag) || !props.disabled) return false;
        continue;
      }
      const [, name, quoted] = /^\[([\w-]+)(?:=(.*))?\]$/.exec(part);
      const value = props[name === 'class' ? 'className' : name];
      if (value == null || value === false) return false;
      if (quoted !== undefined && String(value) !== quoted.replace(/^(["'])(.*)\1$/, '$2')) return false;
    }
    return true;
  });
}

function nativeStyleValue(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
  let value = nativeStyleValue(raw.default);
  for (const [condition, alternate] of Object.entries(raw)) {
    if (condition.startsWith('@media') && matchesNativeMedia(condition)) {
      const resolved = nativeStyleValue(alternate);
      if (resolved !== undefined) value = resolved;
    }
  }
  return value;
}

function nativeStyle(source, parentStyle) {
  const result = {};
  for (const [key, raw] of Object.entries(source ?? {})) {
    let value = nativeStyleValue(raw);
    if (value === 'inherit') value = parentStyle[key];
    if (value != null) result[logical[key] ?? key] = value;
  }
  return result;
}

function sanitize(box, text) {
  for (const [key, value] of Object.entries(box)) {
    if (typeof value !== 'string') continue;
    if (/^(width|height|minWidth|maxWidth|minHeight|maxHeight|flexBasis|padding.*|margin.*|top|bottom|left|right|gap|rowGap|columnGap)$/.test(key)
      && !/^(?:auto|-?[\d.]+%)$/.test(value)) delete box[key];
    if (/^(?:flex|flexGrow|flexShrink|borderRadius|border.*Width|opacity|zIndex)$/.test(key)) {
      if (Number.isFinite(Number(value))) box[key] = Number(value);
      else delete box[key];
    }
    if (key.endsWith('Color') && !/^(?:#|rgb|hsl|transparent$|black$|white$)/i.test(value)) delete box[key];
    if (key === 'transform') delete box[key];
  }
  if (box.position === 'fixed') box.position = 'absolute';
  if (!['absolute', 'relative', 'static'].includes(box.position)) delete box.position;
  if (box.display === 'flex' || box.display === 'inline-flex') box.flexDirection ??= 'row';
  if (box.display !== 'none' && box.display !== 'contents') delete box.display;
  if (typeof text.lineHeight !== 'number' || !Number.isFinite(text.lineHeight)) delete text.lineHeight;
  if (typeof text.fontSize !== 'number') delete text.fontSize;
  if (typeof text.letterSpacing === 'string') {
    const em = /^(-?[\d.]+)em$/.exec(text.letterSpacing);
    if (em) text.letterSpacing = Number(em[1]) * (text.fontSize ?? 16);
    else delete text.letterSpacing;
  }
  if (text.fontWeight != null) text.fontWeight = String(text.fontWeight);
}

export function createHostElement(type, props, ...children) {
  return typeof type === 'string' ? React.createElement(Host, {...props, elementType: type}, ...children)
    : React.createElement(type, props, ...children);
}

export function Host({elementType, ...props}) {
  return typeof elementType === 'string' ? <Element {...props} tag={elementType}/>
    : React.createElement(elementType, props);
}

export function flushSync(fn) { return fn(); }
export function createPortal(children, container, key) {
  return <React.Fragment key={key}>{children}</React.Fragment>;
}

// HTML refs inside upstream components install browser-only listeners and observers.
// Native consumers can request the underlying platform view through nativeRef.
export function SourceHost({elementType, ref, ...props}) {
  return typeof elementType === 'string' ? <Element {...props} tag={elementType}/>
    : React.createElement(elementType, {...props, ref});
}
export function createSourceElement(type, props, ...children) {
  return typeof type === 'string' ? React.createElement(SourceHost, {...props, elementType: type}, ...children)
    : React.createElement(type, props, ...children);
}

function indexedCells(children) {
  let index = 0;
  function cells(items) {
    return React.Children.map(items, child => {
      if (child?.type === React.Fragment) return cells(child.props.children);
      if (!React.isValidElement(child)) return child;
      if (child.type?.Provider === child.type) return React.cloneElement(child, {}, cells(child.props.children));
      const start = index;
      index += Math.max(1, Number(child.props.colSpan) || 1);
      return <ColumnIndex.Provider value={start}>{child}</ColumnIndex.Provider>;
    });
  }
  return cells(children);
}

// A clickable field wrapper focuses its input; it must not hide that input
// behind one accessibility button on iOS.
function containsTextEntry(children) {
  return React.Children.toArray(children).some(child => {
    if (!React.isValidElement(child)) return false;
    const tag = child.props.elementType ?? child.type;
    if (tag === 'textarea' || (tag === 'input' && !['checkbox', 'radio', 'button', 'submit'].includes(child.props.type))) return true;
    return containsTextEntry(child.props.children);
  });
}

function ViewportRoot({props}) {
  const viewport = useWindowDimensions();
  return <Viewport.Provider value={viewport}><NativeElement {...props} viewport={viewport}/></Viewport.Provider>;
}

function Element(props) {
  const viewport = useContext(Viewport);
  return viewport ? <NativeElement {...props} viewport={viewport}/> : <ViewportRoot props={props}/>;
}

function TableColumns({children}) {
  const [columns, setColumns] = useState([]);
  const tracks = useMemo(() => ({columns, setColumns}), [columns]);
  return <TableTracks.Provider value={tracks}>{children}</TableTracks.Provider>;
}

function ChoiceContainer({children, onPress, ...native}) {
  const [control, setControl] = useState(null);
  return <Pressable {...native} disabled={native.disabled || control?.disabled}
    accessibilityRole={control?.role ?? native.accessibilityRole}
    accessibilityState={control ? {disabled: native.disabled || control.disabled, checked: control.checked} : native.accessibilityState}
    onPress={control ? event => onPress(event, control.press) : onPress}>
    <DelegatedControl.Provider value={setControl}>{children}</DelegatedControl.Provider>
  </Pressable>;
}

function ChoiceInput({role, checked, disabled, activate, ...native}) {
  const publishControl = useContext(DelegatedControl);
  const action = useRef(activate);
  useLayoutEffect(() => { action.current = activate; });
  useLayoutEffect(() => {
    if (!publishControl) return;
    publishControl({role, checked, disabled, press: event => action.current(event)});
    return () => publishControl(null);
  }, [publishControl, role, checked, disabled]);
  return <Pressable {...native} disabled={disabled} accessible={publishControl ? false : undefined}/>;
}

function TabPressable({selected, onLayout, ...native}) {
  const reveal = useContext(HorizontalScroll);
  const frame = useRef(null);
  useLayoutEffect(() => {
    if (selected && frame.current) reveal?.(frame.current);
  }, [selected, reveal]);
  return <Pressable {...native} onLayout={event => {
    onLayout?.(event);
    frame.current = event.nativeEvent.layout;
    if (selected) reveal?.(frame.current);
  }}/>;
}

function HorizontalScroller({ref, onLayout, children, ...props}) {
  const scrollRef = useRef(null);
  const offset = useRef(0);
  const [visibleWidth, setVisibleWidth] = useState(0);
  React.useImperativeHandle(ref, () => scrollRef.current);
  const reveal = React.useCallback(({x, width}) => {
    if (!visibleWidth) return;
    const start = offset.current;
    const next = x < start ? x : Math.max(start, x + width - visibleWidth);
    if (next !== start) scrollRef.current?.scrollTo({x: next, animated: false});
  }, [visibleWidth]);
  return <ScrollView {...props} horizontal ref={scrollRef} onLayout={event => {
    onLayout?.(event);
    setVisibleWidth(event.nativeEvent.layout.width);
  }} onScroll={event => { offset.current = event.nativeEvent.contentOffset.x; }} scrollEventThrottle={16}>
    <HorizontalScroll.Provider value={reveal}>{children}</HorizontalScroll.Provider>
  </ScrollView>;
}

// How close to the end (px) a vertical scroll view must be for its end to stay in view when it shrinks.
const NEAR_END = 96;

// A vertical scroll view keeps its end in view when it shrinks (the keyboard opens, a composer in a footer below grows)
// while it was scrolled to or near the end, as a chat does: a browser keeps the offset, which on a phone hides the last
// lines behind the keyboard. Anywhere else the reader's offset is kept.
function VerticalScroller({ref, onLayout, onScroll, onContentSizeChange, ...props}) {
  const scrollRef = useRef(null);
  // Last known scroll offset, viewport height and content height.
  const metrics = useRef({offset: 0, viewport: 0, content: 0});
  React.useImperativeHandle(ref, () => scrollRef.current);
  return <ScrollView {...props} ref={scrollRef} scrollEventThrottle={16} onLayout={event => {
    onLayout?.(event);
    const height = event.nativeEvent.layout.height;
    const {offset, viewport, content} = metrics.current;
    metrics.current.viewport = height;
    if (viewport > 0 && height < viewport && content - offset - viewport <= NEAR_END) {
      scrollRef.current?.scrollToEnd({animated: false});
    }
  }} onScroll={event => {
    onScroll?.(event);
    metrics.current.offset = event.nativeEvent.contentOffset.y;
  }} onContentSizeChange={(width, height) => {
    onContentSizeChange?.(width, height);
    metrics.current.content = height;
  }}/>;
}

// Upstream handlers test the pressed element as a DOM element: Element.matches (DropdownMenu's sheet trigger asks
// ':disabled, [aria-disabled="true"]'), and a row's click (Item: a press in its padding runs its action) asks
// currentTarget.contains(target) and target.closest('button, a, …'). A native press always lands on the innermost
// pressable, so target and currentTarget are that host: it contains itself, `closest` answers for the host alone
// (its tag, simple attribute and :disabled tests), and it has no parentElement. Anything else is not matched. The
// native target stays reachable for its own methods.
function selectorMatches(selector, tag, props, disabled) {
  return selector.split(',').some(part => {
    const test = part.trim();
    if (test === ':disabled') return disabled;
    if (test === ':enabled') return !disabled;
    if (/^[a-z][a-z0-9-]*$/i.test(test)) return test.toLowerCase() === tag;
    const attribute = /^\[([\w-]+)(?:=(["']?)(.*)\2)?\]$/.exec(test);
    if (!attribute) return false;
    const value = props[attribute[1]];
    if (attribute[3] == null) return value != null && value !== false;
    return value != null && String(value) === attribute[3];
  });
}
function matchableTarget(target, tag, props, disabled) {
  if (!target || typeof target !== 'object' || typeof target.matches === 'function') return target;
  const proxy = new Proxy(target, {get(object, key) {
    if (key === 'matches') return selector => selectorMatches(String(selector), tag, props, disabled);
    if (key === 'closest') return selector => selectorMatches(String(selector), tag, props, disabled) ? proxy : null;
    if (key === 'contains') return node => node === proxy || node === object;
    if (key === 'parentElement' || key === 'parentNode') return null;
    const value = Reflect.get(object, key);
    return typeof value === 'function' ? value.bind(object) : value;
  }});
  return proxy;
}

// Whether a host's content is one element and no text of its own. Context providers and fragments pass their
// children through, so a span around <Context value>{'text'}</Context> (Astryx Text's clamp context) still holds text.
function soleElement(children) {
  const items = React.Children.toArray(children).filter(child => typeof child !== 'string' || child.trim() !== '');
  if (items.length !== 1 || !React.isValidElement(items[0])) return false;
  const {type, props} = items[0];
  const passesThrough = type === React.Fragment || type?.$$typeof === Symbol.for('react.context') ||
    type?.$$typeof === Symbol.for('react.provider') || type?.$$typeof === Symbol.for('react.consumer');
  return passesThrough ? soleElement(props.children) : true;
}

// Whether a box paints something a nested Text cannot: a fill, a border or padding (a Token or a chip in a line).
function drawsBox(box) {
  for (const [key, value] of Object.entries(box)) {
    if (value == null || value === 0 || value === '0px') continue;
    if (key.startsWith('padding')) return true;
    if (/^border\w*Width$/.test(key) && box.borderStyle !== 'none') return true;
    if (key === 'backgroundColor' && value !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(value)) return true;
  }
  return false;
}

// Text alone: strings, or one element such as Astryx Link's label (an icon beside it makes two).
// Whether `children` open with an element rather than words (fragments looked into).
function startsWithElement(children) {
  const [first] = React.Children.toArray(children).filter(child => typeof child !== 'boolean' && child != null);
  if (first == null || typeof first === 'string' || typeof first === 'number') return false;
  return first.type === React.Fragment ? startsWithElement(first.props.children) : React.isValidElement(first);
}

function textOnly(children) {
  const items = React.Children.toArray(children);
  return items.every(child => typeof child === 'string' || typeof child === 'number') || soleElement(children);
}

function NativeElement({tag, ref, nativeRef = ref, children, viewport, style, ...props}) {
  const choice = useContext(ChoiceFieldContext);
  const navigateRelative = useContext(RelativeLinkHandler);
  const insideText = useContext(InText);
  const parentStyle = useContext(ParentStyle);
  const flat = nativeStyle(style, parentStyle);
  if (tag === 'a') flat.display ??= 'inline';
  if (flat.insetInline != null) { flat.left ??= flat.insetInline; flat.right ??= flat.insetInline; }
  if (flat.insetBlock != null) { flat.top ??= flat.insetBlock; flat.bottom ??= flat.insetBlock; }
  if (flat.inset != null) {
    for (const edge of ['top', 'right', 'bottom', 'left']) flat[edge] ??= flat.inset;
  }
  if (flat.flexDirection == null && ['flex','inline-flex'].includes(flat.display)) flat.flexDirection = 'row';
  // Line clamps: one line for an ellipsis, -webkit-line-clamp lines for a clamped box.
  const lineClamp = flat.textOverflow === 'ellipsis' ? 1 : Number(flat.WebkitLineClamp) > 0 ? Number(flat.WebkitLineClamp) : undefined;
  delete flat.WebkitLineClamp;
  delete flat.WebkitBoxOrient;
  const {theme, text, box, expansion} = useStyles(flat, children, parentStyle);
  const isFlexContainer = box.display === 'flex' || box.display === 'inline-flex';
  // CSS ignores whitespace-only anonymous flex items. Yoga would otherwise
  // allocate a Text node and an extra gap (or space-between slot) for them.
  if (isFlexContainer) children = React.Children.toArray(children)
    .filter(child => typeof child !== 'string' || child.trim() !== '');
  const units = {rem: 16, em: text.fontSize ?? 16, lh: text.lineHeight || 20,
    cqi: viewport.width / 100, vi: viewport.width / 100, vw: viewport.width / 100,
    vh: viewport.height / 100, dvh: viewport.height / 100};
  for (const [key, value] of Object.entries(flat)) {
    if (/^(?:width|height|minWidth|maxWidth|minHeight|maxHeight|borderRadius|gap|top|bottom|left|right|margin.*|padding.*)$/.test(key)
        && typeof value === 'string' && /^(min|max|clamp|calc)\(/.test(value)) {
      const size = cssLength(value, theme.tokens, units);
      if (size != null) box[key] = size;
    }
  }
  if (expansion.width && box.width === '100%' && expansion.width === -(box.marginInlineStart + box.marginInlineEnd)) {
    delete box.width;
    box.alignSelf = 'stretch';
  }
  if (isFlexContainer && typeof box.height === 'number' && typeof box.paddingBlock === 'number'
      && typeof text.lineHeight === 'number' && flat.alignItems === 'center') {
    box.paddingBlock = Math.min(box.paddingBlock, Math.max(0, (box.height - text.lineHeight) / 2));
  }
  if (typeof text.fontSize === 'string') text.fontSize = cssLength(text.fontSize, theme.tokens, units);
  sanitize(box, text);
  // A block in normal flow fills the available width before auto margins
  // center it within a wider parent. Yoga otherwise shrink-wraps the block.
  if (tag === 'div' && box.marginHorizontal === 'auto' && (box.width == null || box.width === 'auto')
      && box.position !== 'absolute' && !['inline-flex', 'inline-block'].includes(flat.display)
      && !['flex', 'inline-flex', 'grid', 'inline-grid'].includes(parentStyle.display)) box.width = '100%';
  // Percentage heights in a normal-flow, auto-height parent use the content's
  // intrinsic height. Yoga otherwise resolves them against a higher ancestor.
  // An aspect ratio gives the parent a definite height (Thumbnail's square
  // frame), so the percentage stays.
  if (box.height === '100%' && parentStyle !== rootStyle && !parentStyle.height && !parentStyle.flex && !parentStyle.flexGrow &&
      parentStyle.aspectRatio == null && parentStyle.position !== 'absolute') {
    delete box.height;
    delete flat.height;
  }
  if (flat.borderRadius === '50%' || flat.borderRadius === '100%') box.borderRadius = 9999;
  const rotation = typeof flat.transform === 'string' && /^rotate\((-?[\d.]+deg)\)$/.exec(flat.transform);
  if (rotation) box.transform = [{rotate: rotation[1]}];
  if (parentStyle.display === 'inline-flex' && !parentStyle.width && box.flexGrow === 1) box.flexGrow = 0;
  if (tag === 'span' && parentStyle.flexDirection === 'row' && box.flexGrow > 0) box.flexShrink ??= 1;
  if (flat.display === 'inline-flex' && parentStyle.flexDirection === 'row' && !box.width && box.maxWidth === '100%') delete box.maxWidth;

  const table = useContext(TableTracks);
  const columnIndex = useContext(ColumnIndex);
  if (tag === 'tr') { box.flexDirection = 'row'; box.alignItems = 'stretch'; }
  if (tag === 'td' || tag === 'th') {
    delete box.maxWidth;
    if (tag === 'td' && table?.columns[columnIndex] != null) {
      const span = Math.max(1, Number(props.colSpan) || 1);
      box.width = table.columns.slice(columnIndex, columnIndex + span).reduce((sum, width) => sum + width, 0);
    }
    if (typeof box.width !== 'number') { delete box.width; box.flexGrow = 1; box.flexBasis = 0; }
    box.justifyContent = 'center';
  }

  const native = {nativeID: props.id, accessibilityLabel: props['aria-label'], ref: nativeRef,
    onLayout: props.onLayout};
  if (props.role === 'img' && props['aria-label']) {
    native.accessible = props['aria-hidden'] !== true && props['aria-hidden'] !== 'true';
    native.accessibilityRole = 'image';
  }
  if (tag === 'th' && table) {
    native.onLayout = event => {
      props.onLayout?.(event);
      const {width} = event.nativeEvent.layout;
      table.setColumns(old => {
        if (old[columnIndex] === width) return old;
        const next = old.slice();
        next[columnIndex] = width;
        return next;
      });
    };
  }
  const size = fontStyle(text, theme.fonts);
  const textStyle = {includeFontPadding: false, ...size};
  const href = tag === 'a' && typeof props.href === 'string' ? props.href.trim() : '';
  const isAnchor = href.length > 0;
  const isButton = tag === 'button' || (tag === 'input' && ['checkbox', 'radio'].includes(props.type));
  const isChoiceInput = tag === 'input' && isButton;
  const disabled = !!props.disabled || props['aria-disabled'] === true || props['aria-disabled'] === 'true';
  function changeChoice(event) {
    if (disabled || props.readOnly) return;
    const checked = props.type === 'radio' || !props.checked;
    const target = {checked, value: props.value};
    if (checked !== !!props.checked) props.onChange?.({...event, target, currentTarget: target});
    props.onClick?.(event);
  }
  const fieldEvent = event => {
    const target = matchableTarget(event?.currentTarget ?? event?.target, tag, props, disabled);
    return {type: event?.type, target, currentTarget: target, relatedTarget: null, nativeEvent: event?.nativeEvent,
      preventDefault() {}, stopPropagation() {}};
  };
  const press = (event, activate = isChoiceInput ? changeChoice : props.onClick) => {
    event.stopPropagation();
    if (disabled) return;
    // Pressability already chose the innermost control, including a tap on its label.
    const target = matchableTarget(event.currentTarget, tag, props, disabled);
    const click = {type: 'click', button: 0, target, currentTarget: target, nativeEvent: event.nativeEvent,
      get defaultPrevented() { return event.defaultPrevented; },
      preventDefault() { event.preventDefault(); }, stopPropagation() { event.stopPropagation(); }};
    activate?.(click);
    if (isAnchor && !event.defaultPrevented) openHref(href, navigateRelative);
  };
  const choiceLabel = choice && (props.htmlFor === choice.id || props.id && props.id === choice.descriptionID);
  const selected = props['aria-current'] === 'true' || props['aria-current'] === true || props['aria-selected'] === true;
  let view;
  if (props.role === 'tooltip' || flat.visibility === 'hidden' || flat.clip === 'rect(0, 0, 0, 0)' || flat.display === 'none') {
    view = null;
  } else if (flat.display === 'contents') {
    // No box of its own (Astryx Tooltip and Popover wrap their triggers in one): its children lay out as the
    // parent's, inherited text style still passing through, so a run inside a line of text stays in that line.
    view = insideText ? children : textChildren(children);
  } else if (svg[tag]) {
    const Component = svg[tag];
    const svgProps = {...props};
    for (const key of ['width', 'height']) {
      if (typeof svgProps[key] === 'string' && svgProps[key].endsWith('em')) {
        svgProps[key] = cssLength(svgProps[key], theme.tokens, {...units, em: text.fontSize ?? 16});
      }
    }
    for (const key of ['stroke', 'fill', 'fontSize']) {
      if (svgProps[key] != null) svgProps[key] = valueOf(svgProps[key], theme.tokens);
    }
    const shapes = tag === 'linearGradient' ? React.Children.map(children, stop =>
      React.isValidElement(stop) ? React.cloneElement(stop, {stopColor: valueOf(stop.props.stopColor, theme.tokens)}) : stop) : children;
    view = <Component {...svgProps} width={box.width ?? svgProps.width} height={box.height ?? svgProps.height}
      color={text.color} style={box}>{shapes}</Component>;
  } else if (['colgroup','col','title','desc','style','script'].includes(tag) || props.hidden) {
    view = null;
  } else if (tag === 'dialog' && !props.open) {
    view = null;
  } else if (tag === 'img') {
    view = renderImage(props, box, nativeRef);
  } else if ((tag === 'input' || tag === 'textarea') && !isButton) {
    if (tag === 'textarea' && props.rows && !box.height) box.minHeight = Math.max(box.minHeight || 0, props.rows * (text.lineHeight || 20));
    // A multi-line field on iOS puts all of the line height's extra space above the text (the web splits it above and
    // below), which sits the text low in its box. Move half of it from the top padding to the bottom: same box, the
    // text centered on its line as on the web. 1.21: the line height of the theme's typeface (Inter) per font size.
    if (tag === 'textarea' && Platform.OS === 'ios' && textStyle.lineHeight && textStyle.fontSize) {
      const shift = Math.max(0, (textStyle.lineHeight - textStyle.fontSize * 1.21) / 2);
      const top = box.paddingTop ?? box.paddingBlockStart ?? box.paddingBlock ?? box.paddingVertical ?? box.padding ?? 0;
      const bottom = box.paddingBottom ?? box.paddingBlockEnd ?? box.paddingBlock ?? box.paddingVertical ?? box.padding ?? 0;
      if (shift > 0 && typeof top === 'number' && typeof bottom === 'number') {
        delete box.paddingBlockStart;
        delete box.paddingBlockEnd;
        box.paddingTop = Math.max(0, top - shift);
        box.paddingBottom = bottom + shift + Math.min(0, top - shift);
      }
    }
    // Keep the CSS line box in Yoga and let UITextField center its own font within it.
    if (tag === 'input' && Platform.OS === 'ios' && textStyle.lineHeight != null) {
      if (box.height == null && box.minHeight == null) box.minHeight = textStyle.lineHeight;
      delete textStyle.lineHeight;
    }
    view = <TextInput {...native} textAlignVertical={tag === 'textarea' ? 'top' : 'center'} style={[box,textStyle]} multiline={tag === 'textarea'} value={props.value}
      placeholder={props.placeholder}
      secureTextEntry={props.type === 'password'} keyboardType={props.type === 'email' ? 'email-address' : 'default'}
      // Focus and blur reach the upstream field (TextArea, TextInput) as DOM-like events on this host.
      onFocus={props.onFocus && (event => props.onFocus(fieldEvent(event)))}
      onBlur={props.onBlur && (event => props.onBlur(fieldEvent(event)))}
      editable={!disabled && !props.readOnly} onChangeText={value => {
        const target = {value};
        const event = {target, currentTarget: target};
        props.onChange?.(event);
        props.onInput?.(event);
      }}/>;
  } else if (insideText && (tag === 'a' || tag === 'button') && (isButton || props.onClick || isAnchor) &&
    (flat.display === 'inline' || flat.display === 'inline-flex' && textOnly(children) && !drawsBox(box))) {
    // Astryx Link renders a button when the caller provides onClick without href, an inline-flex box: on the web it
    // sits on the line's baseline. A View in a Text is an attachment whose bottom edge sits there instead, which
    // lifts its words above the line, so a plain one (text alone, nothing drawn) joins the text as a pressable run.
    const isLink = tag === 'a' || props.role === 'link' || props.className?.split(/\s+/).includes('astryx-link');
    view = <Text {...native} style={textStyle} accessibilityRole={isLink ? 'link' : 'button'}
      accessibilityState={{disabled}} onPress={!disabled && (props.onClick || isAnchor) ? press : undefined}>
      <InText.Provider value>{children}</InText.Provider>
    </Text>;
  } else if (choiceLabel) {
    // The platform switch is the single accessibility control. Its visible
    // label/description remain touch targets without becoming extra buttons.
    view = <Pressable {...native} accessible={false} focusable={false}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={box}
      disabled={!!choice.isDisabled || !!choice['aria-busy']}
      onPress={event => { event.stopPropagation(); changeFieldChoice(choice, !choice.checked, event); }}>
      <Typography.Provider value={text}>{textChildren(children)}</Typography.Provider>
    </Pressable>;
  } else if (isButton || props.onClick || isAnchor) {
    const tab = props['data-tab-value'] != null;
    const role = isAnchor || props.role === 'link' ? 'link' : isChoiceInput ? props.type : ['checkbox', 'radio', 'switch'].includes(props.role) ? props.role : tab ? 'tab' : 'button';
    const fieldWrapper = !isButton && (containsTextEntry(children) || !!choice);
    const controlProps = {...native, disabled, onPress: press, style: box, accessible: fieldWrapper ? false : undefined, accessibilityRole: fieldWrapper ? undefined : role,
      accessibilityState: {disabled, selected: tab ? selected : undefined, checked: props.checked ?? props['aria-checked']},
      children: textChildren(tag === 'tr' ? indexedCells(children) : children)};
    if (isChoiceInput) view = <ChoiceInput {...controlProps} role={role} checked={!!props.checked} activate={changeChoice}/>;
    else if (props['data-pressable-container'] === 'true') view = <ChoiceContainer {...controlProps}/>;
    else if (tab) view = <TabPressable {...controlProps} selected={selected}/>;
    else view = <Pressable {...controlProps}/>;
  } else if (inline.has(tag) && !insideText && flat.display !== 'contents' && soleElement(children) &&
      (lineClamp == null || ['flex', 'inline-flex'].includes(parentStyle.display))) {
    // A flex item is a block, whatever its tag: a Button's label span (ellipsis) around a caller's row of an icon and a
    // heading lays the row out as a box, which clamps its own text; as a Text it would make the row an attachment on
    // the label's baseline and its icons text.
    // An inline box around one element (a label slot around a caller's Text) holds no text run of its own. As a
    // native Text it would make the element a nested Text, which drops its own numberOfLines; CSS lays a block
    // inside an inline out as its own block, so a View keeps the child's clamp. Text styles still flow through
    // Typography.
    view = <View {...native} style={box}>{children}</View>;
  } else if (inline.has(tag) && flat.display !== 'contents' && children != null && (insideText || !isFlexContainer
      && !(tag === 'span' && box.flexGrow && ['flex','inline-flex'].includes(parentStyle.display)))) {
    // iOS takes a paragraph's line height from its first character, and an element inline in the text (an icon before
    // a title) is an attachment that carries none: a zero-width space opens the line instead, with the text's style.
    const opensWithElement = !insideText && Platform.OS === 'ios' && textStyle.lineHeight != null && startsWithElement(children);
    view = <Text {...native} style={[box,textStyle]} numberOfLines={insideText ? undefined : lineClamp}>
      {opensWithElement ? '\u200B' : null}<InText.Provider value>{children}</InText.Provider></Text>;
  } else {

    if (tag === 'table') box.alignSelf = 'stretch';
    let body = textChildren(tag === 'tr' ? indexedCells(children) : children);
    if (tag === 'table') body = <TableColumns>{body}</TableColumns>;
    const scrollable = value => value === 'auto' || value === 'scroll';
    const vertical = scrollable(flat.overflowY ?? flat.overflow);
    const horizontal = !vertical && scrollable(flat.overflowX ?? flat.overflow);
    if (horizontal || vertical) {
      delete box.overflow;
      const contentStyle = {flexGrow: 1};
      for (const key of Object.keys(box)) {
        if (/^(?:padding|gap$|rowGap$|columnGap$|alignItems$|justifyContent$|flexDirection$)/.test(key)) {
          contentStyle[key] = box[key];
          delete box[key];
        }
      }
      const Scroller = horizontal ? HorizontalScroller : VerticalScroller;
      view = <Scroller {...native} keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={flat.scrollbarWidth !== 'none'}
        showsVerticalScrollIndicator={flat.scrollbarWidth !== 'none'}
        style={box} contentContainerStyle={{flexGrow: 1}}>
        <View style={contentStyle}>{body}</View>
      </Scroller>;
    } else view = <View {...native} style={box}>{body}</View>;
  }
  return <ParentStyle.Provider value={flat.display === 'contents' ? parentStyle : flat}><HtmlHostContext.Provider value={SourceHost}><Theme.Provider value={theme}><Typography.Provider value={text}>{view}</Typography.Provider></Theme.Provider></HtmlHostContext.Provider></ParentStyle.Provider>;
}
