/**
 * Todo plugin - task management panel
 */
import React, { useState } from 'react';
import { Box, Text } from 'ink';
import { Plugin, PluginContext } from '../panels/types.js';

interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  priority: 'high' | 'medium' | 'low';
}

function TodoPanel({ 
  width, 
  height, 
  theme, 
  todos 
}: { 
  width: number; 
  height: number; 
  theme: any;
  todos: TodoItem[];
}) {
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');

  const filteredTodos = todos.filter(t => {
    if (filter === 'active') return !t.done;
    if (filter === 'done') return t.done;
    return true;
  });

  const doneCount = todos.filter(t => t.done).length;
  const progress = todos.length > 0 ? Math.round((doneCount / todos.length) * 100) : 0;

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
          {' TODO '}
        </Text>
        <Text color={theme.colors?.headerText || 'white'}>
          [{doneCount}/{todos.length}] {progress}%
        </Text>
      </Box>

      {/* Filter tabs */}
      <Box width="100%" height={1} padding={1}>
        <Text 
          color={filter === 'all' ? theme.colors?.accent || 'cyan' : theme.colors?.muted || 'gray'}
          bold={filter === 'all'}
        >
          {'ALL '}
        </Text>
        <Text 
          color={filter === 'active' ? theme.colors?.accent || 'cyan' : theme.colors?.muted || 'gray'}
          bold={filter === 'active'}
        >
          {'ACTIVE '}
        </Text>
        <Text 
          color={filter === 'done' ? theme.colors?.accent || 'cyan' : theme.colors?.muted || 'gray'}
          bold={filter === 'done'}
        >
          {'DONE'}
        </Text>
      </Box>

      {/* Todo list */}
      <Box flexDirection="column" width="100%" height={height - 4}>
        {filteredTodos.length === 0 ? (
          <Box padding={1}>
            <Text color={theme.colors?.muted || 'gray'} italic>
              {filter === 'all' ? 'No tasks yet' : `No ${filter} tasks`}
            </Text>
          </Box>
        ) : (
          filteredTodos.map((todo) => (
            <Box key={todo.id} width="100%" padding={1}>
              <Text color={theme.colors?.muted || 'gray'}>
                {todo.done ? '[x]' : '[ ]'}
              </Text>
              <Text
                color={
                  todo.done 
                    ? theme.colors?.muted || 'gray'
                    : todo.priority === 'high'
                    ? theme.colors?.error || 'red'
                    : todo.priority === 'medium'
                    ? theme.colors?.warning || 'yellow'
                    : theme.colors?.text || 'white'
                }
                strikethrough={todo.done}
              >
                {' '}{todo.text}
              </Text>
            </Box>
          ))
        )}
      </Box>

      {/* Progress bar */}
      <Box width="100%" height={1} padding={1}>
        <Text color={theme.colors?.muted || 'gray'}>
          {'['}
          {'='.repeat(Math.round(progress / 5))}
          {' '.repeat(20 - Math.round(progress / 5))}
          {'] '}
          {progress}%
        </Text>
      </Box>
    </Box>
  );
}

// Plugin definition
export const todoPlugin: Plugin = {
  id: 'builtin.todo',
  name: 'Todo Panel',
  version: '1.0.0',
  description: 'Task management panel',
  author: 'Vault-Tec',
  
  slots: [
    {
      name: 'todo',
      slot: 'sidebar.main',
      priority: 75,
      renderer: (props) => {
        const todos: TodoItem[] = props.state.get('todo.items') || [];
        
        return React.createElement(TodoPanel, {
          width: props.width,
          height: props.height,
          theme: props.theme,
          todos
        });
      }
    }
  ],

  onInit: async (ctx: PluginContext) => {
    // Initialize with empty todo list
    ctx.setState('todo.items', []);

    // Listen for todo commands via gateway
    const gw = ctx.gateway;
    
    // Custom event for todo updates
    gw.on('todo.add', (payload: any) => {
      const items: TodoItem[] = ctx.getState('todo.items') || [];
      const newTodo: TodoItem = {
        id: `todo-${Date.now()}`,
        text: payload.text || '',
        done: false,
        priority: payload.priority || 'medium'
      };
      ctx.setState('todo.items', [...items, newTodo]);
    });

    gw.on('todo.toggle', (payload: any) => {
      const items: TodoItem[] = ctx.getState('todo.items') || [];
      ctx.setState('todo.items', items.map(t => 
        t.id === payload.id ? { ...t, done: !t.done } : t
      ));
    });

    gw.on('todo.clear', () => {
      ctx.setState('todo.items', []);
    });
  }
};
