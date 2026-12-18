import React from 'react';
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';
import { Box } from '@/components/ui';
import { useAdsReady } from '@/src/services';

interface AppBannerAdProps {
  unitId: string;
  size?: BannerAdSize;
}

/**
 * Not: "collapsible" banner yalnızca ekrana sabitlenmiş (anchored) banner'larda kullanılmalı;
 * kaydırılabilir içerik içindeki inline banner'larda politika ihlali sayılır, bu yüzden desteklenmez.
 */
const AppBannerAd: React.FC<AppBannerAdProps> = ({ unitId, size = BannerAdSize.BANNER }) => {
  const adsReady = useAdsReady();

  if (!unitId || !adsReady) return null;

  return (
    <Box className="w-full items-center justify-center">
      <BannerAd unitId={__DEV__ ? TestIds.BANNER : unitId} size={size} />
    </Box>
  );
};

export { AppBannerAd };
