import React, {useContext, useState} from 'react';
import {Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetTextInput,
} from '@gorhom/bottom-sheet';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {useSharedValue} from 'react-native-reanimated';
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';
import {Text, useTheme} from './runtime';

const containerOffset = {top: 0, bottom: 0, left: 0, right: 0};
const handleHeight = 24;

export function Backdrop(props) {
  return <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1}/>;
}

export function SheetBackground({style}) {
  // Keep taps on blank parts of the sheet from reaching the backdrop.
  return <View pointerEvents="auto" style={style}/>;
}

export function SelectorSheet({label, onClose, optionCount, rowHeight, search, children}) {
  const {tokens} = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  const [height, setHeight] = useState(0);
  const layout = useSharedValue({height: 0, offset: containerOffset});
  const bottom = insets?.bottom ?? 0;
  const contentHeight = handleHeight + 56 + Math.max(1, optionCount) * rowHeight
    + (search ? 52 : 0) + bottom + 12;
  const snapHeight = Math.min(contentHeight, Math.floor(height * 0.75));
  const sheetBodyStyle = Platform.OS === 'android'
    ? {height: Math.max(0, snapHeight - handleHeight)}
    : styles.fill;
  const borderColor = tokens['--color-border-emphasized'];

  function onLayout({nativeEvent}) {
    const nextHeight = nativeEvent.layout.height;
    // Use the visible Modal area, including any resize caused by the Android keyboard.
    layout.set({height: nextHeight, offset: containerOffset});
    setHeight(nextHeight);
  }

  return <Modal transparent visible onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <KeyboardAvoidingView style={styles.fill} behavior="height" enabled={!!search && Platform.OS === 'android'}>
      <GestureHandlerRootView style={styles.fill} onLayout={onLayout}>
        {snapHeight > 0 && <BottomSheet containerLayoutState={layout} snapPoints={[snapHeight]}
          enableDynamicSizing={false} enablePanDownToClose enableContentPanningGesture={false}
          onClose={onClose} backdropComponent={Backdrop} accessible={false}
          backgroundComponent={SheetBackground}
          backgroundStyle={{backgroundColor: tokens['--color-background-surface'], borderRadius: tokens['--radius-container']}}
          handleIndicatorStyle={{backgroundColor: borderColor}}
          keyboardBlurBehavior="restore" android_keyboardInputMode="adjustResize">
          <View accessibilityViewIsModal onAccessibilityEscape={onClose} style={sheetBodyStyle}>
            <View style={styles.header}>
              <Pressable accessible={false} onPress={Keyboard.dismiss}>
                <Text as="h2" type="heading-3">{label}</Text>
              </Pressable>
              {search && <View style={[styles.searchBorder, {borderColor, borderRadius: tokens['--radius-element']}]}>
                <BottomSheetTextInput accessibilityLabel={search.label} placeholder={search.label}
                  value={search.value} onChangeText={search.onChangeText} autoCorrect={false}
                  underlineColorAndroid="transparent" placeholderTextColor={tokens['--color-text-secondary']}
                  style={[styles.searchInput, {color: tokens['--color-text-primary']}]}/>
              </View>}
            </View>
            <ScrollView style={styles.fill} keyboardShouldPersistTaps="handled" nestedScrollEnabled
              contentContainerStyle={[styles.content, {paddingBottom: bottom + 12}]}>
              {children}
            </ScrollView>
          </View>
        </BottomSheet>}
      </GestureHandlerRootView>
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  fill: {flex: 1},
  header: {paddingHorizontal: 20, paddingBottom: 12, gap: 8},
  content: {paddingHorizontal: 12},
  searchBorder: {borderWidth: 1},
  searchInput: {minHeight: 42, paddingHorizontal: 12},
});
