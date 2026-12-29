import Dexie, { type EntityTable } from 'dexie';
import type { FinanceV2Settings, BalanceCheckpoint, ExpectedIncome, Preorder } from '../domain/finance-v2/types';
import type { FinanceSettings, Idea, Project, Task, Transaction, WaitingItem } from '../types';

export class ProjectHQDatabase extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  ideas!: EntityTable<Idea, 'id'>;
  waiting!: EntityTable<WaitingItem, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  financeSettings!: EntityTable<FinanceSettings, 'id'>;
  appSettings!: EntityTable<{ id: string; value: string }, 'id'>;
  balanceCheckpoints!: EntityTable<BalanceCheckpoint, 'id'>;
  expectedIncome!: EntityTable<ExpectedIncome, 'id'>;
  preorders!: EntityTable<Preorder, 'id'>;
  financeV2Settings!: EntityTable<FinanceV2Settings, 'id'>;

  constructor() {
    super('ProjectHQ');
    this.version(1).stores({
      projects: 'id, status, priority, updatedAt, deletedAt',
      tasks: 'id, projectId, status, priority, dueDate, updatedAt, deletedAt',
      ideas: 'id, projectId, category, status, updatedAt, deletedAt',
      waiting: 'id, projectId, status, nextCheckAt, expectedAt, updatedAt, deletedAt',
      transactions: 'id, projectId, type, status, date, updatedAt, deletedAt',
    });
    this.version(2).stores({
      projects: 'id, status, priority, updatedAt, deletedAt',
      tasks: 'id, projectId, status, priority, dueDate, updatedAt, deletedAt',
      ideas: 'id, projectId, category, status, updatedAt, deletedAt',
      waiting: 'id, projectId, status, nextCheckAt, expectedAt, updatedAt, deletedAt',
      transactions: 'id, projectId, type, status, date, updatedAt, deletedAt',
      financeSettings: 'id',
    });
    this.version(3).stores({
      projects: 'id, status, priority, updatedAt, deletedAt',
      tasks: 'id, projectId, status, priority, dueDate, updatedAt, deletedAt',
      ideas: 'id, projectId, category, status, updatedAt, deletedAt',
      waiting: 'id, projectId, status, nextCheckAt, expectedAt, updatedAt, deletedAt',
      transactions: 'id, projectId, type, status, date, updatedAt, deletedAt',
      financeSettings: 'id',
      appSettings: 'id',
    });
    // v4 only adds stores. Existing rows are deliberately neither rewritten nor inferred.
    this.version(4).stores({
      projects: 'id, status, priority, updatedAt, deletedAt',
      tasks: 'id, projectId, status, priority, dueDate, updatedAt, deletedAt',
      ideas: 'id, projectId, category, status, updatedAt, deletedAt',
      waiting: 'id, projectId, status, nextCheckAt, expectedAt, updatedAt, deletedAt',
      transactions: 'id, projectId, type, status, date, updatedAt, deletedAt',
      financeSettings: 'id',
      appSettings: 'id',
      balanceCheckpoints: 'id, scope, date',
      expectedIncome: 'id, status, expectedDate, confidence',
      preorders: 'id, layer, status, expectedPaymentMonth',
      financeV2Settings: 'id',
    });
  }
}

export const db = new ProjectHQDatabase();
