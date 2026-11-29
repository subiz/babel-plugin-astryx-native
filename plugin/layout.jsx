import {HStack, VStack} from '@astryxdesign/core/Stack';
import React, {Children, createContext, useContext, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Keyboard, Modal, Pressable, ScrollView, View} from 'react-native';
import {Div, Inline, Text, useTheme} from './runtime';

export function Center({height, width, children}) {
  return <Div style={{flex: height === '100dvh' ? 1 : undefined, height: height === '100dvh' ? undefined : height,
    width, justifyContent: 'center', alignItems: 'center'}}>{children}</Div>;
}

export function VisuallyHidden({as, children}) {
  return <View style={{position: 'absolute', width: 1, height: 1, overflow: 'hidden'}}>
    <Inline accessibilityRole={as === 'h1' ? 'header' : undefined} style={{color: 'transparent'}}>{children}</Inline>
  </View>;
}

export function Dialog({isOpen, isInline, width, onOpenChange, children}) {
  const {tokens} = useTheme();
  if (!isOpen) return null;
  const panel = <View style={{width, maxWidth: '100%', maxHeight: '100%', flexShrink: 1,
    borderRadius: tokens['--radius-container'], backgroundColor: tokens['--color-background-surface'],
    boxShadow: [{offsetX: 0, offsetY: 4, blurRadius: 6, color: tokens['--color-shadow']},
      {offsetX: 0, offsetY: 12, blurRadius: 24, color: tokens['--color-shadow']}],
    overflow: 'hidden'}}>{children}</View>;
  if (isInline) return panel;
  return <Modal transparent visible onRequestClose={() => onOpenChange?.(false)}>
    <Div style={{flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'var(--color-overlay)'}}>{panel}</Div>
  </Modal>;
}

const LayoutOptions = createContext({padding: 0, divider: false});
export function Layout({header, content, footer, padding, defaultHasDividers}) {
  return <LayoutOptions.Provider value={{padding, divider: defaultHasDividers}}>
    <View style={{flexShrink: 1}}>{header}{content}{footer}</View>
  </LayoutOptions.Provider>;
}

function LayoutBar({hasDivider, children, footer}) {
  const {padding, divider} = useContext(LayoutOptions);
  const {tokens} = useTheme();
  return <View style={{paddingHorizontal: tokens['--spacing-' + padding], paddingVertical: footer ? tokens['--spacing-' + padding] : 8,
    [footer ? 'borderTopWidth' : 'borderBottomWidth']: (hasDivider ?? divider) ? 1 : 0,
    borderColor: tokens['--color-border']}}>{children}</View>;
}
export function LayoutFooter(props) { return <LayoutBar {...props} footer/>; }
export function LayoutHeader(props) { return <LayoutBar {...props}/>; }
export function LayoutContent({children}) {
  const {padding} = useContext(LayoutOptions);
  const {tokens} = useTheme();
  return <ScrollView style={{flexGrow: 0, flexShrink: 1}} keyboardShouldPersistTaps="handled"
    contentContainerStyle={{paddingHorizontal: tokens['--spacing-' + padding], paddingVertical: 12}}>{children}</ScrollView>;
}

export function DialogHeader({title, onOpenChange, hasDivider}) {
  return <LayoutHeader hasDivider={hasDivider}><HStack hAlign="between" vAlign="center">
    <Text as="h2" type="heading-2">{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}
      onPress={() => onOpenChange?.(false)} style={{width: 36, height: 36, justifyContent: 'center', alignItems: 'center'}}>
      <Inline style={{fontSize: 26, lineHeight: 30, color: 'var(--color-icon-primary)'}}>×</Inline>
    </Pressable>
  </HStack></LayoutHeader>;
}

export function StackItem({size, children}) {
  return <Div style={{flex: size === 'fill' ? 1 : undefined}}>{children}</Div>;
}

const Progress = createContext({});
export function Stepper({activeStep, label, children}) {
  const [width, setWidth] = useState(0);
  const steps = Children.toArray(children);
  const compact = width > 0 && width < 112 * steps.length;
  const current = steps.find(child => child.props.step === activeStep);
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{text: `Step ${activeStep + 1} of ${steps.length}, ${current?.props.label}`}}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <Progress.Provider value={{activeStep, compact}}>
      <HStack gap={1}>{children}</HStack>
      {compact && current && <HStack hAlign="center"><StepLabel step={activeStep} label={current.props.label}
        activeStep={activeStep} status={current.props.status}/></HStack>}
    </Progress.Provider>
  </View>;
}

function StepLabel({step, label, activeStep, status}) {
  const current = step === activeStep;
  const color = status === 'error' ? '--color-error' : '--color-accent';
  const ink = 'var(' + color + ')';
  return <HStack gap={2} vAlign="center" xstyle={{paddingHorizontal: 4, paddingVertical: 4}}>
    <Div style={{width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
      backgroundColor: 'var(--color-neutral)', borderWidth: current ? 2 : 0, borderColor: ink}}>
      {current ? <Div style={{width: 8, height: 8, borderRadius: 4, backgroundColor: ink}}/>
        : <Inline style={{fontSize: 11, color: 'var(--color-text-secondary)'}}>{step < activeStep ? '✓' : step + 1}</Inline>}
    </Div>
    <Text color={current ? 'primary' : 'secondary'} weight={current ? 'semibold' : undefined}
      xstyle={{flexShrink: 1}}>{label}</Text>
  </HStack>;
}

export function Step({step, label, status}) {
  const {activeStep, compact} = useContext(Progress);
  const color = status === 'error' ? '--color-error' : step <= activeStep ? '--color-accent' : '--color-border-emphasized';
  return <VStack gap={1} xstyle={{flex: 1}}>
    <Div style={{height: 4, borderRadius: 2, backgroundColor: 'var(' + color + ')'}}/>
    {!compact && <StepLabel {...{step, label, activeStep, status}}/>}
  </VStack>;
}

const ToastContext = createContext(null);
export function ToastProvider({children}) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  function showToast({body}) {
    Keyboard.dismiss();
    setToast(body);
    AccessibilityInfo.announceForAccessibility(body);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 5000);
  }
  return <ToastContext.Provider value={showToast}>{children}
    {!!toast && <View pointerEvents="none" style={{position: 'absolute', top: 8, left: 16, right: 16}}>
      <Div style={{padding: 12, borderRadius: 'var(--radius-element)', backgroundColor: 'var(--color-background-inverted)'}}>
        <Inline style={{color: 'var(--color-on-dark)'}}>{toast}</Inline>
      </Div>
    </View>}
  </ToastContext.Provider>;
}
export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw Error('Wrap the screen in ToastProvider to use Astryx toasts.');
  return show;
}
