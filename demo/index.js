import React from 'react';
import {registerRootComponent} from 'expo';
import {BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, Text, View} from 'react-native';
import {useFonts} from 'expo-font';
import {ThemeProvider} from '@subiz/babel-plugin-astryx-native/runtime';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {ToastProvider} from '@subiz/babel-plugin-astryx-native/layout';
import SourceDemo from './SourceDemo';
import ReportScheduler from './ReportScheduler';
import AccountDemo from './AccountDemo';
import ButtonGallery from './ButtonGallery';

const fonts = {'400': 'FigtreeRegular', '500': 'FigtreeMedium', '600': 'FigtreeSemiBold'};

function MobileDemo() {
  const [page, setPage] = React.useState(process.env.EXPO_PUBLIC_DEMO);
  const inbox = page === 'inbox';
  const card = page === 'card';
  const connected = page === 'connected-accounts';
  const standalone = inbox || card || connected;
  const [preview, setPreview] = React.useState(false);
  const [reports, setReports] = React.useState(true);
  React.useEffect(() => {
    if (standalone) {
      const back = BackHandler.addEventListener('hardwareBackPress', () => { setPage(undefined); return true; });
      return () => back.remove();
    }
    if (!preview || !reports) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setReports(false);
      return true;
    });
    return () => back.remove();
  }, [standalone, preview, reports]);
  const SupportInbox = inbox ? require('./SupportInbox').default : null;
  const scrollingDemo = card || connected;
  const ScrollingDemo = connected ? require('./ConnectedAccount').default : card ? require('./Card').default : null;
  return <SafeAreaProvider><SafeAreaView style={{flex: 1, backgroundColor: '#f1f1f1'}}>
    <StatusBar barStyle="dark-content"/>
    <View style={{paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row',
      alignItems: 'center', justifyContent: 'space-between', gap: 8}}>
      <Text style={{flexShrink: 1, color: '#474747'}}>{!standalone && preview ? 'Handwritten adapter preview' : 'Compiled from Astryx source'}</Text>
      <Pressable accessibilityRole="button" onPress={() => setPage(standalone ? undefined : 'inbox')} hitSlop={8}>
        <Text style={{textDecorationLine: 'underline'}}>{standalone ? 'Back to demos' : 'Support inbox'}</Text>
      </Pressable>
      {!standalone && <Pressable accessibilityRole="button" onPress={() => setPreview(!preview)} hitSlop={8}>
        <Text style={{color: '#1b1b1b', textDecorationLine: 'underline'}}>
          {preview ? 'Source demo' : 'Open adapter preview'}
        </Text>
      </Pressable>}
    </View>
    {scrollingDemo ? <ScrollView keyboardShouldPersistTaps="handled"><ScrollingDemo/></ScrollView> : inbox ? <View style={{flex: 1, backgroundColor: 'white'}}><SupportInbox/></View> : preview ? <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{flex: 1}}>
      <ToastProvider>
        <View style={{flex: 1, display: reports ? 'none' : 'flex'}}>
          <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
            contentContainerStyle={{paddingBottom: 32}}>
            <AccountDemo onOpenScheduler={() => setReports(true)}/>
          </ScrollView>
        </View>
        {reports && <View style={{flex: 1, paddingHorizontal: 16, paddingVertical: 8}}>
          <ReportScheduler onClose={() => setReports(false)}/>
        </View>}
      </ToastProvider>
    </KeyboardAvoidingView> : <ScrollView contentContainerStyle={{padding: 16}}>
      <Pressable accessibilityRole="button" onPress={() => setPage('card')} style={{alignSelf: 'flex-start', paddingVertical: 8}}>
        <Text style={{textDecorationLine: 'underline'}}>Card</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setPage('connected-accounts')} style={{alignSelf: 'flex-start', paddingVertical: 8}}>
        <Text style={{textDecorationLine: 'underline'}}>Connected accounts</Text>
      </Pressable>
      <View style={{padding: 16, borderRadius: 12, backgroundColor: 'white'}}><SourceDemo/></View>
    </ScrollView>}
  </SafeAreaView></SafeAreaProvider>;
}

function App() {
  const [ready, error] = useFonts({
    FigtreeRegular: require('@expo-google-fonts/figtree/400Regular/Figtree_400Regular.ttf'),
    FigtreeMedium: require('@expo-google-fonts/figtree/500Medium/Figtree_500Medium.ttf'),
    FigtreeSemiBold: require('@expo-google-fonts/figtree/600SemiBold/Figtree_600SemiBold.ttf'),
  });
  if (error) throw error;
  if (!ready) return null;
  const capture = process.env.EXPO_PUBLIC_GALLERY_CAPTURE;
  return <ThemeProvider scheme="light" fonts={fonts}>
    {capture ? <View style={{flex: 1, paddingTop: 156, backgroundColor: 'white'}}>
      <StatusBar barStyle="dark-content"/>
      <View style={{height: 2, width: 160, backgroundColor: capture}}/>
      <ButtonGallery/>
      <View style={{height: 2, backgroundColor: '#e724b4'}}/>
    </View> : <MobileDemo/>}
  </ThemeProvider>;
}
registerRootComponent(App);
