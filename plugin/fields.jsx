import {Switch} from '@astryxdesign/core/Switch';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import React, {createContext, useCallback, useContext, useEffect, useImperativeHandle, useState} from 'react';
import {Modal, Platform, Pressable, View} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {SelectorSheet} from './selector-sheet';
import {AttachedFieldStatus, Div, Button, FieldLabel, Inline, Path, Svg, Text, TextInput, useTheme, valueOf} from './runtime';

export function FieldStatus({message, type = 'error'}) {
  if (!message) return null;
  return <Div style={{flexShrink: 1, paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--color-' + type + '-muted)'}}>
    <Inline accessibilityRole="alert" accessibilityLiveRegion="polite" style={{
      fontSize: 'var(--text-supporting-size)', color: 'var(--color-on-' + type + '-muted)'}}>{message}</Inline>
  </Div>;
}

export function Field({label, isLabelHidden = false, isRequired, description, status, statusVariant = 'detached', width, children}) {
  return <VStack gap={1} width={width}>
    {!isLabelHidden && <FieldLabel label={label} isRequired={isRequired} description={description}/>}
    {statusVariant === 'attached' ? <View>
      <View style={{zIndex: 1}}>{children}</View>
      <AttachedFieldStatus status={status}/>
    </View> : <>
      {children}
      {statusVariant === 'detached' && status && <FieldStatus {...status}/>}
    </>}
  </VStack>;
}

const Group = createContext(null);
function ChoiceGroup({label, value, onChange, children, status, segmented, isRequired, description}) {
  const list = <Group.Provider value={{value, onChange, segmented}}>
    {segmented ? <HStack gap={1} xstyle={{padding: 3, borderRadius: 'var(--radius-element)',
      backgroundColor: 'var(--color-neutral)'}}>{children}</HStack> : <VStack gap={0.5}>{children}</VStack>}
  </Group.Provider>;
  return segmented ? list : <Field {...{label, status, isRequired, description}}>{list}</Field>;
}

export const CheckboxList = ChoiceGroup;
export {RadioList, RadioListItem};
export function SegmentedControl(props) { return <ChoiceGroup {...props} segmented/>; }

function toggle(values, item) {
  return values.includes(item) ? values.filter(value => value !== item) : [...values, item];
}

function Choice({value, label, description, isDisabled, rowHeight, content}) {
  const group = useContext(Group);
  const {tokens} = useTheme();
  const multi = Array.isArray(group.value);
  const checked = multi ? group.value.includes(value) : group.value === value;
  const segmented = group.segmented;
  const inSelector = rowHeight !== undefined;
  const paddingVertical = inSelector ? (multi ? 2 : 3) : segmented ? 6 : 4;
  const showCheckmark = inSelector && !multi;
  const showSelectionBackground = checked && (!inSelector || !multi);
  const selectionBackground = segmented ? '--color-background-surface'
    : inSelector ? '--color-neutral' : '--color-accent-muted';
  return <Pressable accessibilityRole={multi ? 'checkbox' : 'radio'}
    accessibilityLabel={label} accessibilityState={{checked, disabled: isDisabled}} disabled={isDisabled}
    onPress={() => group.onChange?.(multi ? toggle(group.value, value) : value)}
    style={{flex: segmented ? 1 : undefined, flexDirection: 'row', alignItems: 'center', gap: 8,
      minHeight: rowHeight ?? (segmented ? 34 : 44), opacity: isDisabled ? 0.5 : 1,
      justifyContent: segmented ? 'center' : 'flex-start',
      paddingHorizontal: 8, paddingVertical, borderRadius: valueOf(tokens['--radius-element'], tokens),
      backgroundColor: showSelectionBackground ? tokens[selectionBackground] : 'transparent'}}>
    {!segmented && !showCheckmark && <View style={{width: 20, height: 20, alignItems: 'center', justifyContent: 'center',
      borderWidth: 1.5, borderRadius: 6, borderColor: tokens[checked ? '--color-accent' : '--color-border-emphasized'],
      backgroundColor: tokens[checked ? '--color-accent' : '--color-background-surface']}}>
      {checked && <Svg width={14} height={14} viewBox="0 0 16 16">
        <Path d="m3 8 3 3 7-7" fill="none" stroke={tokens['--color-on-accent']} strokeWidth={2}/>
      </Svg>}
    </View>}
    {/* A caller's own row content (a Token, an avatar and name) keeps its own width, as in the web's option row. */}
    <VStack hAlign={content ? 'start' : undefined} xstyle={{flex: inSelector ? 1 : undefined, flexShrink: 1}}>
      {content ?? <>
        <Text>{label}</Text>
        {!!description && <Text type="supporting">{description}</Text>}
      </>}
    </VStack>
    {showCheckmark && checked && <Svg width={20} height={20} viewBox="0 0 16 16">
      <Path d="m3 8 3 3 7-7" fill="none" stroke={tokens['--color-text-accent']} strokeWidth={2}/>
    </Svg>}
  </Pressable>;
}
export {Choice as CheckboxListItem, Choice as SegmentedControlItem};

function Trigger({label, text, onPress, expanded, invalid, isDisabled, size = 'md', children}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{text}}
    accessibilityState={{expanded, disabled: isDisabled}} disabled={isDisabled} onPress={onPress}>
    <Div style={{minHeight: 'var(--size-element-' + size + ')', opacity: isDisabled ? 0.5 : 1,
      paddingHorizontal: 8, paddingVertical: 4, gap: 4,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      borderWidth: 1, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-surface)',
      borderColor: invalid ? 'var(--color-border-error)' : 'var(--color-border-emphasized)'}}>
      {children ?? <Text xstyle={{flexShrink: 1}}>{text}</Text>}
      <Svg width={16} height={16} viewBox="0 0 16 16">
        <Path d={expanded ? 'm4 10 4-4 4 4' : 'm4 6 4 4 4-4'} fill="none" stroke="currentColor" strokeWidth={1.5}/>
      </Svg>
    </Div>
  </Pressable>;
}

// Astryx Selector/MultiSelector on mobile: the field opens a native sheet. Like upstream, a caller may draw its own
// trigger (`renderTrigger(triggerProps)`, e.g. an avatar stack or a ghost "+ Label" button) and open or close the
// sheet from outside (`handleRef.current.open()` / `.close()`); `onOpenChange` follows the sheet. `hasSearch` forces
// the search field (default: 10 options or more), `hasCreate` offers the typed query as a new option, answered by
// `onChange(value, {type: 'create', query})`. `{type: 'divider'}` entries separate groups of options.
export function Selector({label, value, options = [], onChange, triggerDisplay, renderOption, renderValue, formatValue,
  isDisabled, isReadOnly, size, placeholder = 'Select…', searchPlaceholder = 'Search…', renderTrigger, handleRef,
  onOpenChange, hasSearch: hasSearchProp, hasCreate = false, emptySearchText = 'No results', ...field}) {
  const {tokens} = useTheme();
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const multi = Array.isArray(value);
  const rowHeight = multi ? 40 : 44;
  const choices = options.filter(option => option?.type !== 'divider');
  const hasSearch = hasSearchProp ?? choices.length >= 10;
  const selected = choices.filter(option => multi ? value.includes(option.value) : option.value === value);
  const formatted = selected.length ? (multi ? formatValue?.(selected) : renderValue?.(selected[0])) : undefined;
  const formattedText = typeof formatted === 'string' || typeof formatted === 'number' ? String(formatted) : undefined;
  const text = formattedText ?? (selected.map(option => option.label).join(', ') || placeholder);
  const triggerContent = formattedText === undefined ? formatted : <Text xstyle={{flexShrink: 1}}>{formattedText}</Text>;
  const typed = hasSearch ? query.trim() : '';
  const normalizedQuery = typed.toLowerCase();
  // While searching, dividers drop out with the options they separate.
  const visibleOptions = normalizedQuery
    ? choices.filter(option => String(option.label ?? '').toLowerCase().includes(normalizedQuery))
    : options;
  const canCreate = hasCreate && !!typed && !choices.some(option => String(option.label ?? '').toLowerCase() === normalizedQuery);
  const unavailable = isDisabled || isReadOnly;
  const isOpen = expanded && !unavailable;
  const setOpen = useCallback(next => {
    setExpanded(next);
    onOpenChange?.(next);
  }, [onOpenChange]);
  useEffect(() => {
    if (unavailable) setExpanded(false);
  }, [unavailable]);
  const close = useCallback(() => setOpen(false), [setOpen]);
  const open = useCallback(() => {
    if (unavailable) return;
    setQuery('');
    setOpen(true);
  }, [unavailable, setOpen]);
  useImperativeHandle(handleRef, () => ({open, close}), [open, close]);

  function change(next) {
    if (!isOpen) return;
    if (!multi) close();
    onChange?.(next);
  }
  function create() {
    if (!multi) close();
    onChange?.(value, {type: 'create', query: typed});
    setQuery('');
  }
  const sheet = isOpen && <SelectorSheet label={multi ? `${label} (${value.length})` : label}
    onClose={close} optionCount={options.length + (hasCreate ? 1 : 0)} rowHeight={rowHeight}
    search={hasSearch ? {label: searchPlaceholder, value: query, onChangeText: setQuery} : undefined}>
    <Group.Provider value={{value, onChange: change}}>
      {canCreate && <Pressable accessibilityRole="button" onPress={create}
        style={{minHeight: rowHeight, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8}}>
        <Text color="secondary">+</Text>
        <Text>{typed}</Text>
      </Pressable>}
      {visibleOptions.length ? visibleOptions.map((option, index) => {
        if (option?.type === 'divider') return <View key={'divider-' + index} style={{height: 1, marginVertical: 6,
          backgroundColor: tokens['--color-border'] ?? '#e5e5e5'}}/>;
        const content = renderOption?.(option);
        return <Choice key={option.value} {...option} isDisabled={option.disabled} rowHeight={rowHeight}
          content={typeof content === 'string' || typeof content === 'number' ? <Text>{content}</Text> : content}/>;
      })
        : !canCreate && <Text accessibilityLiveRegion="polite" type="supporting" xstyle={{padding: 12}}>{emptySearchText}</Text>}
    </Group.Provider>
  </SelectorSheet>;
  if (renderTrigger) {
    return <>
      {renderTrigger({onClick: open, 'aria-haspopup': 'listbox', 'aria-expanded': isOpen, isDisabled: unavailable})}
      {sheet}
    </>;
  }
  return <Field label={label} {...field}>
    <Trigger label={label} text={text} invalid={!!field.status} expanded={isOpen} size={size} isDisabled={isDisabled}
      onPress={unavailable ? undefined : open}>
      {triggerContent ?? (triggerDisplay === 'badges' && selected.length ? <HStack gap={1} wrap="wrap" xstyle={{flexShrink: 1}}>
        {selected.map(option => <Text key={option.value} type="supporting" xstyle={{paddingHorizontal: 6,
          backgroundColor: 'var(--color-neutral)', borderRadius: 'var(--radius-inner)'}}>{option.label}</Text>)}
      </HStack> : undefined)}
    </Trigger>
    {sheet}
  </Field>;
}
export const MultiSelector = Selector;

const twoDigits = n => String(n).padStart(2, '0');
function DateTimeField({mode, label, value, onChange, statusVariant = 'attached', ...field}) {
  const [draft, setDraft] = useState(null);
  const isDate = mode === 'date';
  function open() {
    const date = new Date();
    if (value) {
      const parts = value.split(isDate ? '-' : ':').map(Number);
      if (isDate) date.setFullYear(parts[0], parts[1] - 1, parts[2]);
      else date.setHours(parts[0], parts[1], 0, 0);
    }
    setDraft(date);
  }
  function commit(date) {
    onChange?.(isDate ? [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join('-')
      : [twoDigits(date.getHours()), twoDigits(date.getMinutes())].join(':'));
    setDraft(null);
  }
  return <Field label={label} statusVariant={statusVariant} {...field}>
    <Trigger label={label} text={value || (isDate ? 'Select date' : 'Select time')} onPress={open} invalid={!!field.status}/>
    {draft && (Platform.OS === 'ios'
      ? <Modal transparent visible onRequestClose={() => setDraft(null)}>
          <Div style={{flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'var(--color-overlay)'}}>
            <VStack padding={4} gap={2} xstyle={{backgroundColor: 'var(--color-background-surface)',
              borderRadius: 'var(--radius-container)'}}>
              <Text as="h2" type="heading-3">{label}</Text>
              <DateTimePicker mode={mode} value={draft} display="spinner" accessibilityLabel={label}
                onValueChange={(_, date) => setDraft(date)}/>
              <HStack hAlign="end" gap={2}><Button label="Cancel" onClick={() => setDraft(null)}/>
                <Button label="Done" variant="primary" onClick={() => commit(draft)}/></HStack>
            </VStack>
          </Div>
        </Modal>
      : <DateTimePicker mode={mode} value={draft} onDismiss={() => setDraft(null)}
          onValueChange={(_, date) => commit(date)}/>)}
  </Field>;
}
export function DateInput(props) { return <DateTimeField {...props} mode="date"/>; }
export function TimeInput(props) { return <DateTimeField {...props} mode="time"/>; }
export function TextArea(props) { return <TextInput {...props} multiline/>; }

// Compatibility export; behavior comes from the installed Astryx source.
export {Switch};
export function Banner({title, description, status = 'info'}) {
  return <VStack padding={3} gap={1} xstyle={{borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-' + status + '-muted)'}}>
    <Text weight="semibold">{title}</Text><Text type="supporting">{description}</Text>
  </VStack>;
}
