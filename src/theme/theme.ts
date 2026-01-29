// Dark Mode Trading Terminal Theme
export const theme = {
  colors: {
    // Backgrounds
    background: '#000000',
    backgroundSecondary: '#121212',
    backgroundCard: '#1a1a1a',

    // Accents
    neonGreen: '#00FF00',
    success: '#00FF00',
    error: '#FF4444',
    warning: '#FF8800',

    // Text
    textPrimary: '#FFFFFF',
    textSecondary: '#888888',
    textMuted: '#555555',

    // Borders
    border: '#333333',
    borderFocus: '#00FF00',
    borderError: '#FF4444',
  },

  fonts: {
    regular: 'System',
    mono: 'Courier New', // Monospace для чисел и карт
    // В React Native можно использовать: 'Courier', 'Courier New', 'monospace'
  },

  fontSizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 24,
    xxl: 32,
    huge: 48,
  },

  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },

  borderRadius: {
    sm: 4,
    md: 8,
    lg: 12,
  },
};

export default theme;
