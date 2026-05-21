/**
 * Theme manager - loads, resolves, and provides themes
 */
import yaml from 'js-yaml';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { ThemeFile, ResolvedTheme, ThemeDefs, SemanticColor } from './types.js';

// Default theme defs
const DEFAULT_DEFS: ThemeDefs = {
  green: '#00ff73',
  greenDark: '#00cc5c',
  greenLight: '#33ff99',
  amber: '#FFB000',
  amberDark: '#CC8C00',
  cyan: '#00ffff',
  red: '#ff4444',
  bg: '#0a0a0a',
  bgAlt: '#111111',
  bgLight: '#1a1a1a',
  fg: '#e0e0e0',
  fgDim: '#888888',
  fgBright: '#ffffff',
  border: '#333333',
  borderBright: '#555555',
};

// Default semantic tokens
const DEFAULT_TOKENS: Record<string, SemanticColor> = {
  primary: { value: '{defs.green}', dark: '{defs.green}', light: '{defs.greenDark}' },
  secondary: { value: '{defs.amber}', dark: '{defs.amber}', light: '{defs.amberDark}' },
  accent: { value: '{defs.cyan}' },
  success: { value: '{defs.green}' },
  warning: { value: '{defs.amber}' },
  error: { value: '{defs.red}' },
  info: { value: '{defs.cyan}' },
  text: { value: '{defs.fg}', dark: '{defs.fg}', light: '#222222' },
  textDim: { value: '{defs.fgDim}', dark: '{defs.fgDim}', light: '#666666' },
  textBright: { value: '{defs.fgBright}', dark: '{defs.fgBright}', light: '#000000' },
  bg: { value: '{defs.bg}', dark: '{defs.bg}', light: '#f5f5f5' },
  bgAlt: { value: '{defs.bgAlt}', dark: '{defs.bgAlt}', light: '#eeeeee' },
  bgPanel: { value: '{defs.bgLight}', dark: '{defs.bgLight}', light: '#ffffff' },
  border: { value: '{defs.border}', dark: '{defs.border}', light: '#cccccc' },
  borderBright: { value: '{defs.borderBright}', dark: '{defs.borderBright}', light: '#999999' },
};

// Safe themes directory
const THEMES_DIR = join(import.meta.dirname || process.cwd(), '..', 'skins');

/**
 * Check if theme name is safe (no path traversal)
 */
function isValidThemeName(name: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(name);
}

/**
 * Safe YAML loading - prevents deserialization attacks
 */
function safeYamlLoad(content: string): any {
  return yaml.load(content, {
    schema: yaml.CORE_SCHEMA,
  });
}

/**
 * Theme manager
 */
export class ThemeManager {
  private themes = new Map<string, ThemeFile>();
  private resolved = new Map<string, ResolvedTheme>();
  private currentMode: 'dark' | 'light' = 'dark';
  private resolving = new Set<string>(); // Cycle detection

  constructor() {
    this.loadBuiltinThemes();
  }

  /**
   * Load built-in themes from skins directory
   */
  private loadBuiltinThemes(): void {
    if (!existsSync(THEMES_DIR)) return;

    for (const file of readdirSync(THEMES_DIR)) {
      if (!file.endsWith('.yaml') && !file.endsWith('.yml')) continue;
      
      const filePath = join(THEMES_DIR, file);
      try {
        const content = readFileSync(filePath, 'utf8');
        const theme = safeYamlLoad(content) as ThemeFile;
        if (theme?.name) {
          this.themes.set(theme.name, theme);
        }
      } catch (err) {
        console.error(`Failed to load theme ${file}:`, err);
      }
    }
  }

  /**
   * Load theme from file
   */
  loadTheme(filePath: string): ThemeFile | null {
    try {
      const content = readFileSync(filePath, 'utf8');
      const theme = safeYamlLoad(content) as ThemeFile;
      if (theme?.name) {
        this.themes.set(theme.name, theme);
        this.resolved.delete(theme.name); // Clear cache
        return theme;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Get resolved theme
   */
  getTheme(name: string): ResolvedTheme | null {
    // Check cache
    const cacheKey = `${name}:${this.currentMode}`;
    if (this.resolved.has(cacheKey)) {
      return this.resolved.get(cacheKey)!;
    }

    // Get theme file
    const themeFile = this.themes.get(name);
    if (!themeFile) return null;

    // Resolve with inheritance
    const resolved = this.resolveTheme(themeFile);
    this.resolved.set(cacheKey, resolved);
    return resolved;
  }

  /**
   * Resolve theme with inheritance
   */
  private resolveTheme(theme: ThemeFile): ResolvedTheme {
    // Cycle detection
    if (this.resolving.has(theme.name)) {
      console.warn(`Circular theme inheritance detected: ${theme.name}`);
      return this.createDefaultTheme(theme.name);
    }
    this.resolving.add(theme.name);

    let defs = { ...DEFAULT_DEFS };
    let tokens = { ...DEFAULT_TOKENS };

    // Resolve parent
    if (theme.extends) {
      const parent = this.themes.get(theme.extends);
      if (parent) {
        const resolvedParent = this.resolveTheme(parent);
        defs = { ...resolvedParent.defs };
        // Merge parent tokens
        for (const [key, value] of Object.entries(resolvedParent.tokens)) {
          tokens[key] = { value };
        }
      }
    }

    // Apply theme defs
    if (theme.defs) {
      defs = { ...defs, ...theme.defs };
    }

    // Apply theme tokens
    if (theme.tokens) {
      for (const [key, value] of Object.entries(theme.tokens)) {
        if (typeof value === 'string') {
          tokens[key] = { value };
        } else if (value && typeof value === 'object' && 'value' in value) {
          tokens[key] = value as SemanticColor;
        }
      }
    }

    // Resolve token references
    const resolvedTokens: Record<string, string> = {};
    for (const [key, token] of Object.entries(tokens)) {
      resolvedTokens[key] = this.resolveTokenValue(token, defs);
    }

    this.resolving.delete(theme.name);

    return {
      name: theme.name,
      mode: theme.mode || this.currentMode,
      defs,
      tokens: resolvedTokens,
    };
  }

  /**
   * Resolve token value with references
   */
  private resolveTokenValue(token: SemanticColor, defs: ThemeDefs): string {
    const mode = this.currentMode;
    let value = token.value;
    
    // Use mode-specific value if available
    if (mode === 'dark' && token.dark) value = token.dark;
    if (mode === 'light' && token.light) value = token.light;

    // Resolve references like {defs.green}
    return value.replace(/\{defs\.(\w+)\}/g, (_, key) => {
      return (defs as any)[key] || `{defs.${key}}`;
    });
  }

  /**
   * Create default theme
   */
  private createDefaultTheme(name: string): ResolvedTheme {
    return {
      name,
      mode: this.currentMode,
      defs: { ...DEFAULT_DEFS },
      tokens: Object.fromEntries(
        Object.entries(DEFAULT_TOKENS).map(([k, v]) => [k, v.value])
      ),
    };
  }

  /**
   * Toggle dark/light mode
   */
  toggleMode(): 'dark' | 'light' {
    this.currentMode = this.currentMode === 'dark' ? 'light' : 'dark';
    this.resolved.clear(); // Clear cache
    return this.currentMode;
  }

  /**
   * Get current mode
   */
  getMode(): 'dark' | 'light' {
    return this.currentMode;
  }

  /**
   * List available themes
   */
  listThemes(): string[] {
    return Array.from(this.themes.keys());
  }
}

// Singleton
export const themeManager = new ThemeManager();
