import React, {useContext, useState} from 'react';
import {Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetTextInput,
} from '@gorhom/bottom-sheet';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {useSharedValue} from 'react-native-reanimated';
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';
import {Path, Svg, Text, useTheme, valueOf} from './runtime';
import {SheetIconScale} from './sheet-scale';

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
  // The sheet sizes for every option (not the ones a search leaves), so typing a filter never moves the search field;
  // the list scrolls inside it. Only the room the screen gives (Android's keyboard) can change it.
  const contentHeight = handleHeight + 56 + Math.max(1, optionCount) * rowHeight
    + (search ? 52 : 0) + bottom + 12;
  const snapHeight = Math.min(contentHeight, Math.floor(height * 0.75));
  const sheetBodyStyle = Platform.OS === 'android'
    ? {height: Math.max(0, snapHeight - handleHeight)}
    : styles.fill;
  // Theme values may point at other tokens (an app theme's radius as var(--radius-md)): resolve them.
  const token = name => valueOf(tokens[name], tokens);
  const borderColor = token('--color-border-emphasized');
  const radius = Number(token('--radius-element')) || 10;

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
          backgroundStyle={{backgroundColor: token('--color-background-surface'), borderRadius: Number(token('--radius-container')) || 12}}
          handleIndicatorStyle={{backgroundColor: borderColor}}
          keyboardBlurBehavior="restore" android_keyboardInputMode="adjustResize">
          <View accessibilityViewIsModal onAccessibilityEscape={onClose} style={sheetBodyStyle}>
            <View style={styles.header}>
              <Pressable accessible={false} onPress={Keyboard.dismiss}>
                <Text as="h2" type="heading-3">{label}</Text>
              </Pressable>
              {search && <View style={[styles.searchBorder, {borderColor, borderRadius: radius}]}>
                {/* The magnifier of Astryx's search fields. */}
                <Svg width={16} height={16} viewBox="0 0 24 24" style={styles.searchIcon}>
                  <Path d="M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M21 21l-6 -6" fill="none"
                    stroke={token('--color-icon-secondary') ?? token('--color-text-secondary')} strokeWidth={2}
                    strokeLinecap="round" strokeLinejoin="round"/>
                </Svg>
                <BottomSheetTextInput accessibilityLabel={search.label} placeholder={search.label}
                  value={search.value} onChangeText={search.onChangeText} autoCorrect={false}
                  underlineColorAndroid="transparent" placeholderTextColor={tokens['--color-text-secondary']}
                  style={[styles.searchInput, {color: tokens['--color-text-primary']}]}/>
              </View>}
            </View>
            <ScrollView style={styles.fill} keyboardShouldPersistTaps="handled" nestedScrollEnabled
              contentContainerStyle={[styles.content, {paddingBottom: bottom + 12}]}>
              <SheetIconScale>{children}</SheetIconScale>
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
  searchBorder: {borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, gap: 8},
  searchIcon: {flexShrink: 0},
  searchInput: {flex: 1, minHeight: 42, paddingRight: 12},
});
