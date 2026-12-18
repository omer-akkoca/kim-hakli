import React, { PropsWithChildren, useCallback, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'nativewind';
import { ThemeMode } from '@/src/types';
import { storage } from '@/src/utils';
import { darkColors, lightColors, STORAGE_KEYS } from '@/src/constants';
import { ThemeContext } from '@/src/contexts';

const ThemeProvider: React.FC<PropsWithChildren> = ({ children }) => {
  const { colorScheme, setColorScheme } = useColorScheme();

  // Kayıtlı tema okunana kadar splash gösterilir.
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(colorScheme === 'dark' ? 'dark' : 'light');

  const colors = useMemo(() => (theme === 'dark' ? darkColors : lightColors), [theme]);

  // NativeWind `dark:` sınıfları uygulama temasıyla aynı kalsın.
  useEffect(() => {
    setColorScheme(theme);
  }, [theme, setColorScheme]);

  useEffect(() => {
    const initializeTheme = async () => {
      try {
        const savedTheme = await storage.get<ThemeMode>(STORAGE_KEYS.THEME);

        const initialTheme: ThemeMode =
          savedTheme === 'dark' || savedTheme === 'light'
            ? savedTheme
            : colorScheme === 'dark'
              ? 'dark'
              : 'light';

        setTheme(initialTheme);

        if (!savedTheme) {
          await storage.set(STORAGE_KEYS.THEME, initialTheme);
        }
      } finally {
        setLoading(false);
      }
    };

    initializeTheme();
    // Sadece ilk açılışta kayıtlı tema okunur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeTheme = useCallback(async (newTheme: ThemeMode) => {
    setTheme(newTheme);
    await storage.set(STORAGE_KEYS.THEME, newTheme);
  }, []);

  const toggleTheme = useCallback(
    () => changeTheme(theme === 'light' ? 'dark' : 'light'),
    [changeTheme, theme],
  );

  const value = useMemo(
    () => ({ theme, colors, loading, changeTheme, toggleTheme }),
    [theme, colors, loading, changeTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export { ThemeProvider };
