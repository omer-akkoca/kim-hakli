import React, { PropsWithChildren, useEffect } from 'react';
import { Linking } from 'react-native';
import {
  resetAuth,
  resetBookmark,
  setAuthLoading,
  setSession,
  setUser,
  useAppDispatch,
} from '@/src/store';
import { useSignOut } from '@/src/actions';
import { createUser, getProfile, onAuthStateChanged } from '@/src/services';
import { useAuth, useModal, useToast } from '@/src/hooks';
import { SUPPORT_URL } from '@/src/constants';

const AuthProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const dispatch = useAppDispatch();
  const { show: showToast } = useToast();
  const { show: showModal, hide } = useModal();
  const { session } = useAuth();

  const { mutate: logOut } = useSignOut();

  const sessionUserId = session?.user?.id;

  // Oturum değişikliklerini store'a yansıt.
  useEffect(() => {
    const subscription = onAuthStateChanged((_event, nextSession) => {
      dispatch(setSession(nextSession));

      if (!nextSession?.user) {
        dispatch(resetAuth());
        dispatch(resetBookmark());
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [dispatch]);

  // Oturumdaki kullanıcı değiştiğinde profili yükle (yoksa oluştur).
  useEffect(() => {
    if (!session?.user) return;

    const sessionUser = session.user;
    let cancelled = false;

    const syncProfile = async () => {
      dispatch(setAuthLoading(true));

      try {
        const user = (await getProfile(sessionUser.id)) ?? (await createUser(sessionUser));

        if (cancelled) return;

        if (!user) {
          throw new Error('Profil oluşturulamadı.');
        }

        if (user.status === 'deleted') {
          showModal({
            noClosable: true,
            title: 'Hesabınız Silinmiş',
            subtitle:
              'Hesabınızı yeniden etkinleştirmek istiyorsanız destek sayfamız üzerinden bizimle iletişime geçebilirsiniz.',
            buttons: [
              {
                label: 'Çıkış Yap',
                onPress: () => {
                  logOut();
                  hide();
                },
              },
              {
                label: 'Hesabı Etkinleştir',
                onPress: () => {
                  logOut();
                  hide();
                  Linking.openURL(SUPPORT_URL);
                },
              },
            ],
          });
          return;
        }

        dispatch(setUser(user));
      } catch {
        if (cancelled) return;

        dispatch(resetAuth());
        dispatch(resetBookmark());
        showToast({
          type: 'error',
          title: 'Profil Bilgileri Alınamadı',
          description: 'Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
        });
      } finally {
        if (!cancelled) dispatch(setAuthLoading(false));
      }
    };

    syncProfile();

    return () => {
      cancelled = true;
    };
    // Sadece kullanıcı değiştiğinde çalışır; token yenilemesi profili yeniden çekmez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionUserId]);

  return children;
};

export { AuthProvider };
