/**
 * Session info plugin - displays session metadata
 */
import React from 'react';
import { Box, Text } from 'ink';
import { Plugin, PluginContext, SlotContribution } from '../panels/types.js';

interface SessionInfo {
  sessionId: string;
  model: string;
  provider: string;
  cwd: string;
  uptime: number;
  messageCount: number;
}

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

// Session info display component
function SessionInfoPanel({ 
  width, 
  height, 
  theme, 
  info 
}: { 
  width: number; 
  height: number; 
  theme: any;
  info: SessionInfo;
}) {
  return (
    <Box 
      flexDirection="column" 
      width={width} 
      height={height}
      borderStyle="single"
      borderColor={theme.colors?.border || 'gray'}
    >
      {/* Header */}
      <Box 
        width="100%" 
        height={1}
        backgroundColor={theme.colors?.headerBg || 'blue'}
      >
        <Text bold color={theme.colors?.headerText || 'white'}>
          {' SESSION '}
        </Text>
      </Box>

      {/* Info grid */}
      <Box flexDirection="column" width="100%" padding={1}>
        <Box>
          <Text color={theme.colors?.label || 'gray'}>Model: </Text>
          <Text color={theme.colors?.value || 'white'} bold>{info.model || 'Unknown'}</Text>
        </Box>
        <Box>
          <Text color={theme.colors?.label || 'gray'}>Provider: </Text>
          <Text color={theme.colors?.value || 'white'}>{info.provider || 'Unknown'}</Text>
        </Box>
        <Box>
          <Text color={theme.colors?.label || 'gray'}>Session: </Text>
          <Text color={theme.colors?.muted || 'gray'}>{info.sessionId || 'N/A'}</Text>
        </Box>
        <Box>
          <Text color={theme.colors?.label || 'gray'}>Uptime: </Text>
          <Text color={theme.colors?.value || 'white'}>{formatUptime(info.uptime)}</Text>
        </Box>
        <Box>
          <Text color={theme.colors?.label || 'gray'}>Messages: </Text>
          <Text color={theme.colors?.value || 'white'}>{info.messageCount}</Text>
        </Box>
        <Box>
          <Text color={theme.colors?.label || 'gray'}>Directory: </Text>
          <Text color={theme.colors?.muted || 'gray'} wrap="truncate">{info.cwd || 'N/A'}</Text>
        </Box>
      </Box>
    </Box>
  );
}

// Plugin definition
export const sessionInfoPlugin: Plugin = {
  id: 'builtin.session-info',
  name: 'Session Info',
  version: '1.0.0',
  description: 'Displays session metadata',
  author: 'Vault-Tec',
  
  slots: [
    {
      name: 'session-info',
      slot: 'sidebar.top',
      priority: 50,
      renderer: (props) => {
        const info: SessionInfo = {
          sessionId: props.state.get('session.id') || '',
          model: props.state.get('session.model') || 'Unknown',
          provider: props.state.get('session.provider') || 'Unknown',
          cwd: props.state.get('session.cwd') || '',
          uptime: Date.now() - (props.state.get('session.startTime') || Date.now()),
          messageCount: props.state.get('session.messageCount') || 0
        };
        
        return React.createElement(SessionInfoPanel, {
          width: props.width,
          height: props.height,
          theme: props.theme,
          info
        });
      }
    }
  ],

  onInit: async (ctx: PluginContext) => {
    // Initialize state
    ctx.setState('session.startTime', Date.now());
    ctx.setState('session.messageCount', 0);

    // Listen for session events
    const gw = ctx.gateway;
    
    gw.on('session.info', (payload: any) => {
      ctx.setState('session.id', payload.session_id || '');
      ctx.setState('session.model', payload.info?.model || 'Unknown');
      ctx.setState('session.provider', payload.info?.provider || 'Unknown');
      ctx.setState('session.cwd', payload.info?.cwd || '');
    });

    gw.on('message.complete', () => {
      const count = ctx.getState('session.messageCount') || 0;
      ctx.setState('session.messageCount', count + 1);
    });

    // Update uptime every second
    setInterval(() => {
      // Force re-render by updating a dummy state
      ctx.setState('session._tick', Date.now());
    }, 1000);
  }
};
