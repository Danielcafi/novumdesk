import React from 'react';
import { useTheme } from '@/contexts/ThemeContext';
import { themes, type ThemeName } from '@/lib/theme';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Moon, Sun, Palette } from 'lucide-react';

const themeColors = {
  blue: '#3B82F6',
  green: '#10B981', 
  purple: '#8B5CF6',
};

export function ThemeSwitcher() {
  const { themeName, isDark, setTheme, toggleDarkMode } = useTheme();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="h-5 w-5" />
          Theme Settings
        </CardTitle>
        <CardDescription>
          Customize the appearance of your dashboard
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Color Theme Selection */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium">Color Theme</h4>
          <div className="grid grid-cols-3 gap-3">
            {Object.entries(themes).map(([key, theme]) => (
              <Button
                key={key}
                variant={themeName === key ? "default" : "outline"}
                className="h-auto p-4 flex flex-col items-center gap-2"
                onClick={() => setTheme(key as ThemeName)}
              >
                <div 
                  className="w-8 h-8 rounded-full border-2 border-white shadow-sm"
                  style={{ backgroundColor: themeColors[key as keyof typeof themeColors] }}
                />
                <span className="text-xs font-medium">{theme.name}</span>
                {themeName === key && (
                  <Badge variant="secondary" className="text-xs">
                    Active
                  </Badge>
                )}
              </Button>
            ))}
          </div>
        </div>

        {/* Dark Mode Toggle */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium">Dark Mode</h4>
          <Button
            variant="outline"
            className="w-full justify-start gap-3"
            onClick={toggleDarkMode}
          >
            {isDark ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
            <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
            <Badge variant={isDark ? "default" : "secondary"} className="ml-auto">
              {isDark ? 'On' : 'Off'}
            </Badge>
          </Button>
        </div>

        {/* Current Theme Info */}
        <div className="pt-4 border-t">
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Current theme: <span className="font-medium">{themes[themeName].name}</span></p>
            <p>Mode: <span className="font-medium">{isDark ? 'Dark' : 'Light'}</span></p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
