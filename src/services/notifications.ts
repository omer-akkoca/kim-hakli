import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { supabase } from '@/src/configs';
import { DEACTIVATE_PUSH_TOKEN, SAVE_PUSH_TOKEN, STORAGE_KEYS } from '@/src/constants';
import { storage } from '@/src/utils/storage';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const registerForPushNotificationsAsync = async (): Promise<string | null> => {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Genel Bildirimler',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#F1762A',
    });
  }

  const currentPermissions = await Notifications.getPermissionsAsync();
  let status = currentPermissions.status;

  if (status !== 'granted') {
    const requestedPermissions = await Notifications.requestPermissionsAsync();
    status = requestedPermissions.status;
  }

  if (status !== 'granted') return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

  if (!projectId) {
    throw new Error('EAS projectId bulunamadı.');
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });

  return token.data;
};

/**
 * Token'ı oturumdaki kullanıcıya bağlar. Aynı cihaz farklı bir hesapla
 * kullanılırsa token yeni kullanıcıya taşınır (sunucu tarafı RPC).
 */
export const savePushToken = async (token: string) => {
  const { error } = await supabase.rpc(SAVE_PUSH_TOKEN, {
    p_token: token,
    p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
  });

  if (error) throw error;

  await storage.set(STORAGE_KEYS.PUSH_TOKEN, token);

  return token;
};

/** Çıkışta bu cihazın token'ını pasifleştirir; hata akışı durdurmaz. */
export const deactivateStoredPushToken = async () => {
  const token = await storage.get<string>(STORAGE_KEYS.PUSH_TOKEN);

  if (!token) return;

  try {
    await supabase.rpc(DEACTIVATE_PUSH_TOKEN, { p_token: token });
  } catch {
    // Ağ hatası çıkışı engellememeli.
  } finally {
    await storage.remove(STORAGE_KEYS.PUSH_TOKEN);
  }
};
