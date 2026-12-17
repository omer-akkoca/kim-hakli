import { useEffect } from 'react';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { AppBackground, AppLoading } from '@/src/components';
import { setRefCode, useAppDispatch } from '@/src/store';
import { useAuth, useToast } from '@/src/hooks';

const ReferralDeepLink = () => {
  const { ref } = useLocalSearchParams<{ ref?: string }>();
  const { replace } = useRouter();
  const { user, authLoading } = useAuth();
  const { show } = useToast();
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (authLoading) return;

    if (!ref) {
      replace('/');
      return;
    }

    if (user) {
      show({
        type: 'warning',
        title: 'Uyarı',
        description: 'Davet kodunu kullanmak için lütfen önce hesabınızdan çıkış yapınız.',
      });
      replace('/(tabs)/profile');
      return;
    }

    // Kod, profil tamamlama ekranında otomatik doldurulur.
    dispatch(setRefCode(ref.trim().toUpperCase()));
    replace('/auth/login');
  }, [ref, user, authLoading, dispatch, replace, show]);

  return (
    <AppBackground>
      <AppLoading fullScreen />
    </AppBackground>
  );
};

export default ReferralDeepLink;
