import { IMessageHandler } from '../interfaces/IMessageHandler';
import { IAiService } from '../interfaces/IAiService';
import { ITrelloService } from '../interfaces/ITrelloService';
import { TrelloAction } from '../interfaces/types';

const TRIGGER_KEYWORD = '#IA-TRELLO';

export class MessageHandler implements IMessageHandler {
  private aiService: IAiService;
  private trelloService: ITrelloService;
  private boardMap: Record<string, string>;

  constructor(
    aiService: IAiService,
    trelloService: ITrelloService,
    boardMap: Record<string, string>
  ) {
    this.aiService = aiService;
    this.trelloService = trelloService;
    this.boardMap = boardMap;
  }

  async handle(messageBody: string): Promise<string> {
    const upperBody = messageBody.toUpperCase();
    if (!upperBody.includes(TRIGGER_KEYWORD)) return '';

    const { boardName, rawContent } = this.parseMessage(messageBody);

    const listId = this.boardMap[boardName.toUpperCase()];
    if (!listId) {
      return `Quadro "${boardName}" não encontrado. Quadros disponíveis: ${Object.keys(this.boardMap).join(', ')}.`;
    }

    const action = await this.aiService.parseAction(boardName, rawContent);
    return this.executeAction({ ...action, boardName }, listId);
  }

  private parseMessage(body: string): { boardName: string; rawContent: string } {
    const lines = body.split('\n');
    const firstLine = lines[0];
    const parts = firstLine.split(',');
    const boardName = (parts[1] ?? '').trim();
    const rawContent = lines.slice(1).join('\n').trim();
    return { boardName, rawContent };
  }

  private async executeAction(action: TrelloAction, listId: string): Promise<string> {
    switch (action.operation) {
      case 'CREATE': {
        if (!action.cardData) return 'Não consegui extrair os dados do card.';
        const cardId = await this.trelloService.createCard(listId, action.cardData);
        return `Card "${action.cardData.title}" criado com sucesso! (ID: ${cardId})`;
      }

      case 'READ': {
        const cards = await this.trelloService.listCards(listId);
        if (cards.length === 0) return `Nenhum card encontrado no quadro "${action.boardName}".`;
        const list = cards.map((c) => `• ${c.title}`).join('\n');
        return `Cards em "${action.boardName}":\n${list}`;
      }

      case 'UPDATE': {
        if (!action.cardName) return 'Informe o nome do card a ser atualizado.';
        const cardId = await this.trelloService.findCardByName(listId, action.cardName);
        if (!cardId) return `Card "${action.cardName}" não encontrado.`;
        await this.trelloService.updateCard(cardId, action.cardData ?? {});
        return `Card "${action.cardName}" atualizado com sucesso.`;
      }

      case 'DELETE': {
        if (!action.cardName) return 'Informe o nome do card a ser deletado.';
        const cardId = await this.trelloService.findCardByName(listId, action.cardName);
        if (!cardId) return `Card "${action.cardName}" não encontrado.`;
        await this.trelloService.deleteCard(cardId);
        return `Card "${action.cardName}" deletado com sucesso.`;
      }

      case 'MOVE': {
        if (!action.cardName) return 'Informe o nome do card a ser movido.';
        if (!action.targetList) return 'Informe a lista destino.';
        const targetListId = this.boardMap[action.targetList.toUpperCase()];
        if (!targetListId) return `Lista destino "${action.targetList}" não encontrada.`;
        const cardId = await this.trelloService.findCardByName(listId, action.cardName);
        if (!cardId) return `Card "${action.cardName}" não encontrado.`;
        await this.trelloService.moveCard(cardId, targetListId);
        return `Card "${action.cardName}" movido para "${action.targetList}".`;
      }

      default:
        return 'Operação não reconhecida.';
    }
  }
}
