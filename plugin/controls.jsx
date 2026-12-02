import React, {createContext} from 'react';
import {Switch, View} from 'react-native';
import {useTheme} from './runtime';

export const ChoiceFieldContext = createContext(null);

// A change event exposes the checkbox contract consumed by upstream Astryx.
// Keep cancellation live: spreading a SyntheticEvent loses its prototype and
// copying defaultPrevented before onChange breaks changeAction cancellation.
export function changeChoice(props, checked, nativeEvent) {
  const busy = props['aria-busy'] === true || props['aria-busy'] === 'true';
  const disabled = props.disabled || props['aria-disabled'] === true || props['aria-disabled'] === 'true';
  if (disabled || busy || checked === !!props.checked) return;
  const target = {id: props.id, name: props.name, type: 'checkbox', checked, value: props.value ?? 'on'};
  let prevented = !!nativeEvent?.defaultPrevented;
  const event = {type: 'change', target, currentTarget: target, nativeEvent: nativeEvent?.nativeEvent,
    get defaultPrevented() { return prevented; },
    preventDefault() { prevented = true; nativeEvent?.preventDefault?.(); },
    stopPropagation() { nativeEvent?.stopPropagation?.(); },
    persist() {}, isDefaultPrevented() { return prevented; }};
  props.onChange?.(event);
}

// Associate native labels and descriptions by React context, without DOM refs.
export function ChoiceField({control, children}) {
  return <ChoiceFieldContext.Provider value={control.props}>{children}</ChoiceFieldContext.Provider>;
}

export function SwitchInput(props) {
  const {tokens} = useTheme();
  const {label, description, disabledMessage, isDisabled, size, indicator, status} = props;
  const busy = !!props['aria-busy'];
  const disabled = !!isDisabled || busy;
  const hint = [description, status?.message, isDisabled && disabledMessage].filter(Boolean).join('. ');
  return <View style={{flexDirection: 'row', alignItems: 'center', gap: tokens['--spacing-1']}}>
    <Switch nativeID={props.id} value={!!props.checked} disabled={disabled}
      accessibilityLabel={props['aria-label'] ?? label}
      accessibilityLabelledBy={props['aria-labelledby']}
      accessibilityHint={hint || undefined}
      accessibilityRole="switch"
      accessibilityState={{checked: !!props.checked, disabled: !!isDisabled, busy}}
      aria-required={props['aria-required']} aria-invalid={props['aria-invalid']}
      onFocus={props.onFocus} onBlur={props.onBlur}
      onChange={event => changeChoice(props, event.nativeEvent.value, event)}
      trackColor={{false: tokens['--color-border-emphasized'], true: tokens['--color-accent']}}
      thumbColor={tokens['--color-background-surface']}
      ios_backgroundColor={tokens['--color-border-emphasized']}
      style={{opacity: isDisabled ? 0.5 : 1, ...(size === 'sm' ? {transform: [{scale: 0.8}]} : {})}}/>
    {indicator && <View pointerEvents="none" accessible={false}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{indicator}</View>}
  </View>;
}
