import React, { PropsWithChildren, useEffect, useRef, useState } from 'react';
import { Linking, Platform, Modal } from 'react-native';
import * as NavigationBar from 'expo-navigation-bar';
import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { usePathname } from 'expo-router';
import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { version } from '@/package.json';
import { CrossVector } from '@/assets';
import { Box } from '@/components/ui';
import {
  useGetAppConfig,
  useGetAvatarUrl,
  useGetBookmarkedStoryIds,
  useGetCategories,
  useGetMyTotalCredits,
  useSavePushToken,
} from '@/src/actions';
import { FONTS, STORAGE_KEYS, STORE_URL, width } from '@/src/constants';
import { AppIconButton, AppNoInternet, AppSplash } from '@/src/components';
import { useAppState, useAuth, useModal, useTheme } from '@/src/hooks';
import { initializeAds, registerForPushNotificationsAsync } from '@/src/services';
import { getIsOnline, getMonthlyRewardUrl, isVersionLower, storage } from '@/src/utils';
import { setBookmarks, setHasSeenOnboarding, setHasSeenReward, useAppDispatch } from '@/src/store';
import '@/src/configs/google';

const AppInitializer: React.FC<PropsWithChildren> = ({ children }) => {
  const [fontsLoaded] = useFonts(FONTS);
  const { user } = useAuth();
  const { hasSeenOnboarding, hasSeenReward } = useAppState();
  const pathName = usePathname();
  const { show, hide } = useModal();
  const { loading: themeLoading } = useTheme();
  const dispatch = useAppDispatch();

  const { data: appConfig, isLoading } = useGetAppConfig();
  const { data: bookmarkData, isSuccess: bookmarkSuccess } = useGetBookmarkedStoryIds(user?.id);
  useGetCategories();
  useGetAvatarUrl({ userId: user?.id, avatarPath: user?.avatar_path });
  useGetMyTotalCredits(user?.id);

  const { mutate: savePushToken } = useSavePushToken();

  const notificationRegisteredFor = useRef<string | null>(null);
  const updateModalShown = useRef(false);

  const [isOnline, setIsOnline] = useState<boolean | null>(null);

  const minimumVersion =
    Platform.OS === 'android' ? appConfig?.android_version : appConfig?.ios_version;
  const isUpdateRequired = !!minimumVersion && isVersionLower(version, minimumVersion);

  const isRewardAvailable = pathName === '/home' && !hasSeenReward;

  // navigation bar style
  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setButtonStyleAsync('light');
    }
  }, []);

  // onboarding kontrolü
  useEffect(() => {
    const initializeOnboarding = async () => {
      const value = await storage.get<boolean>(STORAGE_KEYS.HAS_SEEN_ONBOARDING);
      dispatch(setHasSeenOnboarding(value ?? false));
    };

    initializeOnboarding();
  }, [dispatch]);

  // İlk bağlantı kontrolü + uygulama açıkken değişimleri dinleme
  useEffect(() => {
    let mounted = true;

    const checkInitialConnection = async () => {
      const state = await NetInfo.fetch();
      const online = getIsOnline(state);

      onlineManager.setOnline(online);

      if (mounted) {
        setIsOnline(online);
      }
    };

    checkInitialConnection();

    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = getIsOnline(state);

      onlineManager.setOnline(online);

      if (mounted) {
        setIsOnline(online);
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // version kontrolü ve güncelleme uyarısı (modal kuyruğuna yalnızca bir kez eklenir)
  useEffect(() => {
    if (isUpdateRequired && !updateModalShown.current) {
      updateModalShown.current = true;
      show({
        noClosable: true,
        title: 'Güncelleme Gerekli',
        subtitle: appConfig!.update_message,
        buttons: [{ label: 'Güncelle', onPress: () => Linking.openURL(STORE_URL) }],
      });
    }
  }, [isUpdateRequired, appConfig, show]);

  // reklam SDK'sı: önce kullanıcı onayı (UMP), sonra SDK + mediation başlatma.
  // Onay formu splash kapandıktan sonra gösterilebilsin diye uygulama hazır olunca çalışır.
  useEffect(() => {
    if (!fontsLoaded || isLoading || isUpdateRequired) return;
    initializeAds();
  }, [fontsLoaded, isLoading, isUpdateRequired]);

  // push notification kaydı (her kullanıcı için bir kez)
  useEffect(() => {
    if (
      !fontsLoaded ||
      isLoading ||
      isUpdateRequired ||
      !user?.id ||
      notificationRegisteredFor.current === user.id
    ) {
      return;
    }

    notificationRegisteredFor.current = user.id;

    const registerNotifications = async () => {
      try {
        const token = await registerForPushNotificationsAsync();
        if (token) savePushToken(token);
      } catch {
        // Bildirim kaydı başarısız olursa uygulama akışı etkilenmemeli;
        // bir sonraki açılışta tekrar denenir.
      }
    };

    const timeout = setTimeout(registerNotifications, 700);

    return () => clearTimeout(timeout);
  }, [fontsLoaded, isLoading, isUpdateRequired, user?.id, savePushToken]);

  // aylık ödül popup'ı
  useEffect(() => {
    if (isRewardAvailable) {
      dispatch(setHasSeenReward(true));
      const imageWidth = width * 0.9;
      const imageHeight = (imageWidth / 9) * 16;
      show({
        content: (
          <Box
            className="relative mx-auto items-center justify-center"
            style={{ width: imageWidth, height: imageHeight }}
          >
            <Image
              source={getMonthlyRewardUrl()}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={200}
              recyclingKey="getMonthlyRewardUrl"
              style={{ width: '100%', height: '100%' }}
            />
            <Box className="absolute top-2 right-2">
              <AppIconButton icon={CrossVector} onPress={hide} withBg color="title" />
            </Box>
          </Box>
        ),
      });
    }
  }, [isRewardAvailable, dispatch, show, hide]);

  // kullanıcının kaydedilen hikayeleri getirme
  useEffect(() => {
    if (bookmarkSuccess && bookmarkData) {
      dispatch(setBookmarks(bookmarkData));
    }
  }, [bookmarkSuccess, bookmarkData, dispatch]);

  if (
    !fontsLoaded ||
    isLoading ||
    hasSeenOnboarding === null ||
    themeLoading ||
    isOnline === null
  ) {
    return <AppSplash />;
  }

  return (
    <>
      {children}

      <Modal visible={!isOnline} animationType="fade">
        <AppNoInternet setIsOnline={setIsOnline} />
      </Modal>
    </>
  );
};

export { AppInitializer };
