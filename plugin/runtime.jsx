import React, {Children, createContext, useContext, useImperativeHandle, useLayoutEffect, useRef, useState} from 'react';
import {ActivityIndicator, I18nManager, Pressable, ScrollView, StyleSheet, Text, TextInput as NativeTextInput, View, useColorScheme} from 'react-native';
import NativeSvg, {Circle, Path} from 'react-native-svg';
import {Image} from 'expo-image';
import neutral from './neutral.json';
import {cssLength, splitCSSArguments} from './length.mjs';
import {buttonPressHandler, focusNextInput} from './form.mjs';

export {Circle, Path};

export function createNativeElement(type, ...args) {
  if (type === 'div') type = Div;
  else if (type === 'span') type = Inline;
  else if (type === 'img') type = NativeImage;
  return React.createElement(type, ...args);
}

export const Theme = createContext(null);
export const RelativeLinkHandler = createContext(() => warn('Provide a RelativeLinkHandler to navigate to relative hrefs on native.'));
const Form = createContext(null);
export const Typography = createContext({});
const warned = new Set();
const textKeys = new Set(['color', 'fontSize', 'fontWeight', 'fontFamily', 'lineHeight',
  'fontStyle', 'textAlign', 'textDecorationLine', 'letterSpacing']);
const boxKeys = new Set(('display position top left right bottom width height minWidth maxWidth minHeight maxHeight ' +
  'margin marginHorizontal marginVertical marginLeft marginRight marginTop marginBottom ' +
  'marginInlineStart marginInlineEnd marginBlockStart marginBlockEnd paddingInline paddingBlock ' +
  'paddingInlineStart paddingInlineEnd paddingBlockStart paddingBlockEnd ' +
  'padding paddingHorizontal paddingVertical paddingLeft paddingRight paddingTop paddingBottom ' +
  'flex flexDirection flexWrap flexGrow flexShrink flexBasis alignItems alignSelf justifyContent gap rowGap columnGap ' +
  'backgroundColor borderRadius borderWidth borderColor borderStyle borderTopWidth borderTopColor borderBottomWidth borderBottomColor ' +
  'borderLeftWidth borderLeftColor borderRightWidth borderRightColor borderStartWidth borderStartColor borderEndWidth borderEndColor ' +
  'opacity overflow pointerEvents aspectRatio objectFit transform zIndex').split(' '));

// CSS logical borders as React Native's: inline start/end are its start/end (they follow the layout direction), block
// start/end its top/bottom.
const logicalBorders = {
  borderInlineStartWidth: 'borderStartWidth', borderInlineStartColor: 'borderStartColor',
  borderInlineEndWidth: 'borderEndWidth', borderInlineEndColor: 'borderEndColor',
  borderBlockStartWidth: 'borderTopWidth', borderBlockStartColor: 'borderTopColor',
  borderBlockEndWidth: 'borderBottomWidth', borderBlockEndColor: 'borderBottomColor',
};
// One side's style (borderInlineStartStyle…): React Native has one borderStyle for the whole view.
const sideBorderStyle = /^border(?:Top|Bottom|Left|Right|InlineStart|InlineEnd|BlockStart|BlockEnd)Style$/;

function warn(message) {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn('[astryx-native] ' + message);
}

// Keep root declarations live for variable groups imported after a tree mounts.
const rootDefaults = {light: Object.create(null), dark: Object.create(null)};
function withRootDefaults(tokens, mode) {
  return Object.assign(Object.create(rootDefaults[mode === 'dark' ? 'dark' : 'light']), tokens);
}
const neutralTokens = {light: withRootDefaults(neutral.light, 'light'), dark: withRootDefaults(neutral.dark, 'dark')};

function variableForMode(raw, mode) {
  const colors = typeof raw === 'string' && /^light-dark\((.*)\)$/.exec(raw);
  return colors ? splitCSSArguments(colors[1])[mode === 'dark' ? 1 : 0] : raw;
}

export function ThemeProvider({tokens = neutral, scheme, fonts = {}, children}) {
  const system = useColorScheme();
  const mode = scheme ?? system ?? 'light';
  const palette = tokens[mode] ?? tokens.light;
  const scopedTokens = React.useMemo(() => withRootDefaults(palette, mode), [palette, mode]);
  return <Theme.Provider value={{tokens: scopedTokens, mode, fonts}}>{children}</Theme.Provider>;
}

export function useTheme() {
  const theme = useContext(Theme);
  const system = useColorScheme();
  return theme ?? {mode: system ?? 'light', tokens: neutralTokens[system] ?? neutralTokens.light, fonts: {}};
}

export const create = definitions => definitions;
export const props = (...styles) => ({style: Object.assign({}, ...styles.flat(Infinity)
  .filter(value => value && typeof value === 'object'))});
const variableDefaults = new WeakMap();
let nextVariableGroup = 0;

export function defineVars(defaults) {
  const group = nextVariableGroup++;
  const variables = {};
  for (const key of Object.keys(defaults)) {
    const name = key.startsWith('--') ? key : `--astryx-${group}-${key}`;
    variables[key] = `var(${name})`;
    rootDefaults.light[name] = variableForMode(defaults[key], 'light');
    rootDefaults.dark[name] = variableForMode(defaults[key], 'dark');
  }
  variableDefaults.set(variables, defaults);
  return variables;
}

export function createTheme(variables, overrides) {
  // Applying a StyleX theme also installs its variable group's defaults.
  const defaults = variableDefaults.get(variables);
  return Object.fromEntries(Object.entries(variables).map(([key, reference]) =>
    [reference.slice(4, -1), Object.hasOwn(overrides, key) ? overrides[key] : defaults[key]]));
}
const when = Object.fromEntries(['ancestor', 'descendant', 'siblingBefore', 'siblingAfter'].map(relation =>
  [relation, () => ':unsupported']));
export const stylex = {create, props, defineVars, createTheme, when, defaultMarker: () => null,
  defineMarker: () => null, defineConsts: create, types: {number: Number},
  firstThatWorks: (...values) => values[0], keyframes: () => 'none'};


export function valueOf(value, tokens, seen = new Set()) {
  if (typeof value !== 'string') return value;
  if (value.startsWith('calc(')) {
    const length = cssLength(value, tokens, {rem: 16}, seen);
    if (length != null) return length;
    warn('Unsupported length: ' + value);
    return undefined;
  }
  const match = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.*))?\)$/.exec(value);
  if (match) {
    const [, name, fallback] = match;
    if (!seen.has(name) && tokens[name] != null && tokens[name] !== 'initial') {
      const resolved = valueOf(tokens[name], tokens, new Set([...seen, name]));
      if (resolved != null) return resolved;
    }
    if (fallback != null) return valueOf(fallback, tokens, seen);
    warn('Chưa phân giải được biến ' + name);
    return undefined;
  }
  if (/^-?[\d.]+px$/.test(value)) return parseFloat(value);
  if (/^-?[\d.]+rem$/.test(value)) return parseFloat(value) * 16;
  return value;
}

export function useStyles(style, children, parentStyle) {
  const theme = useTheme();
  const inherited = useContext(Typography);
  const flat = StyleSheet.flatten(style) ?? {};
  // With one implicit grid cell, centering the item is equivalent to centering
  // the child on both Yoga axes. Explicit grid tracks can have different bounds.
  const centeredCell = (flat.display === 'grid' || flat.display === 'inline-grid')
    && flat.placeItems === 'center' && Children.count(children) === 1
    && !Object.keys(flat).some(key => key.startsWith('grid'));
  const local = {};
  for (const [key, raw] of Object.entries(flat)) {
    if (!key.startsWith('--')) continue;
    local[key] = variableForMode(raw, theme.mode);
  }
  const tokens = Object.keys(local).length ? Object.assign(withRootDefaults(theme.tokens, theme.mode), local) : theme.tokens;
  const box = {}, text = {...inherited}, expansion = {};
  for (const [key, raw] of Object.entries(flat)) {
    if (key.startsWith('--') || raw == null) continue;
    if (centeredCell && key === 'placeItems') continue;
    if (typeof raw === 'object' && !Array.isArray(raw)) continue;
    if ((key === 'width' || key === 'height') && typeof raw === 'string' && raw.startsWith('calc(')) {
      const sum = /^calc\(([\d.]+%) \+ (.+)\)$/.exec(raw);
      const lengths = sum?.[2].split(' + ').map(part => valueOf(part, tokens));
      if (lengths?.every(n => typeof n === 'number' && n >= 0)) {
        box[key] = sum[1];
        expansion[key] = lengths.reduce((a, b) => a + b, 0);
      } else {
        const units = {rem: 16};
        let basis = parentStyle?.[key];
        if (typeof basis === 'number' && parentStyle.boxSizing !== 'content-box') {
          const horizontal = key === 'width';
          const axis = horizontal ? 'Inline' : 'Block';
          const physical = horizontal ? ['Left', 'Right'] : ['Top', 'Bottom'];
          for (const [i, edge] of physical.entries()) {
            const end = axis + (i === 0 ? 'Start' : 'End');
            basis -= cssLength(parentStyle['padding' + edge] ?? parentStyle['padding' + end] ?? parentStyle['padding' + axis] ?? parentStyle.padding ?? 0, tokens, units);
            basis -= cssLength(parentStyle['border' + edge + 'Width'] ?? parentStyle['border' + end + 'Width'] ?? parentStyle.borderWidth ?? 0, tokens, units);
          }
        }
        if (Number.isFinite(basis)) units['%'] = Math.max(0, basis) / 100;
        const size = cssLength(raw, tokens, units);
        if (size == null) warn('Unsupported dimension: ' + raw);
        else box[key] = size;
      }
      continue;
    }
    if ((key === 'gap' || key === 'padding') && typeof raw === 'string' && raw.includes(' ')) {
      const parts = raw.trim().split(/\s+/);
      if (parts.length === 2 && parts.every(part => /^(var\(--[\w-]+\)|[\d.]+(?:px|rem)?)$/.test(part))) {
        const [vertical, horizontal] = parts.map(part => Number(part) === 0 ? 0 : valueOf(part, tokens));
        box[key === 'gap' ? 'rowGap' : 'paddingVertical'] = vertical;
        box[key === 'gap' ? 'columnGap' : 'paddingHorizontal'] = horizontal;
        continue;
      }
    }
    if (raw === 'inherit' && textKeys.has(key)) continue;
    if (key === 'appearance' && raw === 'none' || key === 'cursor') continue;
    if (key === 'borderStyle' && raw === 'none') { box.borderWidth = 0; continue; }
    const value = valueOf(raw, tokens);
    if (value == null || typeof value === 'object' && !Array.isArray(value)) continue;
    if (textKeys.has(key)) text[key] = value;
    else if (sideBorderStyle.test(key)) {
      if (value !== 'solid' && value !== 'none') box.borderStyle = value;
    }
    else if (logicalBorders[key]) box[logicalBorders[key]] = value;
    else if (boxKeys.has(key)) box[key] = value;
    else warn('Chưa chuyển được thuộc tính style ' + key);
  }
  if (centeredCell) {
    box.display = 'flex';
    box.alignItems = 'center';
    box.justifyContent = 'center';
  }
  if (typeof flat.lineHeight === 'string' && /^var\(--text-[\w-]+-leading\)$/.test(flat.lineHeight)) {
    text.lineHeight *= text.fontSize ?? valueOf(tokens['--text-body-size'], tokens);
  }
  return {box, text, expansion, theme: {...theme, tokens}};
}

// A CSS font stack ("Inter, Arial, …": Astryx fields name the body family) is no native font name: it takes the
// theme's typeface by weight, as text with no family does. A code font (monospace) keeps its own.
const isFontStack = family => typeof family === 'string' && family.includes(',') && !/mono/i.test(family);
export function fontStyle(text, fonts) {
  const family = fonts[text.fontWeight ?? '400'];
  return family && (!text.fontFamily || isFontStack(text.fontFamily))
    ? {...text, fontFamily: family, fontWeight: 'normal'} : text;
}

export function textChildren(children) {
  return Children.map(children, child => {
    if (child?.type === React.Fragment) return textChildren(child.props.children);
    // React 19 context providers are transparent to the native view hierarchy.
    if (React.isValidElement(child) && child.type?.Provider === child.type) {
      return React.cloneElement(child, {}, textChildren(child.props.children));
    }
    return typeof child === 'string' || typeof child === 'number' ? <Inline>{child}</Inline> : child;
  });
}

function nativeView(box, props, children) {
  if (box.overflow !== 'auto' && box.overflow !== 'scroll') {
    return <View {...props} style={box}>{children}</View>;
  }
  const {overflow, ...frame} = box;
  const content = {};
  for (const key of Object.keys(frame)) {
    if (/^(?:padding|flexDirection$|flexWrap$|alignItems$|justifyContent$|(?:rowGap|columnGap|gap)$)/.test(key)) {
      content[key] = frame[key];
      delete frame[key];
    }
  }
  const horizontal = content.flexDirection === 'row' || content.flexDirection === 'row-reverse';
  return <ScrollView {...props} horizontal={horizontal} style={frame} contentContainerStyle={content}>
    {children}
  </ScrollView>;
}

// Yoga can lay out a percentage plus a fixed length as a content-box with
// padding. Stretch the visible child across that padding, keeping the full
// background, hit target and content area on the element that owns them.
function expandedView(box, expansion, props, children) {
  const outer = {boxSizing: 'content-box', flexDirection: 'column'};
  const inner = {...box};
  for (const key of Object.keys(box)) {
    if (/^(margin|flex(?:Grow|Shrink|Basis)?$)/.test(key) ||
        ['width', 'height', 'alignSelf', 'position', 'top', 'left', 'right', 'bottom', 'zIndex'].includes(key)) {
      outer[key] = box[key];
      delete inner[key];
    }
  }
  if (expansion.width) {
    outer.paddingEnd = expansion.width;
    inner.marginEnd = -expansion.width;
  }
  if (expansion.height) {
    outer.paddingBottom = expansion.height;
    inner.marginBottom = -expansion.height;
  }
  if (outer.height != null || outer.flexGrow || outer.flex) inner.flexGrow = 1;
  return <View pointerEvents="box-none" style={outer}>{nativeView(inner, props, children)}</View>;
}

export const HtmlHostContext = createContext(null);
export function renderImage(props, {objectFit = 'fill', ...style}, nativeRef) {
  for (const key of ['width', 'height']) {
    const value = props[key];
    if (style[key] == null && (typeof value === 'number' || /^\d+(?:\.\d+)?$/.test(value))) {
      style[key] = Number(value);
    }
  }
  const label = props['aria-label'] ?? props.alt;
  const hidden = props['aria-hidden'] === true || props['aria-hidden'] === 'true';
  return <Image ref={nativeRef} nativeID={props.id} source={props.src} style={style} contentFit={objectFit}
    accessible={!!label && !hidden} accessibilityLabel={label} accessibilityRole="image"
    onLoad={props.onLoad} onError={props.onError} onLayout={props.onLayout}/>;
}

export function NativeImage(props) {
  const {box} = useStyles(props.style);
  return renderImage(props, box, props.ref);
}

export function Div(props) {
  const Host = useContext(HtmlHostContext);
  return Host ? <Host elementType="div" {...props}/> : <NativeDiv {...props}/>;
}
function NativeDiv({children, style, ...other}) {
  const {box, text, theme, expansion} = useStyles(style, children);
  if (box.display === 'inline-flex' || box.display === 'flex') {
    box.display = 'flex';
    box.flexDirection ??= 'row';
  }
  if (other['aria-label'] != null || other['aria-labelledby'] != null) other.accessible ??= true;
  const content = textChildren(children);
  return <Theme.Provider value={theme}><Typography.Provider value={text}>
    {expansion.width || expansion.height ? expandedView(box, expansion, other, content)
      : nativeView(box, other, content)}
  </Typography.Provider></Theme.Provider>;
}

// Translate the definition list's two CSS grid tracks into a wrapping native row.
// Terms report their intrinsic width so every value begins in the same column.
const DefinitionTracks = createContext(null);
export function DefinitionList({style, children, ...other}) {
  const {gridTemplateColumns: columns, display, ...rest} = StyleSheet.flatten(style) ?? {};
  const {box} = useStyles(rest);
  const [width, setWidth] = useState(0);
  const [terms] = useState(() => new Map());
  const [widest, setWidest] = useState(0);
  const measure = React.useCallback((id, size) => {
    if (size == null) terms.delete(id);
    else terms.set(id, size);
    setWidest(Math.max(0, ...terms.values()));
  }, [terms]);
  const pair = /^(auto|[\d.]+(?:px|%)) minmax\(0, 1fr\)$/.exec(columns);
  const gap = box.columnGap ?? box.gap ?? 0;
  const track = pair?.[1];
  let termWidth = widest;
  if (track?.endsWith('px')) termWidth = parseFloat(track);
  if (track?.endsWith('%')) termWidth = width * parseFloat(track) / 100;
  termWidth = Math.min(termWidth, Math.max(0, width - gap));
  if (display === 'grid' && !pair && columns !== '1fr') warn('Unsupported grid-template-columns: ' + columns);
  return <DefinitionTracks.Provider value={pair ? {
    termWidth, fixedTerm: track !== 'auto', valueWidth: width ? Math.max(0, width - gap - termWidth) : undefined, measure,
  } : null}>
    <Div {...other} onLayout={event => setWidth(event.nativeEvent.layout.width)} style={[rest,
      display === 'flex' && {display}, pair && {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start'}]}>
      {children}
    </Div>
  </DefinitionTracks.Provider>;
}

export function DefinitionTerm({style, children, ...other}) {
  const tracks = useContext(DefinitionTracks);
  const id = React.useId();
  const measure = tracks?.measure;
  useLayoutEffect(() => () => measure?.(id, null), [id, measure]);
  // A zero-width first pass must still let the inner term measure its content.
  return <View style={tracks && {
    [tracks.fixedTerm ? 'width' : 'minWidth']: tracks.termWidth, maxWidth: '100%',
  }}>
    <Div {...other} style={[{flexDirection: 'row'}, style, {alignSelf: 'flex-start'}]}
      onLayout={event => measure?.(id, event.nativeEvent.layout.width)}>{children}</Div>
  </View>;
}

export function DefinitionValue({style, ...other}) {
  const tracks = useContext(DefinitionTracks);
  return <Div {...other} style={[style, tracks && {width: tracks.valueWidth}]}/>;
}

export function Inline({children, style, ...other}) {
  const {box, text, theme} = useStyles(style, children);
  if (box.display === 'inline-flex' || box.display === 'flex') {
    return <Div {...other} style={style}>{children}</Div>;
  }
  return <Theme.Provider value={theme}><Typography.Provider value={text}>
    <Text {...other} style={[box, {includeFontPadding: false}, fontStyle(text, theme.fonts)]}>{children}</Text>
  </Typography.Provider></Theme.Provider>;
}

export function NativePressable({onClick, type = 'submit', children, disabled, style, ...other}) {
  const {box, text, theme} = useStyles(style);
  const form = useContext(Form);
  return <Theme.Provider value={theme}><Typography.Provider value={text}>
    <Pressable {...other} accessibilityRole="button" disabled={disabled}
      onPress={buttonPressHandler(type, onClick, form?.onSubmit)} style={box}>
      {textChildren(children)}
    </Pressable>
  </Typography.Provider></Theme.Provider>;
}

export function Svg({children, ...other}) {
  const {color} = useContext(Typography);
  return <NativeSvg color={color} {...other}>{children}</NativeSvg>;
}

export function Tooltip({children}) { return children ?? null; }
export function Fallback({children}) { return <Div>{children}</Div>; }

const palette = {
  primary: ['--color-accent', '--color-on-accent'],
  secondary: ['--color-neutral', '--color-text-primary'],
  destructive: ['--color-error-muted', '--color-on-error-muted'],
  ghost: [null, '--color-text-primary'],
};

export function NativeSpinner({frameSize}) {
  const {tokens} = useTheme();
  const {color: inheritedColor} = useContext(Typography);
  const shadeColor = valueOf(tokens['--spinner-color'], tokens);
  const color = shadeColor === 'currentColor' ? inheritedColor : shadeColor;
  const size = valueOf(tokens['--_spinner-box-size'], tokens);
  return <ActivityIndicator accessible={false} size={typeof size === 'number' ? size : frameSize}
    color={color ?? valueOf(tokens['--color-accent'], tokens)}/>;
}

function LoadingRing({color}) {
  return <NativeSvg width={14} height={14} viewBox="0 0 14 14">
    <Circle cx={7} cy={7} r={5} stroke={color} fill="none" strokeWidth={2} opacity={0.3}/>
    <Circle cx={7} cy={7} r={5} stroke={color} fill="none" strokeWidth={2}
      strokeLinecap="round" strokeDasharray={[11.78, 19.64]} rotation={-90} origin="7, 7"/>
  </NativeSvg>;
}

export function Button({label, variant = 'secondary', size = 'md', icon, isIconOnly,
  isLoading, isDisabled, width, children, endContent, onClick, type = 'button', tooltip, xstyle, style, ...other}) {
  const form = useContext(Form);
  for (const key of Object.keys(other)) warn('Button: chưa chuyển prop ' + key);
  if (!palette[variant]) warn('Button: chưa chuyển variant ' + variant);
  const [background, foreground] = palette[variant] ?? palette.secondary;
  const height = 'var(--size-element-' + size + ')';
  const {box, text, theme} = useStyles([{
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    maxWidth: '100%', minWidth: 0, height, width: isIconOnly ? height : width,
    paddingHorizontal: isIconOnly ? 0 : 'var(--spacing-3)', gap: 'var(--spacing-2)',
    backgroundColor: background ? 'var(' + background + ')' : 'transparent',
    color: 'var(' + foreground + ')', borderRadius: 'var(--radius-element)',
    fontSize: 'var(--text-label-size)', fontWeight: 'var(--font-weight-medium)',
    opacity: isDisabled ? 0.5 : 1,
  }, xstyle, style]);
  const labelStyle = {...text, lineHeight: Math.round(text.fontSize * theme.tokens['--text-label-leading'])};
  return <Theme.Provider value={theme}><Typography.Provider value={text}>
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{disabled: !!(isDisabled || isLoading), busy: !!isLoading}}
      disabled={isDisabled || isLoading} onPress={buttonPressHandler(type, onClick, form?.onSubmit)} style={box}>
      <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: box.gap, flexShrink: 1, opacity: isLoading ? 0 : 1}}>
        {icon}
        {!isIconOnly && <Text numberOfLines={1} style={[{flexShrink: 1, includeFontPadding: false},
          fontStyle(labelStyle, theme.fonts)]}>{children ?? label}</Text>}
        {!isIconOnly && endContent}
      </View>
      {isLoading && <View style={[StyleSheet.absoluteFill, {alignItems: 'center', justifyContent: 'center'}]}>
        <LoadingRing color={text.color}/>
      </View>}
    </Pressable>
  </Typography.Provider></Theme.Provider>;
}

function AstryxText({type = 'body', as, weight, color, maxLines, xstyle, style, children,
  hasTruncateTooltip, ...other}) {
  for (const key of Object.keys(other)) warn('Text: chưa chuyển prop ' + key);
  const {tokens} = useTheme();
  const prefix = '--text-' + type;
  const fontSize = tokens[prefix + '-size'];
  return <Inline numberOfLines={maxLines || undefined} accessibilityRole={/^h[1-6]$/.test(as) ? 'header' : undefined}
    style={[{color: 'var(--color-text-' + (color ?? (type === 'supporting' ? 'secondary' : 'primary')) + ')',
      fontSize, lineHeight: fontSize * tokens[prefix + '-leading'],
      fontWeight: weight ? 'var(--font-weight-' + weight + ')' : tokens[prefix + '-weight']}, xstyle, style]}>
    {children}
  </Inline>;
}
export {AstryxText as Text};

export function NativeForm({children, onSubmit}) {
  const [fields] = useState(() => new Set());
  return <Form.Provider value={{onSubmit, fields}}><View>{children}</View></Form.Provider>;
}

const RequiredFields = createContext(false);
export function FormLayout({children, defaultOptionality, direction = 'vertical', xstyle, style}) {
  if (direction !== 'vertical' && direction !== 'horizontal') warn('FormLayout: chưa chuyển layout ' + direction);
  return <RequiredFields.Provider value={defaultOptionality === 'required'}>
    <Div style={[{gap: 'var(--spacing-4)', flexDirection: direction === 'horizontal' ? 'row' : 'column'}, xstyle, style]}>
      {direction === 'horizontal' ? Children.map(children, child => child &&
        <View style={{flex: 1, minWidth: 0}}>{child}</View>) : children}
    </Div>
  </RequiredFields.Provider>;
}

export function FieldLabel({label, isRequired, description}) {
  const defaultRequired = useContext(RequiredFields);
  return <Div>
    <Div style={{flexDirection: 'row', gap: 'var(--spacing-1)', alignItems: 'center', flexWrap: 'wrap'}}>
      <AstryxText type="label" weight="semibold">{label}</AstryxText>
      {isRequired && !defaultRequired && <AstryxText type="supporting">∙  Required</AstryxText>}
    </Div>
    {!!description && <AstryxText type="supporting">{description}</AstryxText>}
  </Div>;
}

// The Neutral icon registry uses Lucide CircleX for input errors.
function ErrorIcon({color}) {
  return <NativeSvg accessible={false} width={20} height={20} viewBox="0 0 24 24"
    fill="none" stroke={color} strokeWidth={2} strokeLinecap="round">
    <Circle cx={12} cy={12} r={10}/><Path d="m15 9-6 6m0-6 6 6"/>
  </NativeSvg>;
}

export function AttachedFieldStatus({status, size = 'md', radius}) {
  const {tokens} = useTheme();
  if (!status?.message) return null;
  const overlap = tokens['--size-element-' + size] / 2;
  const pad = tokens['--spacing-2'];
  const corner = radius ?? tokens['--radius-element'];
  return <View pointerEvents="none" style={{marginTop: -overlap, paddingTop: overlap + pad,
    paddingBottom: pad, paddingHorizontal: pad, borderBottomLeftRadius: corner,
    borderBottomRightRadius: corner, backgroundColor: tokens['--color-' + status.type + '-muted']}}>
    <Inline accessibilityRole="alert" accessibilityLiveRegion={status.type === 'error' ? 'assertive' : 'polite'} style={{
      color: tokens['--color-on-' + status.type + '-muted'], fontSize: tokens['--text-supporting-size'],
      lineHeight: tokens['--text-supporting-size'] * tokens['--text-supporting-leading'],
    }}>{status.message}</Inline>
  </View>;
}

export function TextInput({label, type = 'text', value, onChange, onEnter, enterKeyHint, placeholder,
  autoComplete, autoCapitalize, hasAutoCorrect, isDisabled, isReadOnly, isLabelHidden, width,
  description, isRequired, multiline = false, rows = 2, maxLength,
  controlXstyle, controlStyle, containerXstyle, containerStyle, size = 'md', status, ref, ...other}) {
  for (const key of Object.keys(other)) warn('TextInput: chưa chuyển prop ' + key);
  if (status && status.type !== 'error') warn('TextInput: chưa chuyển status ' + status.type);
  const error = status?.type === 'error' ? status : null;
  const [focused, setFocused] = useState(false);
  const form = useContext(Form);
  const fields = form?.fields;
  const inputRef = useRef(null);
  useImperativeHandle(ref, () => inputRef.current, [multiline]);
  useLayoutEffect(() => {
    if (!fields || isDisabled || isReadOnly) return;
    const input = inputRef.current;
    fields.add(input);
    return () => { fields.delete(input); };
  }, [fields, isDisabled, isReadOnly, multiline]);
  const advance = fields && enterKeyHint === 'next' && !onEnter;
  const required = useContext(RequiredFields);
  const {box, text, theme} = useStyles([{
    height: multiline ? Math.max(2, rows) * 24 + 16 : 'var(--size-element-' + size + ')', paddingHorizontal: 'var(--spacing-2)',
    borderWidth: 1, borderColor: error ? 'var(--color-border-error)' :
      focused ? 'var(--color-accent)' : 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-surface)',
    color: 'var(--color-text-primary)', fontSize: 'var(--text-body-size)',
  }, controlXstyle, controlStyle]);
  const {tokens} = theme;
  const pad = tokens['--spacing-2'];
  return <Div style={[{width, gap: 'var(--spacing-1)'}, containerXstyle, containerStyle]}>
    {!isLabelHidden && <FieldLabel label={label} isRequired={isRequired} description={description}/>}
    <View>
      <View style={[box, {flexDirection: 'row', alignItems: 'center', zIndex: 1},
        focused && {boxShadow: [{inset: true, offsetX: 0, offsetY: 0, blurRadius: 0,
          spreadDistance: 2, color: tokens['--color-accent-muted']}]}]}>
        <NativeTextInput ref={inputRef} accessibilityLabel={label}
          multiline={multiline} maxLength={maxLength} textAlignVertical={multiline ? 'top' : 'center'}
          accessibilityHint={[(isRequired ?? required) && 'Required', description, error?.message].filter(Boolean).join('. ') || undefined}
          value={value} placeholder={placeholder} placeholderTextColor={tokens['--color-text-secondary']}
          editable={!isDisabled && !isReadOnly} keyboardType={type === 'email' ? 'email-address' : 'default'}
          secureTextEntry={type === 'password'} autoComplete={autoComplete} enterKeyHint={enterKeyHint}
          importantForAutofill={autoComplete === 'off' ? 'no' : 'auto'}
          autoCapitalize={autoCapitalize ?? (type === 'text' ? 'sentences' : 'none')}
          autoCorrect={hasAutoCorrect ?? type === 'text'} underlineColorAndroid="transparent"
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onChange={event => onChange?.(event.nativeEvent.text, event)}
          submitBehavior={advance ? 'submit' : undefined}
          onSubmitEditing={advance ? () => focusNextInput(inputRef.current, fields, I18nManager.isRTL)
            : onEnter ?? (enterKeyHint === 'go' ? form?.onSubmit : undefined)}
          style={[{flex: 1, height: '100%', padding: 0, paddingVertical: multiline ? pad : 0, includeFontPadding: false}, fontStyle(text, theme.fonts)]}/>
        {error && <ErrorIcon color={tokens['--color-icon-error']}/>}
      </View>
      <Theme.Provider value={theme}>
        <AttachedFieldStatus status={error} size={size} radius={box.borderRadius}/>
      </Theme.Provider>
    </View>
  </Div>;
}
