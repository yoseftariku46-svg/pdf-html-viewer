import React, {useEffect, useRef} from 'react';
import {PermissionsAndroid, StatusBar, View} from 'react-native';
import {WebView} from 'react-native-webview';
import RecordScreen from 'react-native-record-screen';
import {CameraRoll} from '@react-native-camera-roll/camera-roll';
import VIEWER from './viewer';

const MIC = PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;

export default function App() {
  const web = useRef(null);
  const busy = useRef(false);
  const toWeb = (o) => web.current && web.current.injectJavaScript('window.fromRN(' + JSON.stringify(o) + ');true;');

  // Auto mic: ask for the microphone as soon as the app opens.
  useEffect(() => {
    PermissionsAndroid.request(MIC);
  }, []);

  async function start() {
    if (busy.current) return;
    busy.current = true;
    try {
      let ok = await PermissionsAndroid.check(MIC);
      if (!ok) ok = (await PermissionsAndroid.request(MIC)) === 'granted';
      if (!ok) return toWeb({t: 'err', m: 'ማይክ ፈቃድ ያስፈልጋል (Settings ➜ Apps ➜ Permissions ➜ Microphone)'});
      const res = await RecordScreen.startRecording({mic: true, fps: 30, bitrate: 16000000}).catch((e) => ({err: String(e)}));
      if (res && res.err) return toWeb({t: 'err', m: res.err});
      if (String(res).toLowerCase().includes('permission')) return toWeb({t: 'err', m: 'ስክሪን ለመቅረጽ ፈቃድ አልተሰጠም'});
      toWeb({t: 'started'});
    } finally {
      busy.current = false;
    }
  }

  async function stop() {
    const res = await RecordScreen.stopRecording().catch((e) => ({err: String(e)}));
    if (!res || res.err || !res.result) return toWeb({t: 'err', m: (res && res.err) || 'ቀረጻው አልተገኘም'});
    const path = res.result.outputURL;
    const uri = path.startsWith('file://') ? path : 'file://' + path;
    try {
      await CameraRoll.saveAsset(uri, {type: 'video', album: 'StudyRecorder'});
      toWeb({t: 'stopped', saved: true});
    } catch (e) {
      toWeb({t: 'stopped', saved: false, path});
    }
  }

  const onMessage = (e) => {
    const m = JSON.parse(e.nativeEvent.data);
    if (m.t === 'rec') start();
    if (m.t === 'stop') stop();
  };

  return (
    <View style={{flex: 1, backgroundColor: '#000'}}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      <WebView
        ref={web}
        source={{html: VIEWER, baseUrl: 'https://localhost/'}}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        overScrollMode="never"
        style={{flex: 1, backgroundColor: '#000'}}
        onMessage={onMessage}
      />
    </View>
  );
}
