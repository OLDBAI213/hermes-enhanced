/**
 * 最小gateway连接测试
 * 验证：spawn进程 → 收到gateway.ready → 发session.create → 收到响应
 */
import { spawn } from 'child_process';
import { createInterface } from 'readline';

console.log('[TEST] Starting hermes gateway...');

// 直接用python启动gateway
const child = spawn('python', ['-m', 'tui_gateway.entry'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
  cwd: 'E:\\AI\\hermes\\hermes-agent',
  env: { ...process.env, PYTHONUNBUFFERED: '1' }
});

let receivedReady = false;
let sessionId = null;

// 读stdout（JSON-RPC消息）
const rl = createInterface({ input: child.stdout });
rl.on('line', (line) => {
  try {
    const msg = JSON.parse(line);
    console.log('[RECV]', JSON.stringify(msg, null, 2));

    // 握手
    if (msg.method === 'event' && msg.params?.type === 'gateway.ready') {
      receivedReady = true;
      console.log('[TEST] Gateway ready! Sending session.create...');
      
      // 发送创建会话请求
      child.stdin.write(JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'session.create',
        params: { cols: 80 }
      }) + '\n');
    }

    // 收到session.create响应
    if (msg.id === 1 && msg.result?.session_id) {
      sessionId = msg.result.session_id;
      console.log(`[TEST] SUCCESS! Session created: ${sessionId}`);
      console.log('[TEST] Protocol verified! Stopping...');
      child.kill();
      process.exit(0);
    }

    // 收到错误
    if (msg.error) {
      console.error('[ERROR]', msg.error);
    }
  } catch (e) {
    // 忽略非JSON行
  }
});

// 读stderr
child.stderr.on('data', (data) => {
  const text = data.toString().trim();
  if (text && !text.startsWith('[gateway-')) {
    console.log('[STDERR]', text);
  }
});

// 超时
setTimeout(() => {
  console.error('[TEST] Timeout - no response after 15s');
  child.kill();
  process.exit(1);
}, 15000);

child.on('error', (err) => {
  console.error('[TEST] Failed to start:', err.message);
  process.exit(1);
});

child.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.log(`[TEST] Process exited with code ${code}`);
  }
});
