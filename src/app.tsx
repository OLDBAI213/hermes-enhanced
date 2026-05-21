/**
 * Main application component
 */
import React, { useState, useEffect, useMemo } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { themeManager } from './theme/manager.js';
import { createPluginRegistry, PluginRegistry } from './panels/registry.js';
import { createLayoutEngine, LayoutEngine, LayoutConfig, ComputedLayout } from './layout/engine.js';
import { createGateway, GatewayConnector, GatewayOptions } from './connector/gateway.js';
import { Plugin, SlotName, SlotProps } from './panels/types.js';
import { ResolvedTheme } from './theme/types.js';

export interface AppConfig {
  theme?: string;
  layout?: Partial<LayoutConfig>;
  plugins?: Plugin[];
  gateway: GatewayOptions;
  effects?: {
    scanlines?: boolean;
    scanlineOpacity?: number;
  };
  isRawModeSupported?: boolean;
}

/**
 * Slot renderer component
 */
function SlotRenderer({
  slotName,
  registry,
  layout,
  theme,
  gateway,
}: {
  slotName: SlotName;
  registry: PluginRegistry;
  layout: ComputedLayout;
  theme: ResolvedTheme;
  gateway: GatewayConnector;
}) {
  const region = layout.regions.get(slotName.split('.')[0]);
  if (!region || !region.visible) {
    return null;
  }

  const renderers = registry.getSlotRenderers(slotName);
  if (renderers.length === 0) {
    return null;
  }

  const props: SlotProps = {
    width: region.width,
    height: region.height,
    theme,
    gateway,
    config: {},
    state: {},
  };

  return (
    <Box flexDirection="column">
      {renderers.map((renderer, index) => (
        <React.Fragment key={index}>
          {renderer(props)}
        </React.Fragment>
      ))}
    </Box>
  );
}

/**
 * Scanline effect component
 */
function Scanlines({ opacity = 0.08, width = 80 }: { opacity?: number; width?: number }) {
  const lines = useMemo(() => {
    const count = Math.ceil(process.stdout.rows || 24);
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      text: '░'.repeat(width),
    }));
  }, [width]);

  return (
    <Box flexDirection="column">
      {lines.map(({ id, text }) => (
        <Box key={id} width="100%">
          <Text dimColor>{text}</Text>
        </Box>
      ))}
    </Box>
  );
}

/**
 * Clamp number to range
 */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Main application component
 */
export function App({ config }: { config: AppConfig }) {
  const { exit } = useApp();
  const [theme, setTheme] = useState<ResolvedTheme | null>(null);
  const [registry] = useState(() => createPluginRegistry());
  const [layout] = useState(() => createLayoutEngine(config.layout));
  const [gateway] = useState(() => createGateway(config.gateway));
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(layout.isSidebarCollapsed());

  // Initialize theme
  useEffect(() => {
    const themeName = config.theme || 'vault-tec';
    const loadedTheme = themeManager.getTheme(themeName);
    if (loadedTheme) {
      setTheme(loadedTheme);
      registry.init(loadedTheme, gateway);
    } else {
      setError(`Theme not found: ${themeName}`);
    }
  }, [config.theme, registry, gateway]);

  // Connect to gateway
  useEffect(() => {
    const connectGateway = async () => {
      try {
        await gateway.connect();
        setConnected(true);

        // Register plugins
        if (config.plugins) {
          for (const plugin of config.plugins) {
            await registry.register(plugin);
          }
        }
      } catch (err) {
        setError(`Failed to connect: ${(err as Error).message}`);
      }
    };

    connectGateway();

    return () => {
      gateway.disconnect();
    };
  }, [gateway, registry, config.plugins]);

  // Handle keyboard input (only if raw mode is supported)
  if (config.isRawModeSupported !== false) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useInput((input, key) => {
      if (key.ctrl && input === 'b') {
        layout.toggleSidebar();
        setSidebarCollapsed(layout.isSidebarCollapsed());
      }
      if (key.ctrl && input === 't') {
        themeManager.toggleMode();
        const newTheme = themeManager.getTheme(config.theme || 'vault-tec');
        if (newTheme) setTheme(newTheme);
      }
      if (key.ctrl && input === 'q') {
        exit();
      }
    });
  }

  if (error) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color="red">[ERROR] {error}</Text>
        <Text dimColor>Press Ctrl+Q to quit</Text>
      </Box>
    );
  }

  if (!theme || !connected) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text color={theme?.tokens.primary || '#00ff73'}>
          Connecting to Hermes gateway...
        </Text>
      </Box>
    );
  }

  const terminalWidth = clamp(process.stdout.columns || 80, 40, 200);
  const terminalHeight = clamp(process.stdout.rows || 24, 15, 100);
  const computedLayout = layout.compute(terminalWidth, terminalHeight);

  return (
    <Box flexDirection="column" width="100%" height="100%">
      {config.effects?.scanlines && (
        <Scanlines opacity={config.effects.scanlineOpacity} width={terminalWidth} />
      )}

      {config.layout?.header?.visible !== false && (
        <Box
          height={config.layout?.header?.height || 8}
          borderStyle="single"
          borderColor={theme.tokens.border}
          flexDirection="row"
        >
          <SlotRenderer slotName="header.logo" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
          <Box flexGrow={1} />
          <SlotRenderer slotName="header.status" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
        </Box>
      )}

      <Box flexDirection="row" flexGrow={1}>
        {config.layout?.sidebar?.visible !== false && !sidebarCollapsed && (
          <Box
            width={typeof config.layout?.sidebar?.width === 'number' ? config.layout.sidebar.width : 25}
            borderStyle="single"
            borderColor={theme.tokens.border}
            flexDirection="column"
          >
            <SlotRenderer slotName="sidebar.top" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
            <SlotRenderer slotName="sidebar.main" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
            <SlotRenderer slotName="sidebar.bottom" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
          </Box>
        )}

        <Box flexGrow={1} flexDirection="column">
          <SlotRenderer slotName="main" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
        </Box>
      </Box>

      {config.layout?.footer?.visible !== false && (
        <Box
          height={config.layout?.footer?.height || 3}
          borderStyle="single"
          borderColor={theme.tokens.border}
          flexDirection="row"
        >
          <SlotRenderer slotName="footer.left" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
          <Box flexGrow={1} />
          <SlotRenderer slotName="footer.center" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
          <Box flexGrow={1} />
          <SlotRenderer slotName="footer.right" registry={registry} layout={computedLayout} theme={theme} gateway={gateway} />
        </Box>
      )}
    </Box>
  );
}

export default App;
