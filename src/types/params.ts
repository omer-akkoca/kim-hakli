import { ImagePickerAsset } from 'expo-image-picker';
import { CreditFilter } from './common';
import { StoryArtStyle } from './story';
import { genderType } from './user';

// story

export interface UnlockStoryParams {
  storyId: string;
}

export interface BookmarkParams {
  userId: string;
  storyId: string;
}

export interface GetStoriesParams {
  artStyle?: StoryArtStyle | null;
  categoryCode?: string | null;
  creditFilter?: CreditFilter;
  /** Giriş yapmış kullanıcının oy verdiği hikayeleri listeden çıkar. */
  hideVoted?: boolean;
  /** hideVoted için gerekli; önbellek anahtarının kullanıcıya özel olmasını da sağlar. */
  userId?: string;
  page?: number;
  limit?: number;
}

export interface SearchStoriesParams {
  query: string;
}

export interface UpdateReferralSourceParams {
  userId: string;
  referralSource: string;
}

export interface UpdateProfileParams {
  userId: string;
  fullName: string;
  photo?: ImagePickerAsset;
  gender: genderType;
  referralCode?: string;
}

export interface GetAvatarUrlParams {
  userId?: string;
  avatarPath?: string | null;
}

export interface GetStoryAccessParams {
  userId?: string;
  storyId: string;
}

export interface VoteStoryParams {
  storyId: string;
  sideId: string;
}

export interface EmailCredentials {
  email: string;
  password: string;
}
