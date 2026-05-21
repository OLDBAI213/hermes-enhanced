/**
 * 完整功能测试脚本
 * 测试：连接、创建会话、等待agent初始化、发送消息、接收响应
 */
import { spawn } from 'child_process';
import { createInterface } from 'readline';

console.log('=== Hermes Enhanced TUI - Integration Test ===\n');

const child = spawn('python', ['-m', 'tui_gateway.entry'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
  cwd: 'E:\\AI\\hermes\\hermes-agent',
  env: { ...process.env, PYTHONUNBUFFERED: '1' }
});

let sessionId = null;
let agentReady = false;
let messageReceived = false;
let responseComplete = false;

const rl = createInterface({ input: child.stdout });

function sendPrompt() {
  console.log('    Sending test prompt...');
  child.stdin.write(JSON.stringify({
    jsonrpc: '2.0',
    id: 2,
    method: 'prompt.submit',
    params: { 
      session_id: sessionId, 
      text: 'Say "Connection test successful" and nothing else.'
    }
  }) + '\n');
}

rl.on('line', (line) => {
  try {
    const msg = JSON.parse(line);
    
    // 握手
    if (msg.method === 'event' && msg.params?.type === 'gateway.ready') {
      console.log('[✓] Gateway ready');
      console.log('    Sending session.create...');
      
      child.stdin.write(JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'session.create',
        params: { cols: 80 }
      }) + '\n');
    }

    // session.create响应
    if (msg.id === 1 && msg.result?.session_id) {
      sessionId = msg.result.session_id;
      console.log(`[✓] Session created: ${sessionId}`);
      console.log(`    Model: ${msg.result.info?.model}`);
      console.log('    Waiting for agent initialization...');
    }

    // 监听事件
    if (msg.method === 'event') {
      const { type, payload } = msg.params || {};
      
      // session.info表示agent初始化完成
      if (type === 'session.info') {
        if (!agentReady) {
          agentReady = true;
          console.log('[✓] Agent ready');
          sendPrompt();
        }
      }
      
      // 消息流
      if (type === 'message.delta') {
        if (!messageReceived) {
          console.log('[✓] Receiving response: ');
          messageReceived = true;
        }
        process.stdout.write(payload?.content || '');
      }
      
      // 消息完成
      if (type === 'message.complete') {
        responseComplete = true;
        console.log('\n[✓] Message complete');
        console.log('\n=== ALL TESTS PASSED ===');
        child.kill();
        process.exit(0);
      }
      
      // 错误
      if (type === 'error') {
        console.error('[✗] Error event:', payload?.message);
        child.kill();
        process.exit(1);
      }
    }

    // RPC错误
    if (msg.error) {
      console.error('[✗] RPC Error:', msg.error.message);
      child.kill();
      process.exit(1);
    }
  } catch (e) {
    // 忽略非JSON
  }
});

child.stderr.on('data', (data) => {
  const text = data.toString().trim();
  if (text && !text.startsWith('[gateway-') && !text.startsWith('[gateway=') && !text.startsWith('(node:')) {
    // 只显示有意义的stderr
    if (!text.includes('DeprecationWarning')) {
      console.log('[stderr]', text);
    }
  }
});

// 超时 - agent初始化可能需要较长时间
setTimeout(() => {
  if (!responseComplete) {
    console.error('\n[✗] Timeout after 60s');
    console.error(`    agentReady: ${agentReady}, messageReceived: ${messageReceived}`);
    child.kill();
    process.exit(1);
  }
}, 60000);

child.on('error', (err) => {
  console.error('[✗] Failed to start:', err.message);
  process.exit(1);
});
