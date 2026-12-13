import React, {useEffect, useRef} from 'react';
import {AccessibilityInfo, Modal, Pressable, SafeAreaView, ScrollView, View} from 'react-native';
import {useTheme as useNativeTheme} from './runtime';
export {ToastProvider as LayerProvider, useToast} from './layout';

function Surface({isOpen, onOpenChange, finalFocusRef, label, children, sheet, hasScrim = true,
  isInline, height, width, purpose, drawer}) {
  const {tokens} = useNativeTheme();
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !isOpen) finalFocusRef?.current?.focus?.();
    wasOpen.current = isOpen;
  }, [isOpen, finalFocusRef]);
  if (!isOpen) return null;
  const dismiss = () => { if (purpose !== 'required') onOpenChange?.(false); };
  const panel = <View accessibilityLabel={label} style={{backgroundColor: tokens['--color-background-surface'],
    maxHeight: '94%', height: drawer ? '90%' : undefined, width: sheet || drawer ? '100%' : width, maxWidth: '100%', borderRadius: tokens['--radius-container']}}>
    {sheet ? <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow: 0, height: height === 'tall' ? '90%' : undefined}}>{children}</ScrollView> : children}
  </View>;
  if (isInline) return panel;
  return <Modal visible transparent onRequestClose={dismiss} animationType={sheet ? 'slide' : 'fade'}>
    <SafeAreaView accessibilityViewIsModal style={{flex: 1, justifyContent: sheet ? 'flex-end' : 'center', alignItems: 'center',
      backgroundColor: hasScrim ? '#0006' : 'transparent'}}>
      <Pressable accessible={false} style={{position: 'absolute', inset: 0}} onPress={dismiss}/>
      {panel}
    </SafeAreaView>
  </Modal>;
}

export function BottomSheet(props) { return <Surface {...props} sheet/>; }
export function Dialog(props) { return <Surface {...props}/>; }
export function Drawer(props) { return <Surface {...props} drawer/>; }

function announce(message) {
  if (message) AccessibilityInfo.announceForAccessibility(message);
}
export function useAnnounce() { return announce; }

export function useAnnounceRenderedText(ref, shown, occasion, {fallbackText, skipFirstRender, announce: speak = announce, politeness} = {}) {
  const first = useRef(true);
  useEffect(() => {
    if (shown && fallbackText && !(first.current && skipFirstRender)) speak(fallbackText, politeness);
    first.current = false;
  }, [shown, occasion, fallbackText, skipFirstRender, speak, politeness]);
}

// Astryx resolves 'adaptive' to its bottom sheet on a compact touch screen and keeps 'popover' anchored to the
// trigger. Native views have no anchored top layer, so every presentation that can be a sheet becomes one; callers
// without a sheet form (a DropdownMenu without `items`) keep their popover path.
export function useAdaptivePresentation(presentation) {
  return presentation === 'popover' || presentation === 'adaptive' ? 'bottom-sheet' : presentation;
}

export function useThemeName() { return 'neutral'; }
export function useTheme() {
  const {mode, tokens} = useNativeTheme();
  return React.useMemo(() => ({name: 'neutral', mode, tokens,
    token: name => String(tokens[name] ?? '')}), [mode, tokens]);
}
