import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import {
  AdEventType,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';
import { useQueryClient } from '@tanstack/react-query';
import { ADS } from '@/src/constants';
import { useAppDispatch, increaseCredit, useAppSelector } from '@/src/store';
import { appKeys, profileKeys, useClaimAdReward, useGetAppConfig } from '@/src/actions';
import { getAdRewardStatus, waitForAdsReady } from '@/src/services';
import { useToast } from './useToast';

// ---------------------------------------------------------------------------
// Uygulama genelinde tek bir ödüllü reklam paylaşılır (profil ve sıralama
// ekranları aynı anda ayrı reklam yüklemez).
//
// Server-Side Verification (SSV): AdMob, ödül kazanıldığında admob-ssv edge
// function'ına imzalı bir callback atar; kredi sunucuda verilir. SSV seçenekleri
// (kullanıcı kimliği + tek kullanımlık nonce) yalnızca reklam oluşturulurken
// verilebildiği için her yüklemede yeni bir reklam örneği oluşturulur.
// ---------------------------------------------------------------------------

const REWARDED_AD_MAX_AGE_MS = 55 * 60 * 1000;
const RETRY_AFTER_ERROR_MS = 60 * 1000;
const SSV_POLL_INTERVAL_MS = 1500;
const SSV_POLL_TIMEOUT_MS = 15000;

type ActiveHandlers = {
  onEarned?: (nonce: string) => void;
  onClosed?: () => void;
};

let rewardedAd: RewardedAd | null = null;
let currentUserId: string | null = null;
let removeListeners: (() => void) | null = null;
let isAdLoaded = false;
let reloadTimer: ReturnType<typeof setTimeout> | null = null;
let activeHandlers: ActiveHandlers = {};
let canRequestAds = false;
const subscribers = new Set<() => void>();

const createNonce = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}${Math.random()
    .toString(36)
    .slice(2, 12)}`;

const setAdLoaded = (value: boolean) => {
  isAdLoaded = value;
  subscribers.forEach((notify) => notify());
};

const clearReloadTimer = () => {
  if (reloadTimer) {
    clearTimeout(reloadTimer);
    reloadTimer = null;
  }
};

const scheduleReload = (delay: number) => {
  clearReloadTimer();
  reloadTimer = setTimeout(createAndLoadAd, delay);
};

/** Yeni bir reklam örneği oluşturur (yeni nonce ile) ve yükler. */
function createAndLoadAd() {
  if (!canRequestAds) return;

  clearReloadTimer();
  removeListeners?.();
  setAdLoaded(false);

  const nonce = createNonce();
  const ad = RewardedAd.createForAdRequest(__DEV__ ? TestIds.REWARDED : ADS.rewarded, {
    serverSideVerificationOptions: {
      userId: currentUserId ?? undefined,
      customData: nonce,
    },
  });

  const unsubscribers = [
    ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      setAdLoaded(true);
      // Yüklenen reklam belli bir süre sonra geçersiz olur; tazele.
      scheduleReload(REWARDED_AD_MAX_AGE_MS);
    }),
    ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
      activeHandlers.onEarned?.(nonce);
    }),
    ad.addAdEventListener(AdEventType.CLOSED, () => {
      activeHandlers.onClosed?.();
      activeHandlers = {};
      createAndLoadAd();
    }),
    ad.addAdEventListener(AdEventType.ERROR, () => {
      activeHandlers.onClosed?.();
      activeHandlers = {};
      setAdLoaded(false);
      scheduleReload(RETRY_AFTER_ERROR_MS);
    }),
  ];

  removeListeners = () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  rewardedAd = ad;
  ad.load();
}

let setupStarted = false;

const ensureRewardedAd = async () => {
  if (setupStarted) return;
  setupStarted = true;

  // SDK başlatılıp kullanıcı onayı alınmadan reklam istenmez.
  canRequestAds = await waitForAdsReady();
  createAndLoadAd();
};

/** Oturumdaki kullanıcı değişince reklam yeni kullanıcı kimliğiyle yeniden oluşturulur. */
const setRewardedAdUser = (userId: string | null) => {
  if (userId === currentUserId) return;
  currentUserId = userId;
  if (setupStarted && canRequestAds) createAndLoadAd();
};

const subscribe = (notify: () => void) => {
  ensureRewardedAd();
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

const getSnapshot = () => isAdLoaded;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useRewardedAd = () => {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const { show } = useToast();
  const { mutate: claimLegacyReward } = useClaimAdReward();
  const { data: appConfig } = useGetAppConfig();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);

  const isLoaded = useSyncExternalStore(subscribe, getSnapshot);

  const [isWatching, setIsWatching] = useState(false);
  const [isRewarding, setIsRewarding] = useState(false);

  // Geliştirmede test reklam birimi kullanıldığı için AdMob SSV callback'i gelmez;
  // bu durumda eski akış kullanılır.
  const useSsv = Boolean(appConfig?.ad_ssv_enabled) && !__DEV__;

  useEffect(() => {
    setRewardedAdUser(userId);
  }, [userId]);

  const isLoading = isWatching || isRewarding;
  const isDisabled = !isLoaded || isLoading || !userId;

  const showCreditToast = useCallback(
    (earnedCredit: number, remainingAds: number) => {
      show({
        type: 'credit',
        title: 'Tebrikler!',
        description: `İzleyerek +${earnedCredit} kredi kazandın! Bugün ${remainingAds} izleme hakkın kaldı.`,
        credit: `+${earnedCredit}`,
      });
    },
    [show],
  );

  const showLimitToast = useCallback(() => {
    show({
      type: 'warning',
      title: 'Günlük limite ulaştın.',
      description: 'Yarın yeniden reklam izleyerek kredi kazanabilirsin.',
    });
  }, [show]);

  const refreshCredits = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: profileKeys.totalCredits(userId ?? undefined) });
    queryClient.invalidateQueries({ queryKey: appKeys.leaderboard });
  }, [queryClient, userId]);

  /** SSV: kredi sunucuda verilir; sonucu nonce ile sorgula. */
  const waitForSsvReward = useCallback(
    async (nonce: string) => {
      setIsRewarding(true);
      const deadline = Date.now() + SSV_POLL_TIMEOUT_MS;

      try {
        while (Date.now() < deadline) {
          await delay(SSV_POLL_INTERVAL_MS);

          const result = await getAdRewardStatus(nonce).catch(() => null);
          if (!result || result.status === 'pending') continue;

          if (result.status === 'credited') {
            dispatch(increaseCredit(result.earned_credit ?? 0));
            refreshCredits();
            showCreditToast(result.earned_credit ?? 0, result.remaining_ads ?? 0);
          } else if (result.status === 'limit_reached') {
            showLimitToast();
          } else {
            show({ type: 'error', title: 'Kredi eklenemedi.', description: 'Lütfen tekrar dene.' });
          }
          return;
        }

        // Callback gecikebilir; kredi geldiğinde bakiye sunucudan güncellenir.
        show({
          type: 'success',
          title: 'Ödülün işleniyor',
          description: 'Kazandığın kredi birkaç saniye içinde hesabına eklenecek.',
        });
        setTimeout(refreshCredits, SSV_POLL_TIMEOUT_MS);
      } finally {
        setIsRewarding(false);
      }
    },
    [dispatch, refreshCredits, show, showCreditToast, showLimitToast],
  );

  /** Eski akış (SSV kapalıyken): ödül istemciden talep edilir. */
  const claimReward = useCallback(() => {
    setIsRewarding(true);

    claimLegacyReward(undefined, {
      onSuccess: (data) => {
        if (data.success) {
          dispatch(increaseCredit(data.earned_credit));
          queryClient.invalidateQueries({ queryKey: appKeys.leaderboard });
          showCreditToast(data.earned_credit, data.remaining_ads);
        } else {
          showLimitToast();
        }
      },
      onError: () => {
        show({ type: 'error', title: 'Kredi eklenemedi.', description: 'Lütfen tekrar dene.' });
      },
      onSettled: () => setIsRewarding(false),
    });
  }, [claimLegacyReward, dispatch, queryClient, show, showCreditToast, showLimitToast]);

  const watchAndEarn = useCallback(async () => {
    if (isDisabled || !rewardedAd) return;

    // Reklam başka bir kullanıcı kimliğiyle yüklendiyse (hesap değişimi) yeniden yükle.
    if (currentUserId !== userId) {
      setRewardedAdUser(userId);
      return;
    }

    activeHandlers = {
      onEarned: (nonce) => (useSsv ? waitForSsvReward(nonce) : claimReward()),
      onClosed: () => setIsWatching(false),
    };

    setIsWatching(true);

    try {
      await rewardedAd.show();
    } catch {
      activeHandlers = {};
      setIsWatching(false);
      createAndLoadAd();
    }
  }, [claimReward, isDisabled, useSsv, userId, waitForSsvReward]);

  return {
    watchAndEarn,
    isLoading,
    isDisabled,
  };
};
