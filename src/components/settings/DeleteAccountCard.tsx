import React from 'react';
import { DeleteVector, RightChevronVector } from '@/assets';
import { HStack } from '@/components/ui';
import { useModal, useTheme, useToast } from '@/src/hooks';
import { getErrorMessage } from '@/src/utils';
import { useDeleteAccount, useSignOut } from '@/src/actions';
import { AppText, AppCard, AppLoading } from '../ui';

const DeleteAccountCard = () => {
  const { show } = useModal();
  const { colors } = useTheme();
  const { show: showToast } = useToast();

  const { mutate: deleteAccount, isPending } = useDeleteAccount();
  const { mutate: signOut } = useSignOut();

  const handleDeleteAccount = () => {
    show({
      title: 'Hesabı Sil',
      subtitle:
        'Hesabın silinecek ve oturumun kapatılacak. Bu hesapla bir daha giriş yapamazsın; profilin sıralamalarda görünmez ve sana bildirim gönderilmez. Emin misin?',
      buttons: [
        {
          label: 'Evet, Sil',
          onPress() {
            deleteAccount(undefined, {
              onSuccess: (data) => {
                if (data.success) {
                  signOut();
                }
              },
              onError: (error) => {
                showToast({
                  type: 'error',
                  title: 'Hesap silinemedi',
                  description: getErrorMessage(error),
                });
              },
            });
          },
        },
        {
          label: 'Vazgeç',
          variant: 'outline',
        },
      ],
    });
  };

  return (
    <AppCard onPress={isPending ? undefined : handleDeleteAccount}>
      <HStack className="p-4 items-center justify-between">
        {isPending ? (
          <AppLoading fullScreen size="small" color={colors.error} />
        ) : (
          <>
            <HStack space="lg" className="items-center">
              <DeleteVector width={20} height={20} color={colors.delete} />
              <AppText size={14} weight={600} color="delete" className="-tracking-2">
                Hesabımı Sil
              </AppText>
            </HStack>
            <RightChevronVector width={16} height={16} color={colors.headline_32} />
          </>
        )}
      </HStack>
    </AppCard>
  );
};

export { DeleteAccountCard };
