/**
 * Logo plugin - displays Vault-Tec ASCII art in header
 */
import React from 'react';
import { Box, Text } from 'ink';
import { Plugin, SlotProps } from '../panels/types.js';

const VAULT_BOY_ASCII = `
  ╔══════════════════════════════════════╗
  ║     ██████╗ ██████╗ ██████╗         ║
  ║    ██╔═══██╗██╔══██╗██╔══██╗        ║
  ║    ██║   ██║██████╔╝██████╔╝        ║
  ║    ██║   ██║██╔══██╗██╔══██╗        ║
  ║    ╚██████╔╝██║  ██║██║  ██║        ║
  ║     ╚═════╝ ╚═╝  ╚═╝╚═╝  ╚═╝        ║
  ║         VAULT-TEC INDUSTRIES         ║
  ║       Preparing for the Future!      ║
  ╚══════════════════════════════════════╝
`;

function LogoRenderer({ theme }: SlotProps) {
  return (
    <Box flexDirection="column" paddingX={1}>
      <Text color={theme.tokens.primary} bold>
        {VAULT_BOY_ASCII}
      </Text>
      <Text color={theme.tokens.secondary} dimColor>
        Hermes Enhanced TUI v0.1.0
      </Text>
    </Box>
  );
}

export const LogoPlugin: Plugin = {
  id: 'vault-logo',
  name: 'Vault-Tec Logo',
  version: '1.0.0',
  description: 'Displays Vault-Tec ASCII art logo',
  slots: [
    {
      name: 'logo',
      slot: 'header.logo',
      renderer: LogoRenderer,
      priority: 100,
    },
  ],
};
