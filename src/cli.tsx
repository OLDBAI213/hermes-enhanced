/**
 * CLI entry point
 */
import React from 'react';
import { render } from 'ink';
import { App } from './app.js';
import { createGateway, GatewayOptions } from './connector/gateway.js';
import { Plugin } from './panels/types.js';

// Check if stdin supports raw mode
const isRawModeSupported = process.stdin.isTTY;

// Parse args
const args = process.argv.slice(2);
const theme = args.find(a => a.startsWith('--theme='))?.split('=')[1] || 'vault-tec';
const mode = args.includes('--websocket') ? 'websocket' : 'stdio';

// Default plugins
import { LogoPlugin } from './plugins/logo-plugin.js';
import { StatusPlugin } from './plugins/status-plugin.js';

const defaultPlugins: Plugin[] = [
  LogoPlugin,
  StatusPlugin,
];

// Gateway options
const gatewayOptions: GatewayOptions = {
  mode,
  stdio: {
    hermesPath: 'python',
    args: ['-m', 'tui_gateway.entry'],
    cwd: process.env.HERMES_HOME || 'E:\\AI\\hermes\\hermes-agent',
  },
  timeout: 30000,
};

// App config
const config = {
  theme,
  plugins: defaultPlugins,
  gateway: gatewayOptions,
  effects: {
    scanlines: true,
    scanlineOpacity: 0.08,
  },
  isRawModeSupported,
};

// Render
const { waitUntilExit } = render(React.createElement(App, { config }));

waitUntilExit().then(() => {
  process.exit(0);
}).catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
