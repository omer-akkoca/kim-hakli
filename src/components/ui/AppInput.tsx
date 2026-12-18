import React from 'react';
import { TextInput, type TextInputProps } from 'react-native';
import { Controller, type Control, type FieldPathByValue, type FieldValues } from 'react-hook-form';
import { VStack } from '@/components/ui';
import { useTheme } from '@/src/hooks';
import { AppAlert } from './AppAlert';
import { AppCard } from './AppCard';
import { AppText } from './AppText';

interface AppInputProps<T extends FieldValues> {
  label?: string;
  control: Control<T>;
  name: FieldPathByValue<T, string>;
  placeholder?: string;
  defaultMessage?: string;
  secureTextEntry?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
}

const AppInput = <T extends FieldValues>({
  label,
  control,
  name,
  placeholder,
  defaultMessage,
  secureTextEntry = false,
  keyboardType,
}: AppInputProps<T>) => {
  const { colors } = useTheme();

  return (
    <VStack space="md" className="w-full">
      {label ? (
        <AppText size={16} lineHeight={22} weight={600} color="headline" className="-tracking-2">
          {label}
        </AppText>
      ) : null}

      <Controller
        control={control}
        name={name}
        render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
          <>
            <AppCard>
              <TextInput
                className="p-4 m-0"
                style={{
                  fontFamily: 'Inter-Medium',
                  color: colors.headline,
                }}
                placeholderTextColor={colors.headline_50}
                placeholder={placeholder}
                value={value ?? ''}
                onChangeText={onChange}
                onBlur={onBlur}
                secureTextEntry={secureTextEntry}
                keyboardType={keyboardType}
                autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
              />
            </AppCard>

            {error ? (
              <AppAlert message={error.message ?? 'Geçersiz değer.'} type="error" />
            ) : defaultMessage ? (
              <AppAlert message={defaultMessage} type="warning" />
            ) : null}
          </>
        )}
      />
    </VStack>
  );
};

export { AppInput };
