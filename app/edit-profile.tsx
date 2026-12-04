import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../src/components/Screen';
import { Header } from '../src/components/Header';
import { Avatar } from '../src/components/Avatar';
import { Input } from '../src/components/Input';
import { Button } from '../src/components/Button';
import { Press } from '../src/components/Press';
import { useToast } from '../src/components/Toast';
import { api, appendImage } from '../src/api/client';
import { useAuth } from '../src/context/AuthContext';
import { useTheme } from '../src/theme/ThemeContext';

export default function EditProfile() {
  const { user, refreshUser } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [img, setImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pick = async () => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 }); if (!r.canceled) { setImg(r.assets[0]); setRemoved(false); } };
  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const f = new FormData(); f.append('username', username.trim()); f.append('bio', bio);
      if (img) await appendImage(f, 'avatar', img); else if (removed) f.append('removePhoto', 'true');
      await api.upload('PATCH', '/profile/me', f);
      await refreshUser(); toast.show({ title: 'Profile updated', type: 'success' }); router.back();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen header={<Header title="Edit profile" />} keyboard>
      <View style={{ alignItems: 'center', marginVertical: 20 }}>
        <Press onPress={pick}>
          {img ? <Image source={{ uri: img.uri }} style={{ width: 110, height: 110, borderRadius: 55 }} /> : <Avatar name={user?.username} uri={removed ? null : user?.photoUrl} size={110} ring />}
          <View style={{ position: 'absolute', right: 0, bottom: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.bg }}><Ionicons name="camera" size={18} color="#fff" /></View>
        </Press>
        {(user?.photoUrl || img) && !removed && <Press haptic={false} onPress={() => { setImg(null); setRemoved(true); }} style={{ marginTop: 10 }}><Text style={{ color: colors.danger, fontWeight: '700' }}>Remove photo</Text></Press>}
      </View>
      <Input label="Username" value={username} onChangeText={setUsername} icon="person-outline" autoCapitalize="none" />
      <Input label="Bio" value={bio} onChangeText={setBio} multiline maxLength={300} placeholder="Tell other players about yourself" hint={`${bio.length}/300`} />
      {!!err && <Text style={{ color: colors.danger, fontWeight: '600', marginBottom: 12 }}>{err}</Text>}
      <Button title="Save changes" size="lg" loading={busy} onPress={save} />
    </Screen>
  );
}
