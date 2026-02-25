export type TrelloOperation = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE' | 'MOVE';

export interface CardData {
  title: string;
  description?: string;
}

export interface TrelloAction {
  operation: TrelloOperation;
  boardName: string;
  cardName?: string;
  cardData?: CardData;
  targetList?: string;
}
