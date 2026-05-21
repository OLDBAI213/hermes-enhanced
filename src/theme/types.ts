/**
 * Theme type definitions
 */

// Raw color definitions (layer 1)
export interface ThemeDefs {
  // Primary colors
  green: string;
  greenDark: string;
  greenLight: string;
  
  // Accent colors
  amber: string;
  amberDark: string;
  cyan: string;
  red: string;
  
  // Neutral colors
  bg: string;
  bgAlt: string;
  bgLight: string;
  fg: string;
  fgDim: string;
  fgBright: string;
  
  // Border
  border: string;
  borderBright: string;
}

// Semantic tokens (layer 2)
export interface SemanticColor {
  value: string;
  dark?: string;
  light?: string;
}

export interface ThemeTokens {
  // UI elements
  primary: SemanticColor;
  secondary: SemanticColor;
  accent: SemanticColor;
  success: SemanticColor;
  warning: SemanticColor;
  error: SemanticColor;
  info: SemanticColor;
  
  // Text
  text: SemanticColor;
  textDim: SemanticColor;
  textBright: SemanticColor;
  
  // Background
  bg: SemanticColor;
  bgAlt: SemanticColor;
  bgPanel: SemanticColor;
  
  // Border
  border: SemanticColor;
  borderBright: SemanticColor;
}

// Resolved theme (after inheritance and mode)
export interface ResolvedTheme {
  name: string;
  mode: 'dark' | 'light';
  defs: ThemeDefs;
  tokens: Record<string, string>;
}

// Theme file format
export interface ThemeFile {
  name: string;
  extends?: string;
  mode?: 'dark' | 'light';
  defs: Partial<ThemeDefs>;
  tokens: Partial<Record<string, string | SemanticColor>>;
}
