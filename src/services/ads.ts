import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import {
  getTrackingPermissionsAsync,
  requestTrackingPermissionsAsync,
} from 'expo-tracking-transparency';
import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
} from 'react-native-google-mobile-ads';

// ---------------------------------------------------------------------------
// Reklam SDK'sının tek seferlik başlatılması.
// Sıra: (1) UMP ile kullanıcı onayı (AB/İngiltere vb. için zorunlu; AdMob'da
// "Privacy & messaging" mesajı yayınlanmamışsa sessizce geçer) → (2) iOS'ta
// App Tracking Transparency izni (UMP'nin IDFA mesajı zaten sorduysa atlanır)
// → (3) SDK + mediation adaptörlerinin (Unity) başlatılması. Tüm reklamlar bu
// adım tamamlandıktan sonra yüklenir.
// ---------------------------------------------------------------------------

let initPromise: Promise<void> | null = null;
let adsReady = false;
let canRequestAds = true;
const subscribers = new Set<() => void>();

/** iOS'ta ATT izni henüz sorulmadıysa sorar; reddedilse de reklamlar (kişiselleştirilmemiş) gösterilir. */
const requestTrackingIfNeeded = async () => {
  if (Platform.OS !== 'ios') return;

  try {
    const { status, canAskAgain } = await getTrackingPermissionsAsync();
    if (status === 'undetermined' && canAskAgain) {
      await requestTrackingPermissionsAsync();
    }
  } catch {
    // ATT desteklenmiyorsa (iOS < 14) yok say.
  }
};

const markReady = (canRequest: boolean) => {
  adsReady = true;
  canRequestAds = canRequest;
  subscribers.forEach((notify) => notify());
};

export const initializeAds = (): Promise<void> => {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    let canRequest = true;

    try {
      const consentInfo = await AdsConsent.gatherConsent();
      canRequest = consentInfo.canRequestAds;
    } catch {
      // Onay formu yüklenemezse (ağ hatası, mesaj tanımlı değil) önceki onay durumuna bakılır.
      try {
        canRequest = (await AdsConsent.getConsentInfo()).canRequestAds;
      } catch {
        canRequest = true;
      }
    }

    if (canRequest) {
      await requestTrackingIfNeeded();

      try {
        await mobileAds().initialize();
      } catch {
        // SDK başlatılamazsa reklam istekleri yine de denenir.
      }
    }

    markReady(canRequest);
  })();

  return initPromise;
};

const subscribe = (notify: () => void) => {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
};

/** Reklam yüklemeye hazır mı (SDK başlatıldı ve kullanıcı onayı reklam isteğine izin veriyor). */
export const useAdsReady = () => useSyncExternalStore(subscribe, () => adsReady && canRequestAds);

export const waitForAdsReady = async () => {
  await initializeAds();
  return canRequestAds;
};

/** AB kullanıcıları için "Gizlilik tercihleri" girişinin gösterilmesi gerekip gerekmediği. */
export const isPrivacyOptionsRequired = async () => {
  try {
    const info = await AdsConsent.getConsentInfo();
    return (
      info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED
    );
  } catch {
    return false;
  }
};

export const showAdsPrivacyOptions = () => AdsConsent.showPrivacyOptionsForm();

/**
 * Google Ad Inspector'ı açar (mediation adaptörlerinin durumunu ve tek kaynak testini gösterir).
 * Yalnızca AdMob'da test cihazı olarak kayıtlı cihazlarda çalışır; aksi halde hata fırlatır.
 */
export const openAdInspector = async () => {
  await initializeAds();
  await mobileAds().openAdInspector();
};
