import React from 'react';
import { useRouter } from 'expo-router';
import { EmailVector } from '@/assets';
import { HStack, Pressable } from '@/components/ui';
import { useTheme } from '@/src/hooks';
import { AppText } from '../ui';

const EmailLoginButton = () => {
  const router = useRouter();
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={() => router.push('/auth/withEmail')}
      className="w-full h-button rounded-button px-6"
      style={{ backgroundColor: colors.primary }}
    >
      <HStack space="lg" className="flex-1 items-center">
        <EmailVector width={24} height={24} color={colors.title} />
        <AppText className="flex-1 text-center" color="title" size={14} weight={600}>
          E-posta ile Devam Et
        </AppText>
      </HStack>
    </Pressable>
  );
};

export { EmailLoginButton };
