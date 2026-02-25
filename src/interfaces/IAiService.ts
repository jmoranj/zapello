import { TrelloAction } from './types';

export interface IAiService {
  parseAction(boardName: string, rawContent: string): Promise<TrelloAction>;
}
