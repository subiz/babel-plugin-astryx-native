import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Modal, Pressable, SafeAreaView, ScrollView, useWindowDimensions, View} from 'react-native';
import GorhomBottomSheet, {BottomSheetBackdrop, BottomSheetScrollView} from '@gorhom/bottom-sheet';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme as useNativeTheme} from './runtime';
export {ToastProvider as LayerProvider, useToast} from './layout';
import {SheetIconScale} from './sheet-scale';
export {useSheetIconSize} from './sheet-scale';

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

// Astryx BottomSheet on mobile: a @gorhom/bottom-sheet panel instead of the upstream sheet, whose drag, snapping
// and scrim are browser gestures and CSS. Our own presentation, not a translation of upstream: the scrim covers the
// whole screen and fades, the panel slides up under a grab bar, sizes to its content (capped at 90% of the screen,
// or 90% for height="tall"), clears the home indicator, and drags down to close. It lives in its own Modal with its
// own gesture root, so an app needs no provider. Upstream keeps the open state and the content.
// purpose: 'info' (default) closes by drag and scrim tap; 'form' and 'required' block both.
export function BottomSheet({isOpen, onOpenChange, finalFocusRef, label, children, height, padding,
  purpose = 'info', hasScrim = true}) {
  const {tokens} = useNativeTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const sheetRef = useRef(null);
  // Mounted while open and while the close animation runs. It shows when upstream opens it (isOpen turning true)
  // and leaves when upstream closes it or the user does: a render that keeps isOpen as it was changes nothing.
  const [isShown, setShown] = useState(isOpen);
  const wasOpen = useRef(isOpen);
  const focusBack = useRef(finalFocusRef);
  focusBack.current = finalFocusRef;
  useEffect(() => {
    if (isOpen === wasOpen.current) return;
    wasOpen.current = isOpen;
    if (isOpen) setShown(true);
    else {
      sheetRef.current?.close();
      focusBack.current?.current?.focus?.();
    }
  }, [isOpen]);
  const isDismissible = purpose === 'info';
  const latest = useRef(onOpenChange);
  useEffect(() => { latest.current = onOpenChange; });
  // Closed by a drag, the scrim or upstream: unmount, and tell upstream when it was not its own doing.
  const closed = useCallback(() => {
    setShown(false);
    if (!wasOpen.current) return;
    wasOpen.current = false;
    latest.current?.(false);
  }, []);
  const renderBackdrop = useCallback(props => <BottomSheetBackdrop {...props} appearsOnIndex={0}
    disappearsOnIndex={-1} pressBehavior={isDismissible ? 'close' : 'none'} opacity={0.4}/>, [isDismissible]);
  if (!isShown) return null;
  const step = typeof padding === 'number' ? padding : 4;
  const inset = valueOfSpacing(tokens, step);
  const radius = Number(tokens['--radius-container']) || 12;
  const tall = height === 'tall';
  const fixed = typeof height === 'number' ? height : undefined;
  return <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => {
    if (isDismissible) sheetRef.current?.close();
  }}>
    <GestureHandlerRootView style={{flex: 1}}>
      <GorhomBottomSheet ref={sheetRef} index={0}
        enableDynamicSizing={!tall && fixed == null}
        snapPoints={tall ? ['90%'] : fixed != null ? [fixed + insets.bottom] : undefined}
        maxDynamicContentSize={screen.height * 0.9}
        enablePanDownToClose={isDismissible} onClose={closed}
        backdropComponent={hasScrim ? renderBackdrop : null}
        backgroundStyle={{backgroundColor: tokens['--color-background-surface'], borderTopLeftRadius: radius,
          borderTopRightRadius: radius}}
        handleIndicatorStyle={{backgroundColor: tokens['--color-border'] ?? '#d4d4d4', width: 36}}>
        <BottomSheetScrollView accessibilityLabel={label} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{paddingHorizontal: inset, paddingTop: inset, paddingBottom: inset + insets.bottom}}>
          <SheetIconScale>{children}</SheetIconScale>
        </BottomSheetScrollView>
      </GorhomBottomSheet>
    </GestureHandlerRootView>
  </Modal>;
}

// An Astryx spacing step (0, 0.5, 1 … 10) in points: the theme's --spacing-N, else 4 points a step.
function valueOfSpacing(tokens, step) {
  const value = Number(tokens['--spacing-' + String(step).replace('.', '-')]);
  return Number.isFinite(value) ? value : step * 4;
}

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
