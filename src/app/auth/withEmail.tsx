import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { EmailVector, PersonVector } from '@/assets';
import { HStack, Pressable, VStack } from '@/components/ui';
import {
  AppBackground,
  AppBar,
  AppInput,
  AppNamedLogo,
  AppPrimaryButton,
  AppScrollView,
  AppText,
} from '@/src/components';
import { useEmailSignIn, useEmailSignUp } from '@/src/actions';
import { SignInFormValues, signInSchema, SignUpFormValues, signUpSchema } from '@/src/schemas';
import { useTheme, useToast } from '@/src/hooks';
import { getErrorMessage } from '@/src/utils';

type Mode = 'signIn' | 'signUp';

const WithEmail = () => {
  const [mode, setMode] = useState<Mode>('signIn');

  return (
    <AppBackground>
      <AppBar backIcon title={mode === 'signIn' ? 'E-posta ile Giriş' : 'E-posta ile Kayıt'} />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <AppScrollView
          topPadding
          bottomPadding
          safeBottom
          paddingHorizontal={24}
          keyboardShouldPersistTaps="handled"
        >
          <VStack space="2xl">
            <VStack space="sm" className="items-center">
              <AppNamedLogo fontSize={20} imageSize={40} />
              <AppText color="headline" className="text-center" size={16} lineHeight={24}>
                Hikayeleri oku, kendi kararını ver.
              </AppText>
            </VStack>

            <ModeTabs mode={mode} onChange={setMode} />

            {mode === 'signIn' ? (
              <SignInForm key="signIn" />
            ) : (
              <SignUpForm key="signUp" onRegistered={() => setMode('signIn')} />
            )}
          </VStack>
        </AppScrollView>
      </KeyboardAvoidingView>
    </AppBackground>
  );
};

const ModeTabs: React.FC<{ mode: Mode; onChange: (mode: Mode) => void }> = ({ mode, onChange }) => {
  const { colors } = useTheme();

  const tabs: { key: Mode; label: string }[] = [
    { key: 'signIn', label: 'Giriş Yap' },
    { key: 'signUp', label: 'Kayıt Ol' },
  ];

  return (
    <HStack
      className="rounded-xl p-1 border"
      style={{ backgroundColor: colors.appCardBg, borderColor: colors.appCardBorder }}
    >
      {tabs.map((tab) => {
        const active = tab.key === mode;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            className="flex-1 h-10 items-center justify-center rounded-lg"
            style={{ backgroundColor: active ? colors.primary : colors.transparent }}
          >
            <AppText weight={600} color={active ? 'white' : 'headline_75'}>
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </HStack>
  );
};

const SignInForm = () => {
  const { replace } = useRouter();
  const { show } = useToast();
  const { mutate, isPending } = useEmailSignIn();

  const {
    control,
    handleSubmit,
    formState: { isValid },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    mode: 'onChange',
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = (values: SignInFormValues) => {
    mutate(values, {
      onSuccess: () => {
        replace('/');
        show({ type: 'success', title: 'Hoş geldin!', description: 'Başarıyla giriş yaptın.' });
      },
      onError: (error) => {
        show({ type: 'error', title: 'Giriş yapılamadı', description: getErrorMessage(error) });
      },
    });
  };

  return (
    <VStack space="lg">
      <AppInput
        control={control}
        name="email"
        label="E-posta"
        placeholder="E-posta adresinizi giriniz..."
        keyboardType="email-address"
      />
      <AppInput
        control={control}
        name="password"
        label="Şifre"
        placeholder="Şifrenizi giriniz..."
        secureTextEntry
      />
      <AppPrimaryButton
        icon={EmailVector}
        label="Giriş Yap"
        onPress={handleSubmit(onSubmit)}
        disabled={!isValid || isPending}
        loading={isPending}
      />
    </VStack>
  );
};

const SignUpForm: React.FC<{ onRegistered: () => void }> = ({ onRegistered }) => {
  const { replace } = useRouter();
  const { show } = useToast();
  const { mutate, isPending } = useEmailSignUp();

  const {
    control,
    handleSubmit,
    formState: { isValid },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    mode: 'onChange',
    defaultValues: { email: '', password: '', passwordConfirm: '' },
  });

  const onSubmit = ({ email, password }: SignUpFormValues) => {
    mutate(
      { email, password },
      {
        onSuccess: ({ needsConfirmation }) => {
          if (needsConfirmation) {
            show({
              type: 'success',
              title: 'Kayıt başarılı',
              description:
                'E-posta adresine bir doğrulama bağlantısı gönderdik. Doğruladıktan sonra giriş yapabilirsin.',
              duration: 8000,
            });
            onRegistered();
            return;
          }

          replace('/');
          show({ type: 'success', title: 'Hoş geldin!', description: 'Hesabın oluşturuldu.' });
        },
        onError: (error) => {
          show({ type: 'error', title: 'Kayıt olunamadı', description: getErrorMessage(error) });
        },
      },
    );
  };

  return (
    <VStack space="lg">
      <AppInput
        control={control}
        name="email"
        label="E-posta"
        placeholder="E-posta adresinizi giriniz..."
        keyboardType="email-address"
      />
      <AppInput
        control={control}
        name="password"
        label="Şifre"
        placeholder="En az 6 karakter"
        secureTextEntry
      />
      <AppInput
        control={control}
        name="passwordConfirm"
        label="Şifre Tekrar"
        placeholder="Şifrenizi tekrar giriniz..."
        secureTextEntry
      />
      <AppPrimaryButton
        icon={PersonVector}
        label="Kayıt Ol"
        onPress={handleSubmit(onSubmit)}
        disabled={!isValid || isPending}
        loading={isPending}
      />
    </VStack>
  );
};

export default WithEmail;
