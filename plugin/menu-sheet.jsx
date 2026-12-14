import React, {useContext, useEffect, useRef, useState} from 'react';
import {Modal, StyleSheet} from 'react-native';
import GorhomBottomSheet, {BottomSheetScrollView} from '@gorhom/bottom-sheet';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';
import {useTheme} from './runtime';
import {Backdrop, SheetBackground} from './selector-sheet';

// The BottomSheet that DropdownMenu's touch menu (MenuBottomSheet) opens on mobile: the gorhom sheet, as the native
// selector uses, so the actions drag, snap and dismiss like a platform action sheet. It hugs its rows up to three
// quarters of the screen, then scrolls. Upstream DropdownMenu still owns the open state, the heading, sub-menus and
// the rows; this only presents them. A drag down, a backdrop tap or the back button close it through
// `onOpenChange(false)`, as Escape and a scrim press do upstream.
export function BottomSheet({isOpen, onOpenChange, finalFocusRef, label, purpose, children}) {
  const {tokens} = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  const [height, setHeight] = useState(0);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !isOpen) finalFocusRef?.current?.focus?.();
    wasOpen.current = isOpen;
  }, [isOpen, finalFocusRef]);
  if (!isOpen) return null;
  const dismiss = () => {
    if (purpose !== 'required') onOpenChange?.(false);
  };
  return <Modal transparent visible onRequestClose={dismiss} statusBarTranslucent navigationBarTranslucent>
    <GestureHandlerRootView style={styles.fill} onLayout={({nativeEvent}) => setHeight(nativeEvent.layout.height)}>
      {height > 0 && <GorhomBottomSheet enableDynamicSizing maxDynamicContentSize={Math.floor(height * 0.75)}
        enablePanDownToClose={purpose !== 'required'} onClose={dismiss} backdropComponent={Backdrop}
        accessible={false} backgroundComponent={SheetBackground}
        backgroundStyle={{backgroundColor: tokens['--color-background-surface'], borderRadius: tokens['--radius-container']}}
        handleIndicatorStyle={{backgroundColor: tokens['--color-border-emphasized']}}>
        <BottomSheetScrollView accessibilityViewIsModal accessibilityLabel={label} onAccessibilityEscape={dismiss}
          contentContainerStyle={{paddingBottom: (insets?.bottom ?? 0) + 12}}>
          {children}
        </BottomSheetScrollView>
      </GorhomBottomSheet>}
    </GestureHandlerRootView>
  </Modal>;
}

const styles = StyleSheet.create({
  fill: {flex: 1},
});
