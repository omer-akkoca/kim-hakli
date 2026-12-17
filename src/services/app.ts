import { supabase } from '@/src/configs';
import {
  CLAIM_AD_REWARD,
  GET_AD_REWARD_STATUS,
  GET_ALL_TIME_LEADERBOARD,
  GET_MONTHLY_LEADERBOARD,
} from '@/src/constants';
import {
  AdRewardStatusResponse,
  ClaimAdRewardResponse,
  GetLeaderBoardResponse,
  IAppConfig,
} from '@/src/types';
import { mapLeaderBoardProfiles } from './storage';

export const getAppConfig = async (): Promise<IAppConfig> => {
  const { data, error } = await supabase
    .from('app_config')
    .select('update_message, android_version, ios_version, ad_prize, vote_prize, ad_ssv_enabled')
    .single();

  if (error) throw error;

  return data;
};

const getLeaderBoard = async (rpcName: string): Promise<GetLeaderBoardResponse> => {
  const { data, error } = await supabase.rpc(rpcName);

  if (error) throw error;

  const [leaderboard, [currentUser]] = await Promise.all([
    mapLeaderBoardProfiles(data?.leaderboard ?? []),
    mapLeaderBoardProfiles(data?.current_user ? [data.current_user] : []),
  ]);

  return {
    leaderboard: [...leaderboard].sort((a, b) => a.order - b.order),
    current_user: currentUser ?? null,
  };
};

export const getAllTimeLeaderBoard = () => getLeaderBoard(GET_ALL_TIME_LEADERBOARD);

export const getMonthlyLeaderBoard = () => getLeaderBoard(GET_MONTHLY_LEADERBOARD);

export const claimAdReward = async (): Promise<ClaimAdRewardResponse> => {
  const { data, error } = await supabase.rpc(CLAIM_AD_REWARD);

  if (error) throw error;

  return data;
};

/** SSV akışında, reklam gösterilirken gönderilen nonce'un sonucunu döner. */
export const getAdRewardStatus = async (nonce: string): Promise<AdRewardStatusResponse> => {
  const { data, error } = await supabase.rpc(GET_AD_REWARD_STATUS, { p_nonce: nonce });

  if (error) throw error;

  return data as AdRewardStatusResponse;
};
