/**
 * 最终测试 - 等待message事件
 */
import { spawn } from 'child_process';
import { createInterface } from 'readline';

console.log('=== Final Integration Test ===\n');

const child = spawn('python', ['-m', 'tui_gateway.entry'], {
  stdio: ['pipe', 'pipe', 'pipe'],
  shell: true,
  cwd: 'E:\\AI\\hermes\\hermes-agent',
  env: { ...process.env, PYTHONUNBUFFERED: '1' }
});

let sessionId = null;
let promptSent = false;

const rl = createInterface({ input: child.stdout });

rl.on('line', (line) => {
  try {
    const msg = JSON.parse(line);
    
    // 事件
    if (msg.method === 'event') {
      const { type, payload } = msg.params || {};
      
      if (type === 'gateway.ready') {
        console.log('[1/5] Gateway ready');
        child.stdin.write(JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'session.create',
          params: { cols: 80 }
        }) + '\n');
      }
      
      if (type === 'session.info') {
        console.log('[3/5] Agent initialized');
        console.log('[4/5] Sending prompt...');
        child.stdin.write(JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'prompt.submit',
          params: { 
            session_id: sessionId, 
            text: 'Reply with exactly: TEST OK'
          }
        }) + '\n');
        promptSent = true;
      }
      
      if (type === 'message.start') {
        console.log('[5/5] Message started');
      }
      
      if (type === 'message.delta') {
        process.stdout.write(payload?.text || '');
      }
      
      if (type === 'message.complete') {
        console.log('\n');
        console.log('=== TEST PASSED ===');
        console.log(`Response: ${payload?.text}`);
        child.kill();
        process.exit(0);
      }
      
      if (type === 'error') {
        console.error(`\n[ERROR] ${payload?.message}`);
        child.kill();
        process.exit(1);
      }
    }
    
    // 响应
    if (msg.id === 1 && msg.result?.session_id) {
      sessionId = msg.result.session_id;
      console.log(`[2/5] Session created: ${sessionId}`);
    }
    
    if (msg.id === 2) {
      console.log(`    prompt.submit response: ${JSON.stringify(msg.result || msg.error)}`);
    }
  } catch (e) {}
});

child.stderr.on('data', (data) => {
  const text = data.toString().trim();
  if (text && !text.includes('DeprecationWarning') && !text.startsWith('[gateway-')) {
    console.log('[stderr]', text.substring(0, 150));
  }
});

// 超时
setTimeout(() => {
  console.log('\n[TIMEOUT] 120s');
  console.log(`promptSent: ${promptSent}`);
  child.kill();
  process.exit(1);
}, 120000);
