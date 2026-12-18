import { supabase } from '@/src/configs';
import {
  DeleteAccountResponse,
  GetMyTotalCreditsResponse,
  IUser,
  UnlockedStory,
  UpdateProfileParams,
  UpdateProfileResponse,
  UpdateReferralSourceParams,
  UserStoryStats,
} from '@/src/types';
import {
  CAN_APPLY_REFERRAL_CODE,
  COMPLETE_PROFILE,
  DELETE_ACCOUNT,
  GET_MY_TOTAL_CREDITS,
  GET_USER_STORY_STATS,
  GET_USER_UNLOCKED_STORIES,
} from '@/src/constants';
import { uploadAvatar } from './storage';

/** Profil yoksa `null` döner; ağ/yetki hataları fırlatılır. */
export const getProfile = async (userId: string): Promise<IUser | null> => {
  const { data, error } = await supabase.from('users').select('*').eq('id', userId).maybeSingle();

  if (error) throw error;

  return data;
};

export const getUserStoryStats = async (): Promise<UserStoryStats> => {
  const { data, error } = await supabase.rpc(GET_USER_STORY_STATS);

  if (error) throw error;

  return data as UserStoryStats;
};

export const getUserUnlockedStories = async (userId: string): Promise<UnlockedStory[]> => {
  // Sunucu auth.uid() kullanır; parametre eski sürümlerle uyumluluk için gönderilir.
  const { data, error } = await supabase.rpc(GET_USER_UNLOCKED_STORIES, { p_user_id: userId });

  if (error) throw error;

  return data ?? [];
};

export const deleteAccount = async (): Promise<DeleteAccountResponse> => {
  const { data, error } = await supabase.functions.invoke(DELETE_ACCOUNT);

  if (error) throw error;

  return data as DeleteAccountResponse;
};

export const updateReferralSource = async ({
  userId,
  referralSource,
}: UpdateReferralSourceParams) => {
  const { data, error } = await supabase
    .from('users')
    .update({
      referral_source: referralSource,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw new Error(error.message || 'Bilgi güncellenirken hata oluştu.');

  return data;
};

export const updateProfile = async ({
  userId,
  fullName,
  photo,
  gender,
  referralCode,
}: UpdateProfileParams): Promise<UpdateProfileResponse> => {
  const shouldUpdateAvatar = photo !== undefined;
  const avatarPath = shouldUpdateAvatar ? await uploadAvatar(userId, photo) : null;

  const { data, error } = await supabase.rpc(COMPLETE_PROFILE, {
    p_full_name: fullName,
    p_gender: gender,
    p_avatar_path: avatarPath,
    p_should_update_avatar: shouldUpdateAvatar,
    p_referral_code: referralCode?.trim().toUpperCase() || null,
  });

  if (error) {
    throw new Error(error.message || 'Profil güncellenemedi.');
  }

  return data;
};

export const getAvatarUrl = async (avatarPath: string): Promise<string> => {
  const { data, error } = await supabase.storage
    .from('avatars')
    .createSignedUrl(avatarPath, 60 * 60);

  if (error) {
    throw new Error(error.message || 'Profil fotoğrafı alınamadı.');
  }

  return data.signedUrl;
};

export const getCanApplyReferralCode = async (): Promise<boolean> => {
  const { data, error } = await supabase.rpc(CAN_APPLY_REFERRAL_CODE);

  if (error) {
    throw new Error(error.message);
  }

  return data;
};

export const getMyTotalCredits = async (): Promise<GetMyTotalCreditsResponse> => {
  const { data, error } = await supabase.rpc(GET_MY_TOTAL_CREDITS);

  if (error) {
    throw new Error(error.message);
  }

  return data;
};
