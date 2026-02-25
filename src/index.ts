import 'dotenv/config';
import { GroqService } from './services/GroqService';
import { TrelloService } from './services/TrelloService';
import { MessageHandler } from './handlers/MessageHandler';
import { WhatsAppClient } from './whatsapp/WhatsAppClient';

function parseBoardMap(raw: string): Record<string, string> {
  return raw.split(',').reduce<Record<string, string>>((acc, entry) => {
    const [keyword, listId] = entry.split(':');
    if (keyword && listId) {
      acc[keyword.trim().toUpperCase()] = listId.trim();
    }
    return acc;
  }, {});
}

function assertEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function getEnv(key: string): string | undefined {
  return process.env[key];
}

async function buildBoardMap(trelloService: TrelloService): Promise<Record<string, string>> {
  const boardIdsRaw = getEnv('TRELLO_BOARD_IDS');
  const boardMapRaw = getEnv('TRELLO_BOARD_MAP');

  if (boardIdsRaw) {
    const boardIds = boardIdsRaw.split(',').map((id) => id.trim()).filter(Boolean);
    if (boardIds.length === 0) throw new Error('TRELLO_BOARD_IDS está vazio.');
    const map = await trelloService.fetchListIdsByBoardIds(boardIds);
    console.log('[Trello] Listas carregadas automaticamente:', Object.keys(map).join(', '));
    if (boardMapRaw) {
      Object.assign(map, parseBoardMap(boardMapRaw));
      console.log('[Trello] TRELLO_BOARD_MAP aplicado (override manual).');
    }
    return map;
  }

  if (boardMapRaw) {
    return parseBoardMap(boardMapRaw);
  }

  throw new Error('Defina TRELLO_BOARD_IDS (IDs dos boards, ex: 14FJ6hIv) ou TRELLO_BOARD_MAP no .env');
}

async function run(): Promise<void> {
  const groqApiKey = assertEnv('GROQ_API_KEY');
  const trelloApiKey = assertEnv('TRELLO_API_KEY');
  const trelloToken = assertEnv('TRELLO_TOKEN');

  const trelloService = new TrelloService({ apiKey: trelloApiKey, token: trelloToken });
  const boardMap = await buildBoardMap(trelloService);

  const groqService = new GroqService(groqApiKey);
  const handler = new MessageHandler(groqService, trelloService, boardMap);
  const client = new WhatsAppClient(handler);

  // Comandos de controle via terminal (STDIN)
  process.stdin.setEncoding('utf-8');
  process.stdin.on('data', async (input: string) => {
    const cmd = input.trim().toLowerCase();
    if (cmd === 'disconnect') {
      await client.disconnect();
    } else if (cmd === 'reconnect') {
      await client.reconnect();
    } else if (cmd === 'status') {
      console.log('[Status] Pronto:', client.getIsReady());
    } else if (cmd !== '') {
      console.log('[Comandos disponíveis] disconnect | reconnect | status');
    }
  });

  client.start();
}

run().catch((err) => {
  console.error('Falha ao iniciar:', err);
  process.exit(1);
});
