import React, { useEffect, useState } from 'react';
import {
  NativeAd,
  NativeAdView,
  NativeAsset,
  NativeAssetType,
  NativeMediaView,
  TestIds,
} from 'react-native-google-mobile-ads';
import { Image } from 'expo-image';
import { Box, HStack } from '@/components/ui';
import { IStory } from '@/src/types';
import { ADS, width } from '@/src/constants';
import { useTheme } from '@/src/hooks';
import { useAdsReady } from '@/src/services';
import { AppText } from '../ui';

interface DiscoverNativeAdProps {
  id: string;
  order: number;
}

const itemWidth = (width - 48 - 8) / 2;
const itemHeight = (itemWidth / 9) * 14;

// Liste sanallaştırması (windowSize / removeClippedSubviews) yüzünden hücreler kaydırdıkça
// yeniden mount edilir. Her mount'ta yeni reklam istemek yerine slot başına bir reklam saklanır;
// Keşfet ekranından çıkınca hepsi yok edilir (clearDiscoverNativeAds).
const nativeAdCache = new Map<string, NativeAd>();
const pendingLoads = new Map<string, Promise<NativeAd | null>>();

const loadNativeAd = (id: string): Promise<NativeAd | null> => {
  const cached = nativeAdCache.get(id);
  if (cached) return Promise.resolve(cached);

  const pending = pendingLoads.get(id);
  if (pending) return pending;

  const request = NativeAd.createForAdRequest(__DEV__ ? TestIds.NATIVE : ADS.native.discover, {
    startVideoMuted: true,
  })
    .then((ad) => {
      nativeAdCache.set(id, ad);
      return ad;
    })
    .catch(() => null)
    .finally(() => pendingLoads.delete(id));

  pendingLoads.set(id, request);
  return request;
};

export const clearDiscoverNativeAds = () => {
  nativeAdCache.forEach((ad) => ad.destroy());
  nativeAdCache.clear();
};

const DiscoverNativeAd: React.FC<DiscoverNativeAdProps> = ({ id, order }) => {
  const { colors } = useTheme();
  const adsReady = useAdsReady();

  const [nativeAd, setNativeAd] = useState<NativeAd | null>(() => nativeAdCache.get(id) ?? null);

  useEffect(() => {
    if (!adsReady || nativeAd) return;

    let isMounted = true;

    loadNativeAd(id).then((ad) => {
      if (isMounted && ad) setNativeAd(ad);
    });

    return () => {
      isMounted = false;
    };
  }, [adsReady, id, nativeAd]);

  if (!nativeAd)
    return (
      <Box
        style={{
          width: itemWidth,
          height: itemHeight,
          marginRight: order % 2 === 0 ? 8 : 0,
        }}
      />
    );

  return (
    <Box
      className="rounded-3xl overflow-hidden"
      style={{
        width: itemWidth,
        height: itemHeight,
        marginRight: order % 2 === 0 ? 8 : 0,
        backgroundColor: colors.background,
        boxShadow: colors.shadow,
        borderWidth: 1.75,
        borderColor: colors.white_5,
      }}
    >
      <NativeAdView nativeAd={nativeAd} style={{ flex: 1 }}>
        <Box className="w-full items-center justify-center">
          <NativeMediaView
            style={{
              width: '100%',
              height: 120,
              minWidth: 120,
              minHeight: 120,
            }}
            resizeMode="cover"
          />
        </Box>
        <Box className="flex-1 p-2.5 justify-between">
          <HStack space="sm" className="items-center">
            {nativeAd.icon?.url ? (
              <NativeAsset assetType={NativeAssetType.ICON}>
                <Image
                  source={nativeAd.icon.url}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={200}
                  recyclingKey={nativeAd.icon.url}
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                  }}
                />
              </NativeAsset>
            ) : null}
            <AppText size={10} weight={600} lineHeight={12} color="headline">
              Sponsorlu
            </AppText>
          </HStack>
          <NativeAsset assetType={NativeAssetType.HEADLINE}>
            <AppText size={15} lineHeight={19} weight={700} color="headline" numberOfLines={2}>
              {nativeAd.headline}
            </AppText>
          </NativeAsset>
          <NativeAsset assetType={NativeAssetType.BODY}>
            <AppText size={11} lineHeight={14} color="headline_82" numberOfLines={2}>
              {nativeAd.body}
            </AppText>
          </NativeAsset>
          <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
            <Box
              style={{ backgroundColor: colors.primary }}
              className="items-center justify-center rounded-lg py-2"
            >
              <AppText size={12} lineHeight={16} weight={700} color="title" numberOfLines={1}>
                {nativeAd.callToAction}
              </AppText>
            </Box>
          </NativeAsset>
        </Box>
      </NativeAdView>
    </Box>
  );
};

type DiscoverListItem =
  | {
      type: 'story';
      story: IStory;
      order: number;
    }
  | {
      type: 'native_ad';
      id: string;
      order: number;
    };

export { DiscoverNativeAd, DiscoverListItem };
