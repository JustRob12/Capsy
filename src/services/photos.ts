import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { newId } from '@/store';
import { withoutLocking } from './lock';

export const photoUri = (name: string) => (Platform.OS === 'web' ? name : new File(Paths.document, 'goals', name).uri);
/** Only the file name is kept, because iPhone moves the app's folder after an update. */
export const pickPhoto = (aspect: [number, number] = [4, 3]) =>
  withoutLocking(async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.7 });
    if (r.canceled) return null;
    if (Platform.OS === 'web') return r.assets[0].uri;
    const dir = new Directory(Paths.document, 'goals');
    if (!dir.exists) dir.create({ intermediates: true });
    const name = `${newId()}.jpg`;
    await new File(r.assets[0].uri).copy(new File(dir, name));
    return name;
  });
export const removePhoto = (name?: string) => {
  if (!name || Platform.OS === 'web') return;
  const f = new File(Paths.document, 'goals', name);
  if (f.exists) f.delete();
};
