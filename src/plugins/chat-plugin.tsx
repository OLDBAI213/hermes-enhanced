/**
 * Chat panel plugin - displays conversation history
 */
import React, { useState, useEffect, useRef } from 'react';
import { Box, Text } from 'ink';
import { Plugin, PluginContext, SlotContribution } from '../panels/types.js';
import { ResolvedTheme } from '../theme/types.js';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
}

interface ChatState {
  messages: Message[];
  streamingText: string;
  isStreaming: boolean;
}

// Chat display component
function ChatPanel({ 
  width, 
  height, 
  theme, 
  gateway,
  state 
}: { 
  width: number; 
  height: number; 
  theme: ResolvedTheme;
  gateway: any;
  state: ChatState;
}) {
  const [scrollOffset, setScrollOffset] = useState(0);
  const messagesEndRef = useRef<Box>(null);

  const { messages, streamingText, isStreaming } = state;
  const allMessages = [...messages];
  
  // Add streaming message if active
  if (isStreaming && streamingText) {
    allMessages.push({
      role: 'assistant',
      content: streamingText,
      timestamp: Date.now()
    });
  }

  // Calculate visible area
  const maxVisibleLines = height - 2; // Reserve 2 lines for borders
  const messageLines: { text: string; role: string }[] = [];

  // Flatten messages into lines
  for (const msg of allMessages) {
    const prefix = msg.role === 'user' ? '> ' : msg.role === 'assistant' ? '< ' : '* ';
    const lines = msg.content.split('\n');
    for (const line of lines) {
      messageLines.push({ 
        text: `${prefix}${line}`,
        role: msg.role 
      });
    }
    // Add empty line between messages
    messageLines.push({ text: '', role: msg.role });
  }

  // Apply scroll
  const visibleLines = messageLines.slice(
    Math.max(0, messageLines.length - maxVisibleLines - scrollOffset),
    messageLines.length - scrollOffset
  );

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
          {' CONVERSATION '}
        </Text>
        <Text color={theme.colors?.headerText || 'white'}>
          {isStreaming ? '[STREAMING...]' : `[${messages.length} messages]`}
        </Text>
      </Box>

      {/* Messages */}
      <Box flexDirection="column" width="100%" height={maxVisibleLines}>
        {visibleLines.map((line, i) => (
          <Box key={i} width="100%">
            <Text
              color={
                line.role === 'user' 
                  ? theme.colors?.userMessage || 'cyan'
                  : line.role === 'assistant'
                  ? theme.colors?.assistantMessage || 'green'
                  : theme.colors?.systemMessage || 'yellow'
              }
              wrap="truncate"
            >
              {line.text || ' '}
            </Text>
          </Box>
        ))}
      </Box>

      {/* Scroll indicator */}
      <Box width="100%" height={1}>
        <Text color={theme.colors?.muted || 'gray'}>
          {scrollOffset > 0 ? '[SCROLL UP]' : ''}
          {scrollOffset < messageLines.length - maxVisibleLines ? '[SCROLL DOWN]' : ''}
        </Text>
      </Box>
    </Box>
  );
}

// Plugin definition
export const chatPlugin: Plugin = {
  id: 'builtin.chat',
  name: 'Chat Panel',
  version: '1.0.0',
  description: 'Displays conversation history',
  author: 'Vault-Tec',
  
  slots: [
    {
      name: 'chat',
      slot: 'main',
      priority: 100,
      renderer: (props) => {
        const state: ChatState = {
          messages: props.state.get('chat.messages') || [],
          streamingText: props.state.get('chat.streaming') || '',
          isStreaming: props.state.get('chat.isStreaming') || false
        };
        
        return React.createElement(ChatPanel, {
          width: props.width,
          height: props.height,
          theme: props.theme,
          gateway: props.gateway,
          state
        });
      }
    }
  ],

  onInit: async (ctx: PluginContext) => {
    // Initialize chat state
    ctx.setState('chat.messages', []);
    ctx.setState('chat.streaming', '');
    ctx.setState('chat.isStreaming', false);

    // Listen for gateway events
    const gw = ctx.gateway;
    
    gw.on('message.start', () => {
      ctx.setState('chat.isStreaming', true);
      ctx.setState('chat.streaming', '');
    });

    gw.on('message.delta', (payload: any) => {
      const current = ctx.getState('chat.streaming') || '';
      ctx.setState('chat.streaming', current + (payload.text || ''));
    });

    gw.on('message.complete', (payload: any) => {
      const messages = ctx.getState('chat.messages') || [];
      const newMsg: Message = {
        role: 'assistant',
        content: payload.text || '',
        timestamp: Date.now()
      };
      ctx.setState('chat.messages', [...messages, newMsg]);
      ctx.setState('chat.isStreaming', false);
      ctx.setState('chat.streaming', '');
    });

    gw.on('prompt.submit', (payload: any) => {
      const messages = ctx.getState('chat.messages') || [];
      const newMsg: Message = {
        role: 'user',
        content: payload.text || '',
        timestamp: Date.now()
      };
      ctx.setState('chat.messages', [...messages, newMsg]);
    });
  }
};
