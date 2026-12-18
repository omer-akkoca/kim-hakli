import React, { useEffect, useState } from 'react';
import { SvgProps } from 'react-native-svg';
import { useRouter } from 'expo-router';
import {
  LockOutlineVector,
  ProfileOutlineVector,
  RightChevronVector,
  SettingsVector,
} from '@/assets';
import { HStack } from '@/components/ui';
import {
  AppBackground,
  AppBar,
  AppCard,
  AppScrollView,
  AppText,
  DeleteAccountCard,
} from '@/src/components';
import { isPrivacyOptionsRequired, openAdInspector, showAdsPrivacyOptions } from '@/src/services';
import { useTheme, useToast } from '@/src/hooks';

const SettingsPage = () => {
  const router = useRouter();
  const { show: showToast } = useToast();
  const [showPrivacyOptions, setShowPrivacyOptions] = useState(false);

  // AB/İngiltere kullanıcıları reklam onayını değiştirebilmeli (Google UMP zorunluluğu).
  useEffect(() => {
    isPrivacyOptionsRequired().then(setShowPrivacyOptions);
  }, []);

  return (
    <AppBackground>
      <AppBar backIcon title="Ayarlar" />
      <AppScrollView topPadding bottomPadding safeBottom paddingHorizontal={24} gap={16}>
        <SettingsRow
          icon={ProfileOutlineVector}
          label="Profili Düzenle"
          onPress={() => router.push('/edit_profile')}
        />
        {showPrivacyOptions ? (
          <SettingsRow
            icon={LockOutlineVector}
            label="Reklam Gizlilik Tercihleri"
            onPress={() => {
              showAdsPrivacyOptions().catch(() => undefined);
            }}
          />
        ) : null}
        {__DEV__ ? (
          <SettingsRow
            icon={SettingsVector}
            label="Ad Inspector (Geliştirici)"
            onPress={() => {
              openAdInspector().catch((error: unknown) => {
                showToast({
                  type: 'error',
                  title: 'Ad Inspector açılamadı',
                  description:
                    error instanceof Error
                      ? error.message
                      : 'Cihazın AdMob test cihazı olarak kayıtlı olduğundan emin olun.',
                });
              });
            }}
          />
        ) : null}
        <DeleteAccountCard />
      </AppScrollView>
    </AppBackground>
  );
};

interface SettingsRowProps {
  icon: React.FC<SvgProps>;
  label: string;
  onPress: () => void;
}

const SettingsRow: React.FC<SettingsRowProps> = ({ icon: Icon, label, onPress }) => {
  const { colors } = useTheme();

  return (
    <AppCard onPress={onPress}>
      <HStack className="p-4 items-center justify-between">
        <HStack space="lg" className="items-center">
          <Icon width={20} height={20} color={colors.headline} />
          <AppText size={14} weight={600} color="headline" className="-tracking-2">
            {label}
          </AppText>
        </HStack>
        <RightChevronVector width={16} height={16} color={colors.headline_32} />
      </HStack>
    </AppCard>
  );
};

export default SettingsPage;
