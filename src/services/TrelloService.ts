import axios from 'axios';
import { ITrelloService } from '../interfaces/ITrelloService';
import { CardData } from '../interfaces/types';

const BASE_URL = 'https://api.trello.com/1';

interface TrelloConfig {
  apiKey: string;
  token: string;
}

export class TrelloService implements ITrelloService {
  private apiKey: string;
  private token: string;

  constructor(config: TrelloConfig) {
    this.apiKey = config.apiKey;
    this.token = config.token;
  }

  private get auth() {
    return { key: this.apiKey, token: this.token };
  }

  async createCard(listId: string, card: CardData): Promise<string> {
    const response = await axios.post(`${BASE_URL}/cards`, {
      idList: listId,
      name: card.title,
      desc: card.description ?? '',
      ...this.auth,
    });
    return response.data.id as string;
  }

  async listCards(listId: string): Promise<CardData[]> {
    const response = await axios.get(`${BASE_URL}/lists/${listId}/cards`, {
      params: this.auth,
    });
    return (response.data as Array<{ name: string; desc: string }>).map((c) => ({
      title: c.name,
      description: c.desc,
    }));
  }

  async updateCard(cardId: string, card: Partial<CardData>): Promise<void> {
    await axios.put(`${BASE_URL}/cards/${cardId}`, {
      ...(card.title && { name: card.title }),
      ...(card.description !== undefined && { desc: card.description }),
      ...this.auth,
    });
  }

  async deleteCard(cardId: string): Promise<void> {
    await axios.delete(`${BASE_URL}/cards/${cardId}`, {
      params: this.auth,
    });
  }

  async moveCard(cardId: string, targetListId: string): Promise<void> {
    await axios.put(`${BASE_URL}/cards/${cardId}`, {
      idList: targetListId,
      ...this.auth,
    });
  }

  async findCardByName(listId: string, name: string): Promise<string | null> {
    const cards = await axios.get(`${BASE_URL}/lists/${listId}/cards`, {
      params: this.auth,
    });
    const match = (cards.data as Array<{ id: string; name: string }>).find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    return match?.id ?? null;
  }

  /**
   * Busca todas as listas dos boards informados e retorna um mapa
   * nome da lista (uppercase) -> id da lista.
   */
  async fetchListIdsByBoardIds(boardIds: string[]): Promise<Record<string, string>> {
    const map: Record<string, string> = {};
    for (const boardId of boardIds) {
      const response = await axios.get(`${BASE_URL}/boards/${boardId}/lists`, {
        params: this.auth,
      });
      const lists = response.data as Array<{ id: string; name: string }>;
      for (const list of lists) {
        const key = list.name.trim().toUpperCase();
        if (key) map[key] = list.id;
      }
    }
    return map;
  }
}
