import React, { useEffect, useMemo } from 'react';
import { BannerAdSize } from 'react-native-google-mobile-ads';
import { Href, useLocalSearchParams, useRouter } from 'expo-router';
import { LeftChevronVector, LoopVector, RightChevronVector, ShareVector } from '@/assets';
import { Box, VStack } from '@/components/ui';
import {
  useGetStoryById,
  useGetStoryImageUrls,
  useGetStoryVoteResults,
  useGetVotedStorySideId,
} from '@/src/actions';
import {
  AppBackground,
  AppBannerAd,
  AppDivider,
  AppLoading,
  AppPrimaryButton,
  AppScrollView,
  AppSecondaryButton,
  AppStateScreen,
  AppText,
  HeaderTitle,
  ResultCard,
  StoryCountDown,
  VoteCountCard,
  WinnerResultCard,
} from '@/src/components';
import { ADS, DEFAULT_SIDE_IMAGE } from '@/src/constants';
import { getErrorMessage, handleShareStory, requestNativeAppReview } from '@/src/utils';
import { useAppSelector } from '@/src/store';
import { useTheme } from '@/src/hooks';

const StoryVoteResultPage = () => {
  const { id, justVoted } = useLocalSearchParams<{ id: string; justVoted?: string }>();
  const { replace, dismissTo, back, canDismiss } = useRouter();
  const { colors } = useTheme();

  const user = useAppSelector((state) => state.auth.user);
  const toStoryDetail = useAppSelector((state) => state.app.toStoryDetail);

  const {
    data: story,
    isLoading: storyLoading,
    isRefetching: storyRefetching,
    refetch: refetchStoryDetail,
    error: storyError,
  } = useGetStoryById(id);
  const {
    data: stats = [],
    isLoading: statsLoading,
    isRefetching: statsRefetching,
    refetch: refetchVoteResult,
    error: statsError,
  } = useGetStoryVoteResults(id);
  const { data: votedSideId } = useGetVotedStorySideId(story?.id, user?.id);

  const avatarPaths = useMemo(() => stats.map((item) => item.avatar_path).filter(Boolean), [stats]);

  const { data: signedAvatars = [] } = useGetStoryImageUrls({
    paths: avatarPaths,
  });

  // Sunucu sonuçları oy sayısına göre azalan sırada döner.
  const { winner, restSides, totalVote } = useMemo(() => {
    const results = stats.map((item) => ({
      ...item,
      avatar_url:
        signedAvatars.find((img) => img.path === item.avatar_path)?.signedUrl ?? DEFAULT_SIDE_IMAGE,
    }));

    const total = stats.reduce((sum, stat) => sum + stat.vote_count, 0);

    // Hiç oy yoksa ya da ilk iki taraf berabereyse kazanan yoktur.
    const leader =
      total > 0 && results.length > 0 && results[0].vote_count !== results[1]?.vote_count
        ? results[0]
        : null;

    return {
      winner: leader,
      restSides: leader ? results.filter((e) => e.side_id !== leader.side_id) : results,
      totalVote: total,
    };
  }, [stats, signedAvatars]);

  const handleContinue = () => {
    if (toStoryDetail && canDismiss()) {
      dismissTo(toStoryDetail as Href);
      return;
    }

    replace('/');
  };

  const onRefresh = () => {
    refetchStoryDetail();
    refetchVoteResult();
  };

  // Değerlendirme isteği yalnızca oy verildikten hemen sonra (cooldown'a tabi) gösterilir.
  useEffect(() => {
    if (justVoted !== '1') return;
    const timeoutId = setTimeout(requestNativeAppReview, 1000);
    return () => clearTimeout(timeoutId);
  }, [justVoted]);

  if (storyLoading || statsLoading) {
    return (
      <AppBackground>
        <AppLoading fullScreen />
      </AppBackground>
    );
  }

  if (!story || statsError)
    return (
      <AppStateScreen
        title="Oylama Sonuçları Yüklenemedi"
        description={
          storyError || statsError ? getErrorMessage(storyError ?? statsError) : undefined
        }
        primaryButton={{ icon: LoopVector, label: 'Tekrar Dene', onPress: onRefresh }}
        secondaryButton={{ icon: LeftChevronVector, label: 'Geri Dön', onPress: back }}
      />
    );

  return (
    <AppBackground>
      <AppScrollView
        topPadding
        safeTop
        safeBottom
        bottomPadding
        paddingHorizontal={24}
        loading={storyRefetching || statsRefetching}
        onRefresh={onRefresh}
      >
        <VStack space="xl" className="w-full mb-6">
          <AppText
            size={15}
            weight={700}
            color="primary"
            className="tracking-10 text-center"
            style={{
              textShadowColor: 'rgba(241,118,42,0.22)',
              textShadowOffset: { width: 0, height: 0 },
              textShadowRadius: 12,
            }}
          >
            SONUÇLAR
          </AppText>
          <HeaderTitle
            fontSize={72}
            title={story.status === 'completed' ? 'Karar Verildi!' : 'Oylama Devam Ediyor'}
          />
          <StoryCountDown closed_at={story.closed_at} status={story.status}>
            <AppText size={15} color="headline_75" className="-tracking-1 text-center">
              Topluluk oy verdi ve haklı olan belirlendi.
            </AppText>
          </StoryCountDown>
          <Box
            className="w-10 h-1 rounded-full self-center"
            style={{ boxShadow: colors.shadow, backgroundColor: colors.primary }}
          />
        </VStack>
        <VStack space="md" className="w-full mb-6">
          {winner ? <WinnerResultCard winner={winner} votedId={votedSideId ?? undefined} /> : null}
          {restSides.map((side) => (
            <ResultCard key={side.side_id} side={side} votedId={votedSideId ?? undefined} />
          ))}
          <VoteCountCard voteCount={totalVote} />
        </VStack>
        <AppDivider className="mb-6" />
        <VStack space="md" className="mb-6">
          <AppPrimaryButton
            icon={ShareVector}
            label="Paylaş"
            onPress={() => handleShareStory(story)}
          />
          <AppSecondaryButton icon={RightChevronVector} label="Devam Et" onPress={handleContinue} />
        </VStack>
        <AppBannerAd unitId={ADS.banner.vote_result} size={BannerAdSize.INLINE_ADAPTIVE_BANNER} />
      </AppScrollView>
    </AppBackground>
  );
};

export default StoryVoteResultPage;
