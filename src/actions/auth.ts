import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signOut,
  signUpWithEmail,
} from '@/src/services';
import { useToast } from '@/src/hooks/useToast';
import { getErrorMessage } from '@/src/utils';

const PUBLIC_QUERY_ROOTS = ['app-config', 'categories', 'faqs'];

export const useGoogleSignIn = () => {
  return useMutation({ mutationFn: signInWithGoogle });
};

export const useAppleSignIn = () => {
  return useMutation({ mutationFn: signInWithApple });
};

export const useEmailSignIn = () => {
  return useMutation({ mutationFn: signInWithEmail });
};

export const useEmailSignUp = () => {
  return useMutation({ mutationFn: signUpWithEmail });
};

export const useSignOut = () => {
  const { replace } = useRouter();
  const queryClient = useQueryClient();
  const { show } = useToast();

  return useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      // Önceki kullanıcıya ait önbelleği temizle (herkese açık veriler kalır).
      queryClient.removeQueries({
        predicate: (query) => !PUBLIC_QUERY_ROOTS.includes(String(query.queryKey[0])),
      });
      replace('/auth/login');
    },
    onError: (error) => {
      show({ type: 'error', title: 'Çıkış yapılamadı', description: getErrorMessage(error) });
    },
  });
};
