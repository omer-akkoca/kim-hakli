import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CrossVector, LeftChevronVector, LoopVector, VerifyVector, VoteVector } from '@/assets';
import { Box, HStack, VStack } from '@/components/ui';
import {
  AppBackground,
  AppIconButton,
  AppLoading,
  AppPrimaryButton,
  AppStateScreen,
  AppText,
  HeaderTitle,
  VoteSidesCarousel,
} from '@/src/components';
import { useGetStoryImageUrls, useGetStorySides, useVoteStory } from '@/src/actions';
import { useAuth, useTheme, useToast } from '@/src/hooks';
import { increaseCredit, useAppDispatch } from '@/src/store';
import { DEFAULT_SIDE_IMAGE } from '@/src/constants';
import { getErrorMessage } from '@/src/utils';

export default function StoryVotePage() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const { colors } = useTheme();
  const { back, replace } = useRouter();
  const { top } = useSafeAreaInsets();
  const { user } = useAuth();
  const { show } = useToast();
  const dispatch = useAppDispatch();

  const [selectedSide, setSelectedSide] = useState<string>('');

  const { data: sides = [], refetch, error, isLoading, isError } = useGetStorySides(id);

  const avatarPaths = sides.map((side) => side.avatar_path).filter(Boolean);

  const { data: signedAvatars = [] } = useGetStoryImageUrls({ paths: avatarPaths });

  const sidesWithAvatar = sides.map((side) => ({
    ...side,
    avatar_url:
      signedAvatars.find((img) => img.path === side.avatar_path)?.signedUrl ?? DEFAULT_SIDE_IMAGE,
  }));

  const { mutate, isPending } = useVoteStory(user?.id);

  const handleVote = () => {
    if (!selectedSide) return;

    mutate(
      { sideId: selectedSide, storyId: id },
      {
        onSuccess: ({ earned_credit, success }) => {
          if (!success) {
            show({ type: 'error', title: 'Hata Oluştu', description: getErrorMessage(null) });
            return;
          }

          const description = `Hikayeyi oylayarak +${earned_credit} kredi kazandın.`;
          show({ type: 'credit', title: 'Tebrikler', description, credit: `+${earned_credit}` });
          dispatch(increaseCredit(earned_credit));
          // İlgili önbellekler useVoteStory içinde geçersiz kılınır.
          replace({ pathname: '/story/voteResult/[id]', params: { id, justVoted: '1' } });
        },
        onError: (voteError) => {
          show({ type: 'error', title: 'Hata Oluştu', description: getErrorMessage(voteError) });
        },
      },
    );
  };

  if (isLoading) {
    return (
      <AppBackground>
        <AppLoading fullScreen />
      </AppBackground>
    );
  }

  if (isError || sides.length === 0)
    return (
      <AppStateScreen
        title="Hikaye Tarafları Bulunamadı"
        description={error ? getErrorMessage(error) : undefined}
        primaryButton={{ icon: LoopVector, label: 'Tekrar Dene', onPress: refetch }}
        secondaryButton={{ icon: LeftChevronVector, label: 'Geri Dön', onPress: back }}
      />
    );

  return (
    <AppBackground>
      <Box className="flex-1 relative">
        <HStack
          space="lg"
          className="absolute left-0 right-0 px-6 items-center justify-between z-20"
          style={{ top: top + 8 }}
        >
          <Box />
          <AppIconButton icon={CrossVector} onPress={back} withBg color="title" />
        </HStack>
        <Box className="flex-1 justify-center items-center gap-10 z-10">
          <VStack className="w-full px-6">
            <HeaderTitle title="Kim Haklı?" fontSize={40} />
            <AppText color="headline_90" className="text-center">
              Hikayeye göre kimin haklı olduğuna sen karar ver.
            </AppText>
          </VStack>

          <VoteSidesCarousel
            sides={sidesWithAvatar}
            selectedSide={selectedSide}
            setSelectedSide={setSelectedSide}
          />

          <VStack space="md" className="w-full px-6">
            <AppPrimaryButton
              label="Oy Ver"
              disabled={!selectedSide}
              loading={isPending}
              onPress={handleVote}
              icon={VoteVector}
            />
            <HStack space="sm" className="items-center justify-center">
              <VerifyVector width={16} height={16} color={colors.headline_75} />
              <AppText size={10} weight={600} color="headline_75" className="text-center">
                Oyunla topluluğa yön ver, hikayenin gidişatını etkile.
              </AppText>
            </HStack>
          </VStack>
        </Box>
      </Box>
    </AppBackground>
  );
}
