import React from 'react';
import { useRouter } from 'expo-router';
import { Book6Vector, ChartVector, LockCircleVector, LoopVector } from '@/assets';
import { GetStoryAccessResponse, IStory } from '@/src/types';
import { useUnlockStory } from '@/src/actions';
import { useAuth, useModal, useToast } from '@/src/hooks';
import { setTotalCredits, useAppDispatch } from '@/src/store';
import { getErrorMessage } from '@/src/utils';
import { AppPrimaryButton, AppSecondaryButton } from '../ui';

interface DetailActionButtonProps {
  story: IStory;
  storyAccess?: GetStoryAccessResponse;
}

const DetailActionButton: React.FC<DetailActionButtonProps> = ({ story, storyAccess }) => {
  const storyId = story.id;

  const { push } = useRouter();
  const { show: showModal } = useModal();
  const { show: showToast } = useToast();
  const { user } = useAuth();
  const dispatch = useAppDispatch();

  const { mutate, isPending } = useUnlockStory(user?.id);

  const goToRead = () => {
    push({ pathname: '/story/read/[id]', params: { id: storyId, status: story.status } });
  };

  const goToResults = () => push(`/story/voteResult/${storyId}`);

  const handleUnlockStory = () => {
    if (!user) {
      showModal({
        title: 'Devam Et',
        subtitle: 'Hikayeyi okumaya devam etmek için lütfen giriş yapınız.',
        buttons: [
          { label: 'Giriş Yap', onPress: () => push('/auth/login') },
          { label: 'Daha Sonra' },
        ],
      });
      return;
    }

    mutate(
      { storyId },
      {
        onSuccess: (result) => {
          if (!result.success) {
            showToast({
              type: 'error',
              title: 'Hikaye Kilidi Açılamadı',
              description: getErrorMessage(null),
            });
            return;
          }

          // Sunucunun döndürdüğü kalan bakiye, gösterilen bakiyeyle aynı defterden hesaplanır.
          if (typeof result.remaining_credit === 'number') {
            dispatch(setTotalCredits(result.remaining_credit));
          }

          goToRead();
        },
        onError: (error) => {
          showToast({
            type: 'error',
            title: 'Hikaye Kilidi Açılamadı',
            description: getErrorMessage(error),
          });
        },
      },
    );
  };

  if (story.status === 'completed')
    return (
      <>
        <AppPrimaryButton icon={Book6Vector} label="Hikayeyi Oku" onPress={goToRead} flex />
        <AppSecondaryButton icon={ChartVector} label="Sonuçları Gör" onPress={goToResults} flex />
      </>
    );

  if (storyAccess?.unlocked)
    return (
      <>
        <AppPrimaryButton
          icon={storyAccess.voted ? LoopVector : Book6Vector}
          label={storyAccess.voted ? 'Tekrar Oku' : 'Hikayeyi Oku'}
          onPress={goToRead}
          flex
        />
        {storyAccess.voted ? (
          <AppSecondaryButton icon={ChartVector} label="Sonuçları Gör" onPress={goToResults} flex />
        ) : null}
      </>
    );

  return (
    <AppPrimaryButton
      icon={LockCircleVector}
      label="Hikaye Kilidini Aç"
      onPress={handleUnlockStory}
      loading={isPending}
      flex
    />
  );
};

export { DetailActionButton };
