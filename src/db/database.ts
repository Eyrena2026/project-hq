import Dexie, { type EntityTable } from 'dexie';
import type { FinanceSettings, Idea, Project, Task, Transaction, WaitingItem } from '../types';

export class ProjectHQDatabase extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  ideas!: EntityTable<Idea, 'id'>;
  waiting!: EntityTable<WaitingItem, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  financeSettings!: EntityTable<FinanceSettings, 'id'>;
  appSettings!: EntityTable<{ id: string; value: string }, 'id'>;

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
  }
}

export const db = new ProjectHQDatabase();
