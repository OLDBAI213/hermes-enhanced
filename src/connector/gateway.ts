/**
 * Gateway connector - handles communication with Hermes tui_gateway
 */
import { EventEmitter } from 'events';
import { spawn, ChildProcess } from 'child_process';
import { createInterface, Interface } from 'readline';

// JSON-RPC message types
export interface RpcRequest {
  jsonrpc: '2.0';
  id: number;
  method: string;
  params?: Record<string, any>;
}

export interface RpcResponse {
  jsonrpc: '2.0';
  id: number;
  result?: any;
  error?: { code: number; message: string };
}

export interface GatewayEvent {
  jsonrpc: '2.0';
  method: 'event';
  params: {
    type: string;
    session_id?: string;
    payload?: any;
  };
}

export type GatewayMessage = RpcResponse | GatewayEvent;

// Connection options
export interface GatewayOptions {
  mode: 'stdio' | 'websocket';
  stdio?: {
    hermesPath?: string;
    args?: string[];
    cwd?: string;
  };
  websocket?: {
    url: string;
  };
  timeout?: number;
}

// Pending request
interface PendingRequest {
  resolve: (result: any) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
}

/**
 * Gateway connector
 */
export class GatewayConnector extends EventEmitter {
  private options: GatewayOptions;
  private connected = false;
  private process: ChildProcess | null = null;
  private ws: WebSocket | null = null;
  private rl: Interface | null = null;
  private requestId = 0;
  private pendingRequests = new Map<number, PendingRequest>();
  private maxPendingRequests = 1000;
  private _sessionId: string | null = null;

  constructor(options: GatewayOptions) {
    super();
    this.options = options;
  }

  /**
   * Connect to gateway
   */
  async connect(): Promise<void> {
    switch (this.options.mode) {
      case 'stdio':
        return this.connectStdio();
      case 'websocket':
        return this.connectWebSocket();
      default:
        throw new Error(`Unknown connection mode: ${this.options.mode}`);
    }
  }

  /**
   * Reject all pending requests
   */
  private rejectAllPending(reason: string): void {
    for (const [id, pending] of this.pendingRequests) {
      clearTimeout(pending.timeout);
      pending.reject(new Error(reason));
    }
    this.pendingRequests.clear();
  }

  /**
   * Connect via stdio (subprocess)
   */
  private async connectStdio(): Promise<void> {
    const hermesPath = this.options.stdio?.hermesPath || 'python';
    const args = this.options.stdio?.args || ['-m', 'tui_gateway.entry'];
    const cwd = this.options.stdio?.cwd || undefined;

    return new Promise((resolve, reject) => {
      let settled = false;
      const safeResolve = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const safeReject = (err: Error) => {
        if (settled) return;
        settled = true;
        reject(err);
      };

      this.process = spawn(hermesPath, args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: true,
        cwd,
        env: { ...process.env, PYTHONUNBUFFERED: '1' }
      });

      this.process.on('error', (err) => {
        this.connected = false;
        this.rejectAllPending('Process error');
        this.emit('error', err);
        safeReject(err);
      });

      this.process.on('exit', (code) => {
        this.connected = false;
        this.rejectAllPending('Process exited');
        this.emit('disconnect', { code });
      });

      // Read stdout (JSON-RPC messages)
      this.rl = createInterface({ input: this.process.stdout! });
      this.rl.on('line', (line) => {
        try {
          const message = JSON.parse(line) as GatewayMessage;
          this.handleMessage(message);
        } catch (err) {
          if (process.env.DEBUG) {
            this.emit('parseError', { line, error: err });
          }
        }
      });

      // Read stderr
      this.process.stderr?.on('data', (data: Buffer) => {
        this.emit('stderr', data.toString());
      });

      // Wait for gateway.ready event
      const timeout = setTimeout(() => {
        safeReject(new Error('Gateway connection timeout'));
      }, this.options.timeout || 15000);

      this.once('gateway.ready', () => {
        clearTimeout(timeout);
        this.connected = true;
        safeResolve();
      });
    });
  }

  /**
   * Connect via WebSocket
   */
  private async connectWebSocket(): Promise<void> {
    const url = this.options.websocket?.url;
    if (!url) {
      throw new Error('WebSocket URL not provided');
    }

    return new Promise((resolve, reject) => {
      // WebSocket implementation would go here
      reject(new Error('WebSocket mode not implemented yet'));
    });
  }

  /**
   * Handle incoming gateway message
   */
  private handleMessage(message: GatewayMessage): void {
    // Handle responses to our requests
    if ('id' in message && message.id !== undefined && (message.result !== undefined || message.error !== undefined)) {
      const pending = this.pendingRequests.get(message.id);
      if (pending) {
        clearTimeout(pending.timeout);
        this.pendingRequests.delete(message.id);
        
        if (message.error) {
          pending.reject(new Error(message.error.message));
        } else {
          pending.resolve(message.result);
        }
      }
      return;
    }

    // Handle events
    if ('method' in message && message.method === 'event') {
      const event = message as GatewayEvent;
      const { type, session_id, payload } = event.params;
      
      // Store session id
      if (session_id) {
        this._sessionId = session_id;
      }
      
      // Emit event
      this.emit(type, payload, session_id);
    }
  }

  /**
   * Send RPC request
   */
  async request(method: string, params: Record<string, any> = {}): Promise<any> {
    if (!this.connected || !this.process?.stdin) {
      throw new Error('Not connected to gateway');
    }

    // Check pending request limit
    if (this.pendingRequests.size >= this.maxPendingRequests) {
      // Evict oldest
      const oldest = this.pendingRequests.keys().next().value;
      if (oldest !== undefined) {
        const pending = this.pendingRequests.get(oldest);
        if (pending) {
          clearTimeout(pending.timeout);
          pending.reject(new Error('Request evicted (too many pending)'));
          this.pendingRequests.delete(oldest);
        }
      }
    }

    const id = ++this.requestId;
    const request: RpcRequest = { jsonrpc: '2.0', id, method, params };

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`Request timeout: ${method}`));
      }, this.options.timeout || 30000);

      this.pendingRequests.set(id, { resolve, reject, timeout });

      const line = JSON.stringify(request) + '\n';
      this.process!.stdin!.write(line);
    });
  }

  /**
   * Create a new session
   */
  async createSession(cols: number = 80): Promise<string> {
    const result = await this.request('session.create', { cols });
    this._sessionId = result.session_id;
    return result.session_id;
  }

  /**
   * Submit a prompt
   */
  async submitPrompt(text: string): Promise<void> {
    if (!this.sessionId) {
      throw new Error('No active session');
    }
    await this.request('prompt.submit', { session_id: this.sessionId, text });
  }

  /**
   * Interrupt current generation
   */
  async interrupt(): Promise<void> {
    if (!this.sessionId) {
      throw new Error('No active session');
    }
    await this.request('session.interrupt', { session_id: this.sessionId });
  }

  /**
   * Respond to approval request
   */
  async respondApproval(requestId: string, approved: boolean): Promise<void> {
    await this.request('approval.respond', { request_id: requestId, approved });
  }

  /**
   * Get config
   */
  async getConfig(key?: string): Promise<any> {
    return this.request('config.get', key ? { key } : {});
  }

  /**
   * Set config
   */
  async setConfig(key: string, value: any): Promise<void> {
    await this.request('config.set', { key, value });
  }

  /**
   * Get session id
   */
  get sessionId(): string | null {
    return this._sessionId;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Disconnect
   */
  disconnect(): void {
    this.rejectAllPending('Disconnected');
    
    if (this.rl) {
      this.rl.close();
      this.rl = null;
    }
    
    if (this.process) {
      this.process.kill();
      this.process = null;
    }
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    
    this.connected = false;
  }
}

/**
 * Create gateway connector
 */
export function createGateway(options: GatewayOptions): GatewayConnector {
  return new GatewayConnector(options);
}
