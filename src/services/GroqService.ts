import Groq from 'groq-sdk';
import { IAiService } from '../interfaces/IAiService';
import { TrelloAction, TrelloOperation } from '../interfaces/types';

const SYSTEM_PROMPT = `You are an assistant that interprets messages and returns structured Trello actions as JSON.

Given a board name and a message in natural language (Portuguese or English), return a JSON object with:
{
  "operation": "CREATE" | "READ" | "UPDATE" | "DELETE" | "MOVE",
  "cardName": "name of the target card (for UPDATE, DELETE, MOVE)",
  "cardData": { "title": "card title", "description": "card description" },
  "targetList": "destination list name (only for MOVE)"
}

Rules:
- If the message asks to create, add, or register something → operation = "CREATE"
- If the message asks to list, show, or get cards → operation = "READ"
- If the message asks to update, edit, or change a card → operation = "UPDATE"
- If the message asks to delete, remove, or archive a card → operation = "DELETE"
- If the message asks to move a card → operation = "MOVE"
- Respond with ONLY the raw JSON object, no markdown, no extra text.`;

export class GroqService implements IAiService {
  private client: Groq;

  constructor(apiKey: string) {
    this.client = new Groq({ apiKey });
  }

  async parseAction(boardName: string, rawContent: string): Promise<TrelloAction> {
    const userMessage = `Board: "${boardName}"\nMessage: "${rawContent}"`;

    const completion = await this.client.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
      temperature: 0,
    });

    const raw = completion.choices[0]?.message?.content ?? '{}';

    try {
      const parsed = JSON.parse(raw) as Partial<TrelloAction>;
      return {
        operation: (parsed.operation ?? 'CREATE') as TrelloOperation,
        boardName,
        cardName: parsed.cardName,
        cardData: parsed.cardData,
        targetList: parsed.targetList,
      };
    } catch {
      console.error('Failed to parse Groq response:', raw);
      return { operation: 'CREATE', boardName };
    }
  }
}
