import type { BoardCardRow, BoardColumnRow, BoardRow } from './boardTypes.js';

export type BoardStore = {
  createBoard(input: {
    tenantId: string;
    userId: number;
    name: string;
    description?: string;
    /** When true, seed default Todo / Doing / Done columns. */
    withDefaultColumns?: boolean;
  }): Promise<BoardRow>;
  listBoards(tenantId: string, limit?: number): Promise<BoardRow[]>;
  findBoard(tenantId: string, boardId: string): Promise<BoardRow | null>;
  updateBoard(
    tenantId: string,
    boardId: string,
    fields: { name?: string; description?: string },
  ): Promise<BoardRow>;
  deleteBoard(tenantId: string, boardId: string): Promise<boolean>;

  createColumn(input: {
    tenantId: string;
    boardId: string;
    name: string;
    position?: number;
  }): Promise<BoardColumnRow>;
  listColumns(tenantId: string, boardId: string): Promise<BoardColumnRow[]>;
  updateColumn(
    tenantId: string,
    boardId: string,
    columnId: string,
    fields: { name?: string; position?: number },
  ): Promise<BoardColumnRow>;
  deleteColumn(tenantId: string, boardId: string, columnId: string): Promise<boolean>;

  createCard(input: {
    tenantId: string;
    boardId: string;
    columnId: string;
    userId: number;
    title: string;
    description?: string;
    ticketId?: string | null;
    position?: number;
    assigneeUserId?: number | null;
    dueAt?: string | null;
    priority?: 'low' | 'normal' | 'high' | 'urgent';
  }): Promise<BoardCardRow>;
  listCards(tenantId: string, boardId: string): Promise<BoardCardRow[]>;
  findCard(tenantId: string, boardId: string, cardId: string): Promise<BoardCardRow | null>;
  updateCard(
    tenantId: string,
    boardId: string,
    cardId: string,
    fields: {
      title?: string;
      description?: string;
      ticketId?: string | null;
      position?: number;
      assigneeUserId?: number | null;
      dueAt?: string | null;
      priority?: 'low' | 'normal' | 'high' | 'urgent';
    },
  ): Promise<BoardCardRow>;
  moveCard(input: {
    tenantId: string;
    boardId: string;
    cardId: string;
    columnId: string;
    position?: number;
  }): Promise<BoardCardRow>;
  deleteCard(tenantId: string, boardId: string, cardId: string): Promise<boolean>;
};
