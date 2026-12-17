import { Platform } from 'react-native';

export const CREDIT_FILTERS = [
  {
    label: 'Tümü',
    value: 'all',
  },
  {
    label: 'Kredisiz',
    value: 'free',
  },
  {
    label: 'Kredili',
    value: 'paid',
  },
] as const;

export const referralList = [
  {
    label: 'TikTok',
    value: 'tiktok',
  },
  {
    label: 'Instagram',
    value: 'instagram',
  },
  {
    label: 'Facebook',
    value: 'facebook',
  },
  {
    label: 'X (Twitter)',
    value: 'twitter',
  },
  {
    label: 'LinkedIn',
    value: 'linkedin',
  },
  {
    label: 'YouTube',
    value: 'youtube',
  },
  {
    label: 'Reddit',
    value: 'reddit',
  },
  {
    label: 'Eş, Dost ve Aile',
    value: 'friend_family',
  },
  {
    label: 'Diğer',
    value: 'other',
  },
];

export const STORE_URL =
  Platform.OS === 'android'
    ? 'https://play.google.com/store/apps/details?id=com.oakkoca.kimhakli'
    : 'https://apps.apple.com/tr/app/kim-haklı/id6784822130';

export const DEFAULT_SIDE_IMAGE = 'https://kimhakli.tr/logo.png';

export const SUPPORT_URL = 'https://kimhakli.tr/support';
export const TERMS_URL = 'https://kimhakli.tr/terms-of-use';
export const PRIVACY_URL = 'https://kimhakli.tr/privacy-policy';

// Sunucu tarafındaki kurallarla aynı tutulmalı (claim_ad_reward, referral trigger'ı).
export const DAILY_AD_LIMIT = 10;
export const REFERRAL_REWARD = 100;
export const REFERRAL_BONUS_PERCENT = 5;
export const DAILY_CLOSING_HOUR = '22:00';
