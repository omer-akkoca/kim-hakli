import React, { useEffect, useState } from 'react';
import { TextInput } from 'react-native';
import { Image } from 'expo-image';
import { ImagePickerAsset } from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { DeleteVector, EditVector, PasteVector, SaveVector } from '@/assets';
import { Box, HStack, VStack } from '@/components/ui';
import { genderType } from '@/src/types';
import { profileKeys, useCanApplyReferralCode, useUpdateProfile } from '@/src/actions';
import { getErrorMessage, pickProfileImage } from '@/src/utils';
import { clearRefCode, setUser, useAppDispatch, useAppSelector } from '@/src/store';
import { ProfileFormValues, profileSchema } from '@/src/schemas';
import { useAppState, useTheme, useToast } from '@/src/hooks';
import {
  AppText,
  AppCard,
  AppAlert,
  AppDivider,
  AppLoading,
  AppIconButton,
  AppPrimaryButton,
  AppSecondaryButton,
} from '../ui';
import { ProfileAvatar } from './ProfileAvatar';

interface ProfileSettingsProps {
  onSave?: () => void;
}

const GENDER_OPTIONS: { value: Exclude<genderType, undefined>; label: string }[] = [
  { value: 'male', label: 'Erkek' },
  { value: 'female', label: 'Kadın' },
  { value: 'other', label: 'Diğer' },
];

const ProfileSettings: React.FC<ProfileSettingsProps> = ({ onSave }) => {
  const { colors } = useTheme();
  const { show } = useToast();
  const { refCode } = useAppState();
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();

  const user = useAppSelector((state) => state.auth.user);

  const { mutate, isPending } = useUpdateProfile();
  const { data: canApplyReferralCode = false, isLoading } = useCanApplyReferralCode(user?.id);

  const {
    control,
    handleSubmit,
    reset,
    formState: { isValid, isSubmitting },
    setValue,
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onChange',
    defaultValues: {
      fullName: user?.full_name ?? '',
      referralCode: refCode ?? '',
    },
  });

  // Davet kodu uygulanamıyorsa gizli alandaki (linkten gelen) kod formu geçersiz kılmasın.
  useEffect(() => {
    if (!isLoading && !canApplyReferralCode) {
      setValue('referralCode', '', { shouldValidate: true });
    }
  }, [isLoading, canApplyReferralCode, setValue]);

  const [photo, setPhoto] = useState<ImagePickerAsset | undefined>();
  const [gender, setGender] = useState<genderType>(user?.gender);

  const handleSelectPhoto = async () => {
    try {
      const asset = await pickProfileImage();
      if (asset) setPhoto(asset);
    } catch (error) {
      show({
        type: 'error',
        title: 'Hata',
        description: getErrorMessage(error, 'Fotoğraf seçiminde bir hata meydana geldi.'),
      });
    }
  };

  const handlePasteRefCode = async () => {
    const copiedRefCode = (await Clipboard.getStringAsync()).trim().toUpperCase();
    if (copiedRefCode) {
      setValue('referralCode', copiedRefCode, { shouldValidate: true, shouldDirty: true });
    }
  };

  const handleReset = () => {
    reset({ fullName: user?.full_name ?? '', referralCode: refCode ?? '' });
    setPhoto(undefined);
    setGender(user?.gender);
  };

  const handleSave = (data: ProfileFormValues) => {
    if (!user) return;

    // Davet kodu yalnızca uygulanabildiği (alan görünür olduğu) durumda gönderilir.
    const referralCode = canApplyReferralCode ? data.referralCode?.trim() : undefined;
    const hasReferralCode = Boolean(referralCode);

    mutate(
      { fullName: data.fullName, referralCode, userId: user.id, photo, gender },
      {
        onSuccess: ({ user: updatedUser, referral }) => {
          dispatch(setUser(updatedUser));

          if (photo) {
            queryClient.invalidateQueries({
              queryKey: profileKeys.avatar(updatedUser.id, updatedUser.avatar_path),
            });
            setPhoto(undefined);
          }

          if (hasReferralCode) {
            dispatch(clearRefCode());
            queryClient.invalidateQueries({
              queryKey: profileKeys.canApplyReferralCode(updatedUser.id),
            });
          }

          if (hasReferralCode && referral.success) {
            show({
              type: 'success',
              title: 'Başarılı',
              description: 'Profiliniz güncellendi ve davet kodunuz başarıyla uygulandı.',
            });
          } else if (hasReferralCode) {
            show({
              type: 'warning',
              title: 'Profil güncellendi',
              description: getErrorMessage(referral.reason, 'Davet kodu uygulanamadı.'),
            });
          } else {
            show({ type: 'success', title: 'Başarılı', description: 'Profiliniz güncellendi.' });
          }

          onSave?.();
        },
        onError: (error) => {
          show({ type: 'error', title: 'Hata', description: getErrorMessage(error) });
        },
      },
    );
  };

  if (isLoading) return <AppLoading />;

  return (
    <VStack space="2xl">
      <Box className="items-center justify-center">
        <Box className="relative">
          {photo ? (
            <Image
              source={{ uri: photo.uri }}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={200}
              recyclingKey={photo.assetId}
              style={{
                width: 140,
                height: 140,
                borderRadius: 140,
                borderColor: colors.primary,
                borderWidth: 1.75,
              }}
            />
          ) : (
            <ProfileAvatar size={140} borderColor={colors.primary} borderWidth={1.75} />
          )}
          <Box className="absolute -right-1 -bottom-1">
            <AppIconButton icon={EditVector} onPress={handleSelectPhoto} withBg color="title" />
          </Box>
        </Box>
      </Box>
      <VStack space="md">
        <AppText size={16} lineHeight={22} weight={600} color="headline" className="-tracking-2">
          Kullanıcı Adı
        </AppText>
        <Controller
          control={control}
          name="fullName"
          render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
            <>
              <AppCard>
                <TextInput
                  className="p-4 m-0"
                  style={{ fontFamily: 'Inter-Medium', color: colors.headline }}
                  placeholderTextColor={colors.headline_50}
                  placeholder="Kullanıcı adınızı giriniz..."
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                />
              </AppCard>
              <AppAlert
                message={
                  error?.message ??
                  'Kullanıcı adınız diğer kullanıcılar tarafından görülebilir. Lütfen sizi temsil eden bir kullanıcı adı seçiniz.'
                }
                type={error ? 'error' : 'warning'}
              />
            </>
          )}
        />
      </VStack>
      <VStack space="md">
        <AppText size={16} lineHeight={22} weight={600} color="headline" className="-tracking-2">
          Cinsiyet
        </AppText>
        <HStack space="md">
          {GENDER_OPTIONS.map((option) => (
            <GenderCard
              key={option.value}
              label={option.label}
              active={gender === option.value}
              onPress={() => setGender(option.value)}
            />
          ))}
        </HStack>
      </VStack>
      {canApplyReferralCode ? (
        <VStack space="md">
          <AppText size={16} lineHeight={22} weight={600} color="headline" className="-tracking-2">
            Davet Kodu
          </AppText>
          <Controller
            control={control}
            name="referralCode"
            render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
              <>
                <AppCard>
                  <HStack className="flex-1 items-center justify-center px-4">
                    <TextInput
                      className="flex-1 px-0 py-4 m-0"
                      style={{ fontFamily: 'Inter-Medium', color: colors.headline }}
                      placeholderTextColor={colors.headline_50}
                      placeholder="Davet kodunuzu giriniz..."
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={8}
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                    />
                    <AppIconButton
                      icon={PasteVector}
                      onPress={handlePasteRefCode}
                      color="headline_50"
                      size={20}
                    />
                  </HStack>
                </AppCard>
                <AppAlert
                  message={
                    error?.message ??
                    'Davet kodu, sizi davet eden kişinin size verdiği özel bir koddur. Eğer bir davet kodunuz yoksa bu alanı boş bırakabilirsiniz.'
                  }
                  type={error ? 'error' : 'warning'}
                />
              </>
            )}
          />
        </VStack>
      ) : null}

      <AppDivider />
      <VStack space="lg">
        <AppPrimaryButton
          icon={SaveVector}
          label="Kaydet"
          onPress={handleSubmit(handleSave)}
          disabled={!isValid || !gender || isPending || isSubmitting}
          loading={isPending || isSubmitting}
        />
        <AppSecondaryButton icon={DeleteVector} label="İptal Et" onPress={handleReset} />
      </VStack>
    </VStack>
  );
};

interface GenderCardProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

const GenderCard: React.FC<GenderCardProps> = ({ label, active, onPress }) => {
  const { colors } = useTheme();

  return (
    <AppCard
      flex
      onPress={onPress}
      style={{ borderWidth: 1.75, borderColor: active ? colors.primary : colors.transparent }}
    >
      <Box className="py-3">
        <AppText
          weight={active ? 500 : 400}
          color={active ? 'primary' : 'headline'}
          className="text-center text-base"
        >
          {label}
        </AppText>
      </Box>
    </AppCard>
  );
};

export { ProfileSettings };
