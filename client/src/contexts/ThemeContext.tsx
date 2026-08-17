import React, { createContext, useContext, useEffect, useState } from 'react';
import { themes, type ThemeName, type Theme } from '@/lib/theme';

interface ThemeContextType {
  theme: Theme;
  themeName: ThemeName;
  isDark: boolean;
  setTheme: (themeName: ThemeName) => void;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [themeName, setThemeName] = useState<ThemeName>('blue');
  const [isDark, setIsDark] = useState(false);

  // Load theme from localStorage on mount
  useEffect(() => {
    const savedTheme = localStorage.getItem('novumdesk-theme') as ThemeName;
    const savedDarkMode = localStorage.getItem('novumdesk-dark-mode') === 'true';
    
    if (savedTheme && themes[savedTheme]) {
      setThemeName(savedTheme);
    }
    setIsDark(savedDarkMode);
  }, []);

  const theme = themes[themeName];

  // Apply theme to document root
  useEffect(() => {
    const root = document.documentElement;
    
    // Remove existing theme classes
    Object.keys(themes).forEach(themeKey => {
      root.classList.remove(`theme-${themeKey}`);
    });
    
    // Add current theme class
    root.classList.add(`theme-${themeName}`);
    
    // Apply dark mode class
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [themeName, isDark]);

  const setTheme = (newThemeName: ThemeName) => {
    setThemeName(newThemeName);
    localStorage.setItem('novumdesk-theme', newThemeName);
  };

  const toggleDarkMode = () => {
    const newDarkMode = !isDark;
    setIsDark(newDarkMode);
    localStorage.setItem('novumdesk-dark-mode', newDarkMode.toString());
  };

  return (
    <ThemeContext.Provider value={{
      theme,
      themeName,
      isDark,
      setTheme,
      toggleDarkMode,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
