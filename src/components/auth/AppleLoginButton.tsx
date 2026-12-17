import React from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { AppleVector } from '@/assets';
import { HStack, Pressable } from '@/components/ui';
import { useAppleSignIn } from '@/src/actions';
import { useTheme, useToast } from '@/src/hooks';
import { getErrorMessage } from '@/src/utils';
import { AppText, AppLoading } from '../ui';

const AppleLoginButton = () => {
  const router = useRouter();
  const { colors } = useTheme();
  const { show } = useToast();

  const { mutate, isPending } = useAppleSignIn();

  const handleApple = () => {
    mutate(undefined, {
      onError: (error) => {
        show({ type: 'error', title: 'Giriş yapılamadı', description: getErrorMessage(error) });
      },
      onSuccess: ({ cancelled }) => {
        if (cancelled) return;

        router.replace('/');
        show({
          type: 'success',
          title: 'Hoş geldin!',
          description: 'Apple hesabınla başarıyla giriş yaptın.',
        });
      },
    });
  };

  if (Platform.OS !== 'ios') return null;

  return (
    <Pressable
      onPress={handleApple}
      disabled={isPending}
      style={{ backgroundColor: colors.white }}
      className="w-full h-button rounded-button px-6"
    >
      {isPending ? (
        <AppLoading fullScreen size="small" />
      ) : (
        <HStack space="lg" className="flex-1 items-center">
          <AppleVector width={24} height={24} />
          <AppText className="flex-1 text-center" color="black" size={14} weight={600}>
            Apple ile Devam Et
          </AppText>
        </HStack>
      )}
    </Pressable>
  );
};

export { AppleLoginButton };
