/**
 * Plugin registry - manages plugin lifecycle and slot resolution
 */
import { Plugin, PluginRegistration, PluginContext, SlotName, SlotContribution } from './types.js';
import { GatewayConnector } from '../connector/gateway.js';
import { ResolvedTheme } from '../theme/types.js';

/**
 * Plugin registry
 */
export class PluginRegistry {
  private plugins = new Map<string, PluginRegistration>();
  private panels = new Map<string, any>();
  private theme: ResolvedTheme | null = null;
  private gateway: GatewayConnector | null = null;
  private maxErrors = 5;
  private batchMode = false;
  private pendingRegistrations: PluginRegistration[] = [];

  /**
   * Initialize registry with theme and gateway
   */
  init(theme: ResolvedTheme, gateway: GatewayConnector): void {
    this.theme = theme;
    this.gateway = gateway;
  }

  /**
   * Create plugin context
   */
  private createContext(plugin: Plugin, config: Record<string, any> = {}): PluginContext {
    if (!this.theme || !this.gateway) {
      throw new Error('Registry not initialized');
    }

    const state = new Map<string, any>();

    return {
      theme: this.theme,
      gateway: this.gateway,
      config,
      setState: (key: string, value: any) => state.set(key, value),
      getState: (key: string) => state.get(key),
    };
  }

  /**
   * Register a plugin
   */
  async register(plugin: Plugin, config: Record<string, any> = {}): Promise<void> {
    // Check if already registered
    if (this.plugins.has(plugin.id)) {
      console.warn(`Plugin ${plugin.id} already registered`);
      return;
    }

    // Create context
    const context = this.createContext(plugin, config);

    // Create registration
    const registration: PluginRegistration = {
      plugin,
      context,
      initialized: false,
      mounted: false,
      errorCount: 0,
    };

    // Call onInit
    try {
      if (plugin.onInit) {
        await plugin.onInit(context);
      }
      registration.initialized = true;
    } catch (err) {
      console.error(`Plugin ${plugin.id} init failed:`, err);
      registration.errorCount++;
      return; // Don't store failed plugin
    }

    // Store registration
    this.plugins.set(plugin.id, registration);

    // Register panels
    for (const slot of plugin.slots) {
      const key = `${plugin.id}:${slot.name}:${slot.slot}`;
      this.panels.set(key, slot);
    }

    // Notify if not in batch mode
    if (!this.batchMode) {
      this.pendingRegistrations.push(registration);
    }
  }

  /**
   * Unregister a plugin
   */
  unregister(pluginId: string): void {
    const registration = this.plugins.get(pluginId);
    if (!registration) return;

    // Call onUnmount
    try {
      if (registration.mounted && registration.plugin.onUnmount) {
        registration.plugin.onUnmount(registration.context);
      }
    } catch (err) {
      console.error(`Plugin ${pluginId} unmount failed:`, err);
    }

    // Remove panels
    for (const slot of registration.plugin.slots) {
      const key = `${pluginId}:${slot.name}:${slot.slot}`;
      this.panels.delete(key);
    }

    // Remove plugin
    this.plugins.delete(pluginId);
  }

  /**
   * Get slot renderers for a slot name
   */
  getSlotRenderers(slotName: SlotName): ((props: any) => any)[] {
    const renderers: { priority: number; renderer: (props: any) => any }[] = [];

    for (const [key, slot] of this.panels) {
      if (slot.slot === slotName) {
        renderers.push({
          priority: slot.priority || 0,
          renderer: slot.renderer,
        });
      }
    }

    // Sort by priority
    renderers.sort((a, b) => b.priority - a.priority);

    return renderers.map(r => r.renderer);
  }

  /**
   * Get all registered plugins
   */
  getPlugins(): PluginRegistration[] {
    return Array.from(this.plugins.values());
  }

  /**
   * Get plugin by ID
   */
  getPlugin(id: string): PluginRegistration | undefined {
    return this.plugins.get(id);
  }

  /**
   * Get registered panels
   */
  getPanels(): SlotContribution[] {
    return Array.from(this.panels.values());
  }

  /**
   * Start batch mode (defer listener notifications)
   */
  batch(fn: () => void): void {
    this.batchMode = true;
    fn();
    this.batchMode = false;

    // Process pending registrations
    for (const reg of this.pendingRegistrations) {
      // Notify listeners if needed
    }
    this.pendingRegistrations = [];
  }

  /**
   * Update theme for all plugins
   */
  updateTheme(theme: ResolvedTheme): void {
    this.theme = theme;
    // Re-create contexts with new theme for all plugins
    for (const [id, registration] of this.plugins) {
      const newContext = this.createContext(registration.plugin, registration.context.config);
      registration.context = newContext;
    }
  }
}

/**
 * Create plugin registry
 */
export function createPluginRegistry(): PluginRegistry {
  return new PluginRegistry();
}
