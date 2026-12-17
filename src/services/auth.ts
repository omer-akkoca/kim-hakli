import { Platform } from 'react-native';
import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';
import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '@/src/configs';
import { EmailCredentials, IUser } from '@/src/types';
import { deactivateStoredPushToken } from './notifications';
import { getProfile } from './profile';

export const onAuthStateChanged = (
  callback: (event: AuthChangeEvent, session: Session | null) => void | Promise<void>,
) => {
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => callback(event, session));

  return subscription;
};

export async function signInWithGoogle(): Promise<{ cancelled: boolean }> {
  try {
    await GoogleSignin.hasPlayServices({
      showPlayServicesUpdateDialog: true,
    });

    const userInfo = await GoogleSignin.signIn();

    if (userInfo.type === 'cancelled') {
      return { cancelled: true };
    }

    const idToken = userInfo.data.idToken;

    if (!idToken) {
      throw new Error('Google girişi için hesap seçilmedi, lütfen tekrar deneyin.');
    }

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });

    if (error) throw error;

    return { cancelled: false };
  } catch (error) {
    if ((error as { code?: string })?.code === statusCodes.SIGN_IN_CANCELLED) {
      return { cancelled: true };
    }

    throw error;
  }
}

export async function signInWithApple(): Promise<{ cancelled: boolean }> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      throw new Error('Apple girişi için hesap seçilmedi.');
    }

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
    });

    if (error) throw error;

    return { cancelled: false };
  } catch (error) {
    if ((error as { code?: string })?.code === 'ERR_REQUEST_CANCELED') {
      return { cancelled: true };
    }

    throw error;
  }
}

export async function signInWithEmail({ email, password }: EmailCredentials) {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) throw error;

  return true;
}

/**
 * Kayıt olur. Supabase'de "Confirm email" açıksa oturum dönmez;
 * bu durumda `needsConfirmation: true` döner ve kullanıcıdan e-postasını doğrulaması istenir.
 */
export async function signUpWithEmail({
  email,
  password,
}: EmailCredentials): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) throw error;

  // Kayıtlı bir e-posta ile tekrar kayıt denenirse Supabase hata yerine
  // kimliği (identities) boş bir kullanıcı döner.
  if (data.user && data.user.identities?.length === 0) {
    throw Object.assign(new Error('user_already_exists'), { code: 'user_already_exists' });
  }

  return { needsConfirmation: !data.session };
}

export async function signOut() {
  // Oturum kapanmadan önce bu cihazın token'ını pasifleştir (RLS için oturum gerekli).
  await deactivateStoredPushToken();

  const { error } = await supabase.auth.signOut();

  if (error) throw error;

  if (GoogleSignin.getCurrentUser()) {
    try {
      await GoogleSignin.signOut();
    } catch {
      // Google oturumu zaten kapalıysa yok say.
    }
  }

  return true;
}

/**
 * Oturum açan kullanıcı için profil satırı oluşturur. Satır zaten varsa
 * (ON CONFLICT DO NOTHING) mevcut profil okunur.
 */
export const createUser = async (user: User): Promise<IUser | null> => {
  const provider = user.app_metadata?.provider ?? user.app_metadata?.providers?.[0] ?? null;

  const { error, data } = await supabase
    .from('users')
    .upsert(
      {
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
        avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        provider,
        updated_at: new Date().toISOString(),
        platform: Platform.OS,
      },
      {
        onConflict: 'id',
        ignoreDuplicates: true,
      },
    )
    .select()
    .maybeSingle();

  if (error) throw error;

  return data ?? (await getProfile(user.id));
};
