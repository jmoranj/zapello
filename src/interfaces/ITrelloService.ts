import { CardData } from './types';

export interface ITrelloService {
  createCard(listId: string, card: CardData): Promise<string>;
  listCards(listId: string): Promise<CardData[]>;
  updateCard(cardId: string, card: Partial<CardData>): Promise<void>;
  deleteCard(cardId: string): Promise<void>;
  moveCard(cardId: string, targetListId: string): Promise<void>;
  findCardByName(listId: string, name: string): Promise<string | null>;
}
