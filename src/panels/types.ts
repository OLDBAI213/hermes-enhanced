/**
 * Plugin type definitions
 */
import { ReactNode } from 'react';
import { GatewayConnector } from '../connector/gateway.js';
import { ResolvedTheme } from '../theme/types.js';

// Slot names
export type SlotName = 
  | 'header.logo'
  | 'header.status'
  | 'sidebar.top'
  | 'sidebar.main'
  | 'sidebar.bottom'
  | 'main'
  | 'footer.left'
  | 'footer.center'
  | 'footer.right';

// Slot render props
export interface SlotProps {
  width: number;
  height: number;
  theme: ResolvedTheme;
  gateway: GatewayConnector;
  config: Record<string, any>;
  state: Record<string, any>;
}

// Slot contribution
export interface SlotContribution {
  name: string;
  slot: SlotName;
  renderer: (props: SlotProps) => ReactNode;
  priority?: number;
}

// Plugin lifecycle
export interface PluginContext {
  theme: ResolvedTheme;
  gateway: GatewayConnector;
  config: Record<string, any>;
  setState: (key: string, value: any) => void;
  getState: (key: string) => any;
}

// Plugin interface
export interface Plugin {
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  
  // Slot contributions
  slots: SlotContribution[];
  
  // Lifecycle hooks
  onInit?: (ctx: PluginContext) => void | Promise<void>;
  onMount?: (ctx: PluginContext) => void;
  onUnmount?: (ctx: PluginContext) => void;
  
  // Config schema (optional, for validation)
  configSchema?: Record<string, any>;
}

// Plugin registration info
export interface PluginRegistration {
  plugin: Plugin;
  context: PluginContext;
  initialized: boolean;
  mounted: boolean;
  errorCount: number;
}
