// Theme configuration system for easy color scheme management
export type ThemeColor = {
  light: string;
  dark: string;
};

export type Theme = {
  name: string;
  colors: {
    primary: ThemeColor;
    secondary: ThemeColor;
    accent: ThemeColor;
    background: ThemeColor;
    foreground: ThemeColor;
    card: ThemeColor;
    muted: ThemeColor;
    border: ThemeColor;
    destructive: ThemeColor;
    success: ThemeColor;
    warning: ThemeColor;
  };
};

// Blue theme configuration
export const blueTheme: Theme = {
  name: "Blue",
  colors: {
    primary: {
      light: "hsl(221, 83%, 53%)", // Blue-600
      dark: "hsl(221, 83%, 53%)",  // Blue-600
    },
    secondary: {
      light: "hsl(210, 40%, 8%)",  // Blue-950
      dark: "hsl(210, 40%, 8%)",   // Blue-950
    },
    accent: {
      light: "hsl(214, 95%, 93%)", // Blue-50
      dark: "hsl(214, 95%, 93%)",  // Blue-50
    },
    background: {
      light: "hsl(0, 0%, 100%)",   // White
      dark: "hsl(210, 40%, 8%)",   // Blue-950
    },
    foreground: {
      light: "hsl(210, 40%, 8%)",  // Blue-950
      dark: "hsl(210, 40%, 98%)",  // Blue-50
    },
    card: {
      light: "hsl(210, 40%, 98%)", // Blue-50
      dark: "hsl(210, 40%, 10%)",  // Blue-900
    },
    muted: {
      light: "hsl(210, 40%, 96%)", // Blue-100
      dark: "hsl(210, 40%, 15%)",  // Blue-800
    },
    border: {
      light: "hsl(210, 40%, 90%)", // Blue-200
      dark: "hsl(210, 40%, 20%)",  // Blue-700
    },
    destructive: {
      light: "hsl(0, 84%, 60%)",   // Red-500
      dark: "hsl(0, 84%, 60%)",    // Red-500
    },
    success: {
      light: "hsl(142, 76%, 36%)", // Green-600
      dark: "hsl(142, 76%, 36%)", // Green-600
    },
    warning: {
      light: "hsl(38, 92%, 50%)",  // Amber-500
      dark: "hsl(38, 92%, 50%)",   // Amber-500
    },
  },
};

// Green theme (current)
export const greenTheme: Theme = {
  name: "Green",
  colors: {
    primary: {
      light: "hsl(96, 85.19%, 73.53%)", // Current green
      dark: "hsl(96, 85.19%, 73.53%)",
    },
    secondary: {
      light: "hsl(0, 0%, 0%)",
      dark: "hsl(0, 0%, 0%)",
    },
    accent: {
      light: "hsl(254.21, 100%, 92.55%)",
      dark: "hsl(254.21, 100%, 92.55%)",
    },
    background: {
      light: "hsl(0, 0%, 100%)",
      dark: "hsl(0, 0%, 0%)",
    },
    foreground: {
      light: "hsl(0, 0%, 0%)",
      dark: "hsl(200, 6.6667%, 91.1765%)",
    },
    card: {
      light: "hsl(0, 0%, 96.47%)",
      dark: "hsl(228, 9.8039%, 10%)",
    },
    muted: {
      light: "hsl(0, 0%, 96.08%)",
      dark: "hsl(0, 0%, 9.4118%)",
    },
    border: {
      light: "hsl(0, 0%, 96.47%)",
      dark: "hsl(210, 5.2632%, 14.9020%)",
    },
    destructive: {
      light: "hsl(2.04, 74.62%, 61.37%)",
      dark: "hsl(356.3033, 90.5579%, 54.3137%)",
    },
    success: {
      light: "hsl(142, 76%, 36%)",
      dark: "hsl(142, 76%, 36%)",
    },
    warning: {
      light: "hsl(38, 92%, 50%)",
      dark: "hsl(38, 92%, 50%)",
    },
  },
};

// Purple theme
export const purpleTheme: Theme = {
  name: "Purple",
  colors: {
    primary: {
      light: "hsl(262, 83%, 58%)", // Purple-600
      dark: "hsl(262, 83%, 58%)",
    },
    secondary: {
      light: "hsl(270, 40%, 8%)",  // Purple-950
      dark: "hsl(270, 40%, 8%)",
    },
    accent: {
      light: "hsl(270, 95%, 93%)", // Purple-50
      dark: "hsl(270, 95%, 93%)",
    },
    background: {
      light: "hsl(0, 0%, 100%)",
      dark: "hsl(270, 40%, 8%)",
    },
    foreground: {
      light: "hsl(270, 40%, 8%)",
      dark: "hsl(270, 40%, 98%)",
    },
    card: {
      light: "hsl(270, 40%, 98%)",
      dark: "hsl(270, 40%, 10%)",
    },
    muted: {
      light: "hsl(270, 40%, 96%)",
      dark: "hsl(270, 40%, 15%)",
    },
    border: {
      light: "hsl(270, 40%, 90%)",
      dark: "hsl(270, 40%, 20%)",
    },
    destructive: {
      light: "hsl(0, 84%, 60%)",
      dark: "hsl(0, 84%, 60%)",
    },
    success: {
      light: "hsl(142, 76%, 36%)",
      dark: "hsl(142, 76%, 36%)",
    },
    warning: {
      light: "hsl(38, 92%, 50%)",
      dark: "hsl(38, 92%, 50%)",
    },
  },
};

export const themes = {
  blue: blueTheme,
  green: greenTheme,
  purple: purpleTheme,
};

export type ThemeName = keyof typeof themes;

// Helper function to generate CSS variables from theme
export function generateThemeCSS(theme: Theme, isDark: boolean = false): string {
  const colorSet = isDark ? 'dark' : 'light';
  
  return `
    --primary: ${theme.colors.primary[colorSet]};
    --primary-foreground: ${theme.colors.foreground[colorSet]};
    --secondary: ${theme.colors.secondary[colorSet]};
    --secondary-foreground: ${theme.colors.foreground[colorSet]};
    --accent: ${theme.colors.accent[colorSet]};
    --accent-foreground: ${theme.colors.foreground[colorSet]};
    --background: ${theme.colors.background[colorSet]};
    --foreground: ${theme.colors.foreground[colorSet]};
    --card: ${theme.colors.card[colorSet]};
    --card-foreground: ${theme.colors.foreground[colorSet]};
    --muted: ${theme.colors.muted[colorSet]};
    --muted-foreground: ${theme.colors.foreground[colorSet]};
    --border: ${theme.colors.border[colorSet]};
    --destructive: ${theme.colors.destructive[colorSet]};
    --destructive-foreground: ${theme.colors.foreground[colorSet]};
    --success: ${theme.colors.success[colorSet]};
    --warning: ${theme.colors.warning[colorSet]};
  `;
}
