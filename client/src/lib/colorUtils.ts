/**
 * Convert hex color to HSL format
 * @param hex - Hex color string (e.g., "#3B82F6")
 * @returns HSL color string (e.g., "221 83% 53%")
 */
export function hexToHsl(hex: string): string {
  // Remove # if present
  hex = hex.replace('#', '');
  
  // Parse RGB values
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h: number, s: number, l: number;

  l = (max + min) / 2;

  if (max === min) {
    h = s = 0; // achromatic
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
      default:
        h = 0;
    }
  }

  h = Math.round(h * 360);
  s = Math.round(s * 100);
  l = Math.round(l * 100);

  return `${h} ${s}% ${l}%`;
}

/**
 * Adjust color brightness
 * @param hex - Hex color string (e.g., "#3B82F6")
 * @param percent - Brightness adjustment percentage (positive = lighter, negative = darker)
 * @returns Adjusted hex color string
 */
export function adjustColorBrightness(hex: string, percent: number): string {
  // Remove # if present
  hex = hex.replace('#', '');
  
  // Parse RGB values
  let r = parseInt(hex.substring(0, 2), 16);
  let g = parseInt(hex.substring(2, 4), 16);
  let b = parseInt(hex.substring(4, 6), 16);
  
  // Adjust brightness
  r = Math.max(0, Math.min(255, Math.round(r + (r * percent / 100))));
  g = Math.max(0, Math.min(255, Math.round(g + (g * percent / 100))));
  b = Math.max(0, Math.min(255, Math.round(b + (b * percent / 100))));
  
  // Convert back to hex
  const toHex = (n: number) => {
    const hex = n.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Apply organization branding colors to CSS variables
 * @param primaryColor - Hex color string (e.g., "#3B82F6")
 */
export function applyBrandingColors(primaryColor: string) {
  if (!primaryColor) return;
  
  const hsl = hexToHsl(primaryColor);
  
  // Set primary color in HSL format for Tailwind (format: "221 83% 53%" for hsl(var(--primary)))
  document.documentElement.style.setProperty('--primary', hsl);
  
  // Also set ring color to match primary
  document.documentElement.style.setProperty('--ring', hsl);
  
  // Set primary-foreground (white text on primary background)
  document.documentElement.style.setProperty('--primary-foreground', '0 0% 100%');
}

