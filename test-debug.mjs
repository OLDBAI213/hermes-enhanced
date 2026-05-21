/**
 * 调试测试脚本 - 显示所有收到的消息
 */
import { spawn } from 'child_process';
import { createInterface } from 'readline';

console.log('=== Hermes Enhanced TUI - Debug Test ===\n');

const child = spawn('python', ['-m', 'tui_gateway.entry'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
  cwd: 'E:\\AI\\hermes\\hermes-agent',
  env: { ...process.env, PYTHONUNBUFFERED: '1' }
});

let sessionId = null;
let msgCount = 0;

const rl = createInterface({ input: child.stdout });

rl.on('line', (line) => {
  try {
    const msg = JSON.parse(line);
    msgCount++;
    
    console.log(`\n--- Message #${msgCount} ---`);
    console.log(JSON.stringify(msg, null, 2));
    
    // 握手
    if (msg.method === 'event' && msg.params?.type === 'gateway.ready') {
      console.log('\n[*] Sending session.create...');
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
      console.log(`\n[*] Session: ${sessionId}`);
      console.log('[*] Waiting 5s for agent init...');
      
      setTimeout(() => {
        console.log('\n[*] Sending prompt...');
        child.stdin.write(JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'prompt.submit',
          params: { 
            session_id: sessionId, 
            text: 'Say hello'
          }
        }) + '\n');
      }, 5000);
    }
    
    // 10条消息后退出
    if (msgCount >= 15) {
      console.log('\n[*] Received 15 messages, stopping...');
      child.kill();
      process.exit(0);
    }
  } catch (e) {
    console.log('[non-json]', line.substring(0, 100));
  }
});

child.stderr.on('data', (data) => {
  const text = data.toString().trim();
  if (text && !text.includes('DeprecationWarning') && !text.startsWith('[gateway-')) {
    console.log('[stderr]', text);
  }
});

setTimeout(() => {
  console.log('\n[*] Timeout 30s');
  child.kill();
  process.exit(0);
}, 30000);
