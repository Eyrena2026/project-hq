export type ProjectStatus = 'idea' | 'planned' | 'active' | 'paused' | 'waiting' | 'completed' | 'archived';
export type Priority = 'low' | 'normal' | 'high' | 'critical';
export type TaskStatus = 'todo' | 'inProgress' | 'waiting' | 'deferred' | 'done';
export type IdeaStatus = 'new' | 'review' | 'promising' | 'converted' | 'rejected';
export type WaitingStatus = 'waiting' | 'replied' | 'remind' | 'overdue' | 'done' | 'cancelled';
export type TransactionType = 'plannedExpense' | 'expense' | 'income' | 'sideIncome' | 'reserve' | 'refund' | 'transfer';
export type TransactionStatus = 'planned' | 'paid' | 'cancelled';

export interface ReferenceLink { id: string; label: string; url: string }

export interface BaseRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}
export type ProjectFolder = 'shopping' | 'creative' | 'comfort';
export interface Project extends BaseRecord {
  folder?: ProjectFolder;
  title: string;
  description: string;
  category: string;
  status: ProjectStatus;
  priority: Priority;
  startDate?: string;
  dueDate?: string;
  progressMode: 'automatic' | 'manual';
  manualProgress: number;
  cover?: string;
  showcaseImages?: { id: string; src: string; name: string }[];
  references?: ReferenceLink[];
}
export interface Task extends BaseRecord {
  projectId?: string;
  photos?: string[];
  references?: ReferenceLink[];
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: string;
  completedAt?: string;
  tags: string[];
}
export type IdeaFolder = 'shopping' | 'creative' | 'comfort';
export interface Idea extends BaseRecord {
  folder?: IdeaFolder;
  title: string;
  photos?: string[];
  content: string;
  category: string;
  status: IdeaStatus;
  estimatedBudget?: number;
  projectId?: string;
  links: string[];
  references?: ReferenceLink[];
}
export interface WaitingItem extends BaseRecord {
  projectId?: string;
  title: string;
  description: string;
  responsible: string;
  status: WaitingStatus;
  lastContactAt?: string;
  expectedAt?: string;
  nextCheckAt?: string;
  notes: string;
  photos?: string[];
  references?: ReferenceLink[];
}
export interface Transaction extends BaseRecord {
  projectId?: string;
  title: string;
  amount: number;
  currency: 'RUB';
  type: TransactionType;
  status: TransactionStatus;
  category: string;
  date: string;
  comment: string;
  account?: 'free' | 'monthly' | 'collection';
  targetAccount?: 'free' | 'monthly' | 'collection';
}
export interface ShowcaseImage { id: string; src: string; name: string }

export type EntityKind = 'project' | 'task' | 'idea' | 'waiting' | 'transaction';
export interface EntityMap {
  project: Project;
  task: Task;
  idea: Idea;
  waiting: WaitingItem;
  transaction: Transaction;
}
export type AnyRecord = EntityMap[EntityKind];


export interface FinanceSettings {
  id: 'main';
  monthlyLimit: number;
  collectionLimit: number;
  collectionBalance: number;
  monthlyBalance: number;
  freeBalance: number;
  financialCushion: number;
  currentMonth: string;
  updatedAt: string;
}


export interface Performer {
  id: string;
  name: string;
  role: string;
  url: string;
  photo?: string;
  photoX?: number;
  photoY?: number;
  photoZoom?: number;
}
