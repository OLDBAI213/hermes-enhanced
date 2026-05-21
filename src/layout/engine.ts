/**
 * Layout engine - computes regions based on config and terminal size
 */

export interface LayoutConfig {
  header: {
    visible: boolean;
    height: number;
  };
  sidebar: {
    visible: boolean;
    width: number;
    defaultCollapsed: boolean;
  };
  footer: {
    visible: boolean;
    height: number;
  };
}

export interface LayoutRegion {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
}

export interface ComputedLayout {
  width: number;
  height: number;
  regions: Map<string, LayoutRegion>;
}

const DEFAULT_LAYOUT: LayoutConfig = {
  header: { visible: true, height: 8 },
  sidebar: { visible: true, width: 25, defaultCollapsed: false },
  footer: { visible: true, height: 3 },
};

/**
 * Deep merge two objects
 */
function deepMerge<T extends Record<string, any>>(target: T, source: Partial<T>): T {
  const result: Record<string, any> = { ...target };
  for (const key of Object.keys(source)) {
    const srcVal = (source as Record<string, any>)[key];
    const tgtVal = result[key];
    if (
      srcVal !== undefined &&
      typeof srcVal === 'object' &&
      srcVal !== null &&
      !Array.isArray(srcVal) &&
      typeof tgtVal === 'object' &&
      tgtVal !== null &&
      !Array.isArray(tgtVal)
    ) {
      result[key] = deepMerge(tgtVal, srcVal);
    } else if (srcVal !== undefined) {
      result[key] = srcVal;
    }
  }
  return result as T;
}

/**
 * Layout engine
 */
export class LayoutEngine {
  private config: LayoutConfig;
  private collapsed: boolean = false;

  constructor(config?: Partial<LayoutConfig>) {
    this.config = config ? deepMerge(DEFAULT_LAYOUT, config) : { ...DEFAULT_LAYOUT };
    this.collapsed = this.config.sidebar.defaultCollapsed;
  }

  /**
   * Compute layout for given terminal dimensions
   */
  compute(width: number, height: number): ComputedLayout {
    const regions = new Map<string, LayoutRegion>();

    // Header region
    if (this.config.header.visible) {
      regions.set('header', {
        name: 'header',
        x: 0,
        y: 0,
        width,
        height: this.config.header.height,
        visible: true,
      });
    }

    // Footer region
    if (this.config.footer.visible) {
      regions.set('footer', {
        name: 'footer',
        x: 0,
        y: height - this.config.footer.height,
        width,
        height: this.config.footer.height,
        visible: true,
      });
    }

    // Main content area
    const headerHeight = this.config.header.visible ? this.config.header.height : 0;
    const footerHeight = this.config.footer.visible ? this.config.footer.height : 0;
    const contentHeight = height - headerHeight - footerHeight;

    // Sidebar region
    if (this.config.sidebar.visible && !this.collapsed) {
      regions.set('sidebar', {
        name: 'sidebar',
        x: 0,
        y: headerHeight,
        width: this.config.sidebar.width,
        height: contentHeight,
        visible: true,
      });
    }

    // Main region
    const sidebarWidth = (this.config.sidebar.visible && !this.collapsed) 
      ? this.config.sidebar.width 
      : 0;
    regions.set('main', {
      name: 'main',
      x: sidebarWidth,
      y: headerHeight,
      width: width - sidebarWidth,
      height: contentHeight,
      visible: true,
    });

    return { width, height, regions };
  }

  /**
   * Toggle sidebar
   */
  toggleSidebar(): void {
    this.collapsed = !this.collapsed;
  }

  /**
   * Check if sidebar is collapsed
   */
  isSidebarCollapsed(): boolean {
    return this.collapsed;
  }

  /**
   * Update config
   */
  updateConfig(config: Partial<LayoutConfig>): void {
    this.config = deepMerge(this.config, config);
  }
}

/**
 * Create layout engine
 */
export function createLayoutEngine(config?: Partial<LayoutConfig>): LayoutEngine {
  return new LayoutEngine(config);
}
