export interface IMessageHandler {
  handle(messageBody: string): Promise<string>;
}
