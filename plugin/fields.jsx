import {HStack, VStack} from '@astryxdesign/core/Stack';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import React, {createContext, useContext, useState} from 'react';
import {Modal, Platform, Pressable, Switch as NativeSwitch, View} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {AttachedFieldStatus, Div, Button, FieldLabel, Inline, Path, Svg, Text, TextInput, useTheme} from './runtime';

export function FieldStatus({message, type = 'error'}) {
  if (!message) return null;
  return <Div style={{flexShrink: 1, paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 'var(--radius-inner)', backgroundColor: 'var(--color-' + type + '-muted)'}}>
    <Inline accessibilityRole="alert" accessibilityLiveRegion="polite" style={{
      fontSize: 'var(--text-supporting-size)', color: 'var(--color-on-' + type + '-muted)'}}>{message}</Inline>
  </Div>;
}

export function Field({label, isLabelHidden = false, isRequired, description, status, statusVariant = 'detached', children}) {
  return <VStack gap={1}>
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

function Choice({value, label, description}) {
  const group = useContext(Group);
  const {tokens} = useTheme();
  const multi = Array.isArray(group.value);
  const checked = multi ? group.value.includes(value) : group.value === value;
  const segmented = group.segmented;
  return <Pressable accessibilityRole={multi ? 'checkbox' : 'radio'}
    accessibilityLabel={label} accessibilityState={{checked}}
    onPress={() => group.onChange?.(multi ? toggle(group.value, value) : value)}
    style={{flex: segmented ? 1 : undefined, flexDirection: 'row', alignItems: 'center', gap: 8,
      minHeight: segmented ? 34 : 44, justifyContent: segmented ? 'center' : 'flex-start',
      paddingHorizontal: 8, paddingVertical: segmented ? 6 : 4, borderRadius: tokens['--radius-element'],
      backgroundColor: checked ? tokens[segmented ? '--color-background-surface' : '--color-accent-muted'] : 'transparent'}}>
    {!segmented && <View style={{width: 20, height: 20, alignItems: 'center', justifyContent: 'center',
      borderWidth: 1.5, borderRadius: 6, borderColor: tokens[checked ? '--color-accent' : '--color-border-emphasized'],
      backgroundColor: tokens[checked ? '--color-accent' : '--color-background-surface']}}>
      {checked && <Svg width={14} height={14} viewBox="0 0 16 16">
        <Path d="m3 8 3 3 7-7" fill="none" stroke={tokens['--color-on-accent']} strokeWidth={2}/>
      </Svg>}
    </View>}
    <VStack xstyle={{flexShrink: 1}}>
      <Text>{label}</Text>
      {!!description && <Text type="supporting">{description}</Text>}
    </VStack>
  </Pressable>;
}
export {Choice as CheckboxListItem, Choice as SegmentedControlItem};

function Trigger({label, text, onPress, expanded, invalid, children}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{text}}
    accessibilityState={expanded == null ? undefined : {expanded}} onPress={onPress}>
    <Div style={{minHeight: 'var(--size-element-md)', paddingHorizontal: 8, paddingVertical: 4, gap: 4,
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

export function Selector({label, value, options, onChange, hasSearch, triggerDisplay, ...field}) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const multi = Array.isArray(value);
  const selected = options.filter(option => multi ? value.includes(option.value) : option.value === value);
  const text = selected.map(option => option.label).join(', ') || 'Select…';
  function change(next) {
    onChange?.(next);
    if (!multi) setExpanded(false);
  }
  return <Field label={label} {...field}>
    <Trigger label={label} text={text} invalid={!!field.status} expanded={expanded}
      onPress={() => {setExpanded(!expanded); setQuery('');}}>
      {triggerDisplay === 'badges' && selected.length ? <HStack gap={1} wrap="wrap" xstyle={{flexShrink: 1}}>
        {selected.map(option => <Text key={option.value} type="supporting" xstyle={{paddingHorizontal: 6,
          backgroundColor: 'var(--color-neutral)', borderRadius: 'var(--radius-inner)'}}>{option.label}</Text>)}
      </HStack> : undefined}
    </Trigger>
    {expanded && <VStack gap={1} xstyle={{padding: 6, borderRadius: 'var(--radius-element)',
      borderWidth: 1, borderColor: 'var(--color-border-emphasized)'}}>
      {hasSearch && <TextInput label={'Search ' + label.toLowerCase()} isLabelHidden placeholder="Search…"
        value={query} onChange={setQuery}/>}
      <Group.Provider value={{value, onChange: change}}>
        {options.filter(option => option.label.toLowerCase().includes(query.trim().toLowerCase()))
          .map(option => <Choice key={option.value} {...option}/>)}
      </Group.Provider>
      {multi && <Button label="Done" onClick={() => setExpanded(false)}/>}
    </VStack>}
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

// Touch geometry from Astryx Switch. Neutral maps the off track to the emphasized border.
const switchSizes = {
  sm: {width: 32, height: 20, on: 16, off: 14},
  md: {width: 40, height: 24, on: 20, off: 16},
};
export function Switch({label, value, onChange, size = 'md', labelPosition = 'end', labelSpacing = 'hug', isDisabled}) {
  const {tokens} = useTheme();
  const {width, height, on, off} = switchSizes[size] ?? switchSizes.md;
  const diameter = value ? on : off;
  return <Pressable accessibilityRole="switch" accessibilityLabel={label}
    accessibilityState={{checked: !!value, disabled: !!isDisabled}} disabled={isDisabled}
    onPress={event => onChange?.(!value, event)} hitSlop={{top: 8, bottom: 8}}
    style={{flexDirection: labelPosition === 'start' ? 'row-reverse' : 'row', alignItems: 'center',
      justifyContent: labelSpacing === 'spread' ? 'space-between' : 'flex-start', gap: tokens['--spacing-2']}}>
    <View style={{width, height, borderRadius: tokens['--radius-full'], overflow: 'hidden',
      alignItems: 'center', justifyContent: 'center', opacity: isDisabled ? 0.5 : 1}}>
      {/* Keep native drag handling under the opaque Astryx track. The row owns accessibility. */}
      <NativeSwitch accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        value={value} disabled={isDisabled} onValueChange={onChange} style={{position: 'absolute'}}/>
      <View pointerEvents="none" style={{width, height, borderRadius: tokens['--radius-full'],
        flexDirection: 'row', alignItems: 'center', justifyContent: value ? 'flex-end' : 'flex-start',
        paddingHorizontal: (height - diameter) / 2,
        backgroundColor: tokens[value ? '--color-accent' : '--color-border-emphasized']}}>
        <View style={{width: diameter, height: diameter, borderRadius: diameter / 2,
          backgroundColor: tokens['--color-background-surface']}}/>
      </View>
    </View>
    <Text type="label" weight="semibold" color={isDisabled ? 'disabled' : 'primary'} xstyle={{flexShrink: 1}}>{label}</Text>
  </Pressable>;
}
export function Banner({title, description, status = 'info'}) {
  return <VStack padding={3} gap={1} xstyle={{borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-' + status + '-muted)'}}>
    <Text weight="semibold">{title}</Text><Text type="supporting">{description}</Text>
  </VStack>;
}
