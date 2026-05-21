/**
 * 调试测试 - 等待更长时间，显示所有事件
 */
import { spawn } from 'child_process';
import { createInterface } from 'readline';

console.log('=== Debug: Full event trace ===\n');

const child = spawn('python', ['-m', 'tui_gateway.entry'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
  cwd: 'E:\\AI\\hermes\\hermes-agent',
  env: { ...process.env, PYTHONUNBUFFERED: '1' }
});

let sessionId = null;
let agentInfoReceived = false;

const rl = createInterface({ input: child.stdout });

rl.on('line', (line) => {
  try {
    const msg = JSON.parse(line);
    
    // 只显示事件类型和关键信息
    if (msg.method === 'event') {
      const { type, payload } = msg.params || {};
      console.log(`[EVENT] ${type}`);
      
      if (type === 'session.info') {
        agentInfoReceived = true;
        console.log('  Agent initialized, sending prompt...');
        
        child.stdin.write(JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'prompt.submit',
          params: { 
            session_id: sessionId, 
            text: 'Say hello'
          }
        }) + '\n');
      } else if (type === 'message.delta') {
        process.stdout.write(payload?.content || '');
      } else if (type === 'message.complete') {
        console.log('\n[SUCCESS]');
        child.kill();
        process.exit(0);
      } else if (payload) {
        console.log(`  ${JSON.stringify(payload).substring(0, 100)}`);
      }
    } else if (msg.id !== undefined) {
      // 响应
      console.log(`[RESPONSE] id=${msg.id}`);
      if (msg.result?.session_id) {
        sessionId = msg.result.session_id;
        console.log(`  session_id: ${sessionId}`);
      }
      if (msg.result?.status) {
        console.log(`  status: ${msg.result.status}`);
      }
      if (msg.error) {
        console.log(`  error: ${msg.error.message}`);
      }
    }
  } catch (e) {}
});

child.stderr.on('data', (data) => {
  const text = data.toString().trim();
  if (text && !text.includes('DeprecationWarning') && !text.startsWith('[gateway-')) {
    console.log('[stderr]', text.substring(0, 200));
  }
});

// 握手
child.stdout.once('data', () => {
  // 等待gateway.ready
});

// 启动
rl.on('line', function handler(line) {
  try {
    const msg = JSON.parse(line);
    if (msg.method === 'event' && msg.params?.type === 'gateway.ready') {
      console.log('[*] Gateway ready, creating session...');
      child.stdin.write(JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'session.create',
        params: { cols: 80 }
      }) + '\n');
      rl.off('line', handler);
    }
  } catch (e) {}
});

// 超时
setTimeout(() => {
  console.log('\n[*] Timeout 90s');
  console.log(`agentInfoReceived: ${agentInfoReceived}`);
  child.kill();
  process.exit(0);
}, 90000);
