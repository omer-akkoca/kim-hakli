import { useMutation, useQuery } from '@tanstack/react-query';
import {
  claimAdReward,
  getAllTimeLeaderBoard,
  getAppConfig,
  getMonthlyLeaderBoard,
} from '@/src/services';
import { useAuth } from '@/src/hooks/useAuth';

export const appKeys = {
  appConfig: ['app-config'] as const,
  leaderboard: ['leaderboard'] as const,
  allTimeLeaderboard: (userId?: string) => ['leaderboard', 'alltime', userId] as const,
  monthlyLeaderboard: (userId?: string) => ['leaderboard', 'monthly', userId] as const,
};

export const useGetAppConfig = () => {
  return useQuery({
    queryKey: appKeys.appConfig,
    queryFn: getAppConfig,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  });
};

export const useGetAllTimeLeaderBoard = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: appKeys.allTimeLeaderboard(user?.id),
    queryFn: getAllTimeLeaderBoard,
    enabled: Boolean(user?.id),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
};

export const useGetMonthlyLeaderBoard = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: appKeys.monthlyLeaderboard(user?.id),
    queryFn: getMonthlyLeaderBoard,
    enabled: Boolean(user?.id),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
};

export const useClaimAdReward = () => {
  return useMutation({
    mutationFn: claimAdReward,
  });
};
