import { lightColors, CREDIT_FILTERS } from '@/src/constants';

export interface ICategory {
  id: string;
  code: string;
  name: string;
  created_at: string;
}

export interface IFaq {
  id: string;
  question: string;
  answer: string;
  display_order: number;
}

export type CreditFilter = (typeof CREDIT_FILTERS)[number]['value'];

export type AlertType = 'success' | 'error' | 'warning';
export type ToastType = 'success' | 'error' | 'warning' | 'credit';
export type ShowToastProps = {
  type?: ToastType;
  title: string;
  description: string;
  duration?: number;
  credit?: string;
};

export interface IAppConfig {
  update_message: string;
  android_version: string;
  ios_version: string;
  ad_prize: number;
  vote_prize: number;
  ad_ssv_enabled: boolean;
}

export type ThemeMode = 'light' | 'dark';
export type AppColors = typeof lightColors;
