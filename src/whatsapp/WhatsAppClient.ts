import { Client, LocalAuth, Message } from 'whatsapp-web.js';
import qrcode from 'qrcode-terminal';
import { IMessageHandler } from '../interfaces/IMessageHandler';

const DEFAULT_CHROME_PATH =
  process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : process.platform === 'win32'
      ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
      : '/usr/bin/google-chrome';

export class WhatsAppClient {
  private client: Client;
  private readonly handler: IMessageHandler;
  private readonly executablePath: string;
  private isReady: boolean = false;

  constructor(handler: IMessageHandler) {
    this.handler = handler;
    this.executablePath =
      process.env.PUPPETEER_EXECUTABLE_PATH || DEFAULT_CHROME_PATH;
    this.client = this.createClient();
  }

  private createClient(): Client {
    const args =
      process.platform === 'linux'
        ? [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
          ]
        : [];

    return new Client({
      authStrategy: new LocalAuth(),
      puppeteer: {
        executablePath: this.executablePath,
        args,
      },
    });
  }

  private registerEvents(): void {
    this.client.on('qr', (qr) => {
      console.log('Scan the QR Code below to authenticate:');
      qrcode.generate(qr, { small: true });
    });

    this.client.on('authenticated', () => {
      console.log('[WhatsApp] Autenticado com sucesso.');
    });

    this.client.on('ready', () => {
      this.isReady = true;
      console.log('[WhatsApp] Cliente pronto e ouvindo mensagens.');
    });

    this.client.on('auth_failure', (msg) => {
      this.isReady = false;
      console.error('[WhatsApp] Falha na autenticação:', msg);
    });

    this.client.on('disconnected', (reason) => {
      this.isReady = false;
      console.warn('[WhatsApp] Desconectado. Motivo:', reason);
    });

    this.client.on('message_create', async (message: Message) => {
      try {
        const reply = await this.handler.handle(message.body);
        if (reply) {
          await message.reply(reply);
        }
      } catch (error) {
        console.error('[WhatsApp] Erro ao processar mensagem:', error);
      }
    });
  }

  private initializeWithRetry(attempt: number = 1): void {
    console.log(`[WhatsApp] Inicializando... (tentativa ${attempt})`);
    this.client
      .initialize()
      .catch((err: unknown) => {
        const message =
          err instanceof Error ? err.message : String(err ?? 'unknown');

        const isExecutionContextError = message.includes(
          'Execution context was destroyed',
        );

        if (isExecutionContextError && attempt < 3) {
          console.warn(
            '[WhatsApp] Execution context destroyed, tentando novamente...',
          );
          this.client = this.createClient();
          setTimeout(() => this.initializeWithRetry(attempt + 1), 2000);
          return;
        }

        console.error('[WhatsApp] Erro ao inicializar cliente:', err);
      });
  }

  start(): void {
    this.registerEvents();
    this.initializeWithRetry();
  }

  async disconnect(): Promise<void> {
    if (!this.isReady) {
      console.warn('[WhatsApp] Já está desconectado.');
      return;
    }
    await this.client.logout();
    await this.client.destroy();
    this.isReady = false;
    console.log('[WhatsApp] Desconectado e sessão encerrada.');
  }

  async reconnect(): Promise<void> {
    console.log('[WhatsApp] Reconectando...');
    try {
      await this.client.destroy();
    } catch (_) {}
    this.isReady = false;
    this.client = this.createClient();
    this.start();
  }

  getIsReady(): boolean {
    return this.isReady;
  }
}
