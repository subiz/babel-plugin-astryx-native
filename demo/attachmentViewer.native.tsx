import {useState} from 'react';
import {Button, Image, Modal, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

interface AttachmentImage {src: string; alt: string; caption: string}

export function useAttachmentViewer({media}: {media: AttachmentImage[]; hasZoom?: boolean}) {
  const [index, open] = useState<number | null>(null);
  const [failedSource, setFailedSource] = useState('');
  const image = index == null ? undefined : media[index];
  const close = () => open(null);
  const element = image && index != null ? <Modal visible onRequestClose={close}>
    <SafeAreaView style={{flex: 1, backgroundColor: 'black'}}>
      <View style={{alignItems: 'flex-end'}}><Button title="Close" onPress={close}/></View>
      {failedSource === image.src
        ? <Text style={{flex: 1, color: 'white', textAlign: 'center'}}>{image.alt} — image unavailable</Text>
        : <Image style={{flex: 1}} source={{uri: image.src}} resizeMode="contain" accessibilityLabel={image.alt}
            onError={() => setFailedSource(image.src)}/>}
      <Text style={{textAlign: 'center', color: 'white'}}>{image.caption}</Text>
      {media.length > 1 && <View style={{flexDirection: 'row', justifyContent: 'space-between'}}>
        <Button title="Previous" disabled={index === 0} onPress={() => open(index - 1)}/>
        <Button title="Next" disabled={index === media.length - 1} onPress={() => open(index + 1)}/>
      </View>}
    </SafeAreaView>
  </Modal> : null;
  return {open, element};
}
