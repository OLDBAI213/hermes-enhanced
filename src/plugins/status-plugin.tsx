/**
 * Status plugin - displays connection and session status
 */
import React, { useState, useEffect } from 'react';
import { Box, Text } from 'ink';
import { Plugin, SlotProps, PluginContext } from '../panels/types.js';

function StatusRenderer({ theme, gateway }: SlotProps) {
  const [connected, setConnected] = useState(gateway.isConnected());
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    const onSessionInfo = (payload: any) => {
      if (payload?.session_id) setSessionId(payload.session_id);
    };

    gateway.on('connect', onConnect);
    gateway.on('disconnect', onDisconnect);
    gateway.on('session.info', onSessionInfo);

    return () => {
      gateway.off('connect', onConnect);
      gateway.off('disconnect', onDisconnect);
      gateway.off('session.info', onSessionInfo);
    };
  }, [gateway]);

  return (
    <Box flexDirection="column" paddingX={1}>
      <Box>
        <Text color={theme.tokens.label || theme.tokens.secondary}>Status: </Text>
        <Text color={connected ? theme.tokens.success : theme.tokens.error}>
          {connected ? '[CONNECTED]' : '[DISCONNECTED]'}
        </Text>
      </Box>
      {sessionId && (
        <Box>
          <Text color={theme.tokens.label || theme.tokens.secondary}>Session: </Text>
          <Text color={theme.tokens.primary}>{sessionId}</Text>
        </Box>
      )}
    </Box>
  );
}

export const StatusPlugin: Plugin = {
  id: 'status',
  name: 'Status Display',
  version: '1.0.0',
  description: 'Shows connection and session status',
  slots: [
    {
      name: 'status',
      slot: 'header.status',
      renderer: StatusRenderer,
      priority: 100,
    },
  ],
};
