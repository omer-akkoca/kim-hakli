import React, { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DeleteVector, FilterVector, TickVector } from '@/assets';
import {
  Box,
  Drawer,
  DrawerBackdrop,
  DrawerBody,
  DrawerContent,
  DrawerFooter,
  HStack,
  Pressable,
  VStack,
} from '@/components/ui';
import { CreditFilter, GetStoriesParams } from '@/src/types';
import { CREDIT_FILTERS } from '@/src/constants';
import { useAuth, useTheme } from '@/src/hooks';
import { useGetCategories } from '@/src/actions';
import { DiscoverFilterBadge } from './DiscoverFilterBadge';
import { AppBackground, AppPrimaryButton, AppSecondaryButton, AppScrollView, AppText } from '../ui';

interface DiscoverFilterDrawerProps {
  showDrawer: boolean;
  setShowDrawer: (show: boolean) => void;
  filters: GetStoriesParams;
  setFilters: (filters: GetStoriesParams) => void;
}

const DiscoverFilterDrawer: React.FC<DiscoverFilterDrawerProps> = ({
  showDrawer,
  setShowDrawer,
  filters,
  setFilters,
}) => {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { user } = useAuth();

  const { data: categories } = useGetCategories();

  const [categoryCode, setCategoryCode] = useState<string | undefined>(
    filters.categoryCode ?? undefined,
  );
  const [credit, setCredit] = useState<CreditFilter>(filters.creditFilter ?? 'all');
  const [hideVoted, setHideVoted] = useState<boolean>(filters.hideVoted ?? true);

  // Çekmece her açıldığında uygulanmış filtrelerle başlar (uygulanmadan kapatılan seçimler atılır).
  useEffect(() => {
    if (showDrawer) {
      setCategoryCode(filters.categoryCode ?? undefined);
      setCredit(filters.creditFilter ?? 'all');
      setHideVoted(filters.hideVoted ?? true);
    }
  }, [showDrawer, filters.categoryCode, filters.creditFilter, filters.hideVoted]);

  const handleApply = () => {
    setFilters({ ...filters, categoryCode, creditFilter: credit, hideVoted });
    setShowDrawer(false);
  };

  // Varsayılanlara döner (oy verilen hikayeler varsayılan olarak gizli).
  const handleClearFilter = () => {
    setCategoryCode(undefined);
    setCredit('all');
    setHideVoted(true);
    setFilters({ ...filters, categoryCode: undefined, creditFilter: 'all', hideVoted: true });
    setShowDrawer(false);
  };

  return (
    <Drawer
      isOpen={showDrawer}
      size="lg"
      anchor="right"
      onClose={() => {
        setShowDrawer(false);
      }}
    >
      <DrawerBackdrop style={{ backgroundColor: colors.modalBackdrop }} />
      <DrawerContent style={{ borderColor: colors.headline_32 }} className="border-l p-0">
        <AppBackground>
          <DrawerBody className="flex-1">
            <AppScrollView gap={24} paddingHorizontal={16} safeTop>
              {/* Oy verilen hikayeler (yalnızca giriş yapmış kullanıcı) */}
              {user ? (
                <FilterCheckbox
                  label="Oy verdiğim hikayeleri gösterme"
                  checked={hideVoted}
                  onToggle={() => setHideVoted((previous) => !previous)}
                />
              ) : null}
              {/* Kategori Filtreleri */}
              <VStack space="lg">
                <AppText size={18} weight={600} color="headline" className="-tracking-2 px-2">
                  Kategoriler
                </AppText>
                <HStack space="sm" className="flex-wrap">
                  {categories?.map((e) => {
                    const active = categoryCode === e.code;
                    return (
                      <DiscoverFilterBadge
                        key={e.id}
                        label={e.name}
                        active={active}
                        onPress={() => setCategoryCode(active ? undefined : e.code)}
                      />
                    );
                  })}
                </HStack>
              </VStack>
              {/* Kredi Filtreleri */}
              <VStack space="lg">
                <AppText size={18} weight={600} color="headline" className="-tracking-2 px-2">
                  Kredi
                </AppText>
                <HStack space="sm" className="flex-wrap">
                  {CREDIT_FILTERS.map((e) => {
                    const active = credit === e.value;
                    return (
                      <DiscoverFilterBadge
                        key={e.value}
                        label={e.label}
                        active={active}
                        onPress={() => setCredit(active ? 'all' : e.value)}
                      />
                    );
                  })}
                </HStack>
              </VStack>
            </AppScrollView>
          </DrawerBody>
          <DrawerFooter style={{ paddingBottom: bottom }}>
            <VStack space="xl" className="w-full p-4">
              <AppPrimaryButton label="Uygula" onPress={handleApply} icon={FilterVector} />
              <AppSecondaryButton label="Temizle" onPress={handleClearFilter} icon={DeleteVector} />
            </VStack>
          </DrawerFooter>
        </AppBackground>
      </DrawerContent>
    </Drawer>
  );
};

interface FilterCheckboxProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

const FilterCheckbox: React.FC<FilterCheckboxProps> = ({ label, checked, onToggle }) => {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      hitSlop={8}
    >
      <HStack space="md" className="items-center px-2">
        <Box
          className="w-6 h-6 rounded-md border items-center justify-center"
          style={{
            backgroundColor: checked ? colors.primary : colors.transparent,
            borderColor: checked ? colors.primary : colors.headline_50,
            borderWidth: 1.75,
          }}
        >
          {checked ? <TickVector width={16} height={16} color={colors.white} /> : null}
        </Box>
        <AppText size={15} weight={500} color="headline" className="flex-1 -tracking-2">
          {label}
        </AppText>
      </HStack>
    </Pressable>
  );
};

export { DiscoverFilterDrawer };
