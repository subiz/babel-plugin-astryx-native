import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Modal, Platform, Pressable, SafeAreaView, ScrollView, useWindowDimensions, View} from 'react-native';
import GorhomBottomSheet, {BottomSheetBackdrop, BottomSheetScrollView} from '@gorhom/bottom-sheet';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {FullWindowOverlay} from 'react-native-screens';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme as useNativeTheme} from './runtime';
export {ToastProvider as LayerProvider, useToast} from './layout';
import {SheetIconScale} from './sheet-scale';
export {useSheetIconSize} from './sheet-scale';
// Tooltip: the trigger alone (see source.cjs nativeSurfaces).
export {Tooltip} from './runtime';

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
// Bottom sheets on screen (shown or still sliding away), and what waits for them to be gone: a menu row's action runs
// once the sheet is gone, as a UIKit action sheet's handlers do. On Android the sheet is a Modal; on iOS a window
// overlay, which would cover a picker or share sheet presented while it is still on screen.
let sheetsOnScreen = 0;
let afterSheetsQueue = [];
export function afterSheets(run) {
  if (sheetsOnScreen === 0) run();
  else afterSheetsQueue.push(run);
}
function sheetGone() {
  sheetsOnScreen = Math.max(0, sheetsOnScreen - 1);
  if (sheetsOnScreen > 0) return;
  const queue = afterSheetsQueue;
  afterSheetsQueue = [];
  for (const run of queue) run();
}
// A menu row whose selection closes the sheet: its onClick waits for the sheet to be gone (see afterSheets).
export function afterSheetsItem(item) {
  if (!item?.onClick || item.hasCloseOnSelect === false) return item;
  const {onClick} = item;
  return {...item, onClick: event => afterSheets(() => onClick(event))};
}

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
    if (isOpen) {
      setClosing(false);
      setShown(true);
    } else {
      setClosing(true);
      sheetRef.current?.close();
      focusBack.current?.current?.focus?.();
    }
  }, [isOpen]);
  const isDismissible = purpose === 'info';
  const latest = useRef(onOpenChange);
  useEffect(() => { latest.current = onOpenChange; });
  // Counted while mounted, so afterSheets() waits for it.
  useEffect(() => {
    if (!isShown) return;
    sheetsOnScreen += 1;
    return sheetGone;
  }, [isShown]);
  // Closing (a drag, the scrim or upstream) lets touches through at once, while the sheet still slides away: the app
  // behind takes the next tap. Closed: unmount, and tell upstream when it was not its own doing.
  const [isClosing, setClosing] = useState(false);
  const animate = useCallback((fromIndex, toIndex) => {
    if (toIndex === -1) setClosing(true);
  }, []);
  const closed = useCallback(() => {
    setShown(false);
    setClosing(false);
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
  const sheet = <GestureHandlerRootView style={{flex: 1}} pointerEvents={isClosing ? 'none' : 'box-none'}>
    <GorhomBottomSheet ref={sheetRef} index={0}
      enableDynamicSizing={!tall && fixed == null}
      snapPoints={tall ? ['90%'] : fixed != null ? [fixed + insets.bottom] : undefined}
      maxDynamicContentSize={screen.height * 0.9}
      enablePanDownToClose={isDismissible} onAnimate={animate} onClose={closed}
      backdropComponent={hasScrim ? renderBackdrop : null}
      backgroundStyle={{backgroundColor: tokens['--color-background-surface'], borderTopLeftRadius: radius,
        borderTopRightRadius: radius}}
      handleIndicatorStyle={{backgroundColor: tokens['--color-border'] ?? '#d4d4d4', width: 36}}>
      <BottomSheetScrollView accessibilityLabel={label} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{paddingHorizontal: inset, paddingTop: inset, paddingBottom: inset + insets.bottom}}>
        <SheetIconScale>{children}</SheetIconScale>
      </BottomSheetScrollView>
    </GorhomBottomSheet>
  </GestureHandlerRootView>;
  // iOS: a window overlay, not a Modal. A presented Modal takes every touch until iOS has dismissed it, so a tap
  // right after closing (the next chip) was lost; the overlay only takes touches where it draws, none once closing.
  // Being no presented screen either, a picker can open right after it.
  if (Platform.OS === 'ios') {
    return <FullWindowOverlay unstable_accessibilityContainerViewIsModal={!isClosing}>{sheet}</FullWindowOverlay>;
  }
  return <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => {
    if (isDismissible) sheetRef.current?.close();
  }}>{sheet}</Modal>;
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
