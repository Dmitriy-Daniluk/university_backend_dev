/**
 * Repository interfaces — declared separately from their implementations.
 * Each interface defines the contract for a data access layer for one entity.
 */

import { User } from '../models/user.model';
import { Client } from '../models/client.model';
import { Project } from '../models/project.model';
import { Task } from '../models/task.model';
import { CalendarEvent } from '../models/calendar-event.model';
import { Lead } from '../models/lead.model';
import { Transaction } from '../models/transaction.model';

export interface IUserRepository {
  create(data: Omit<User, 'id' | 'created_at'>): Promise<User>;
  getById(id: string): Promise<User>;
  getByEmail(email: string): Promise<User>;
  list(limit: number, offset: number): Promise<User[]>;
  update(id: string, data: Partial<Omit<User, 'id' | 'created_at'>>): Promise<User>;
  delete(id: string): Promise<void>;
}

export interface IClientRepository {
  create(data: Omit<Client, 'id' | 'created_at'>): Promise<Client>;
  getById(id: string): Promise<Client>;
  list(limit: number, offset: number): Promise<Client[]>;
  delete(id: string): Promise<void>;
}

export interface IProjectRepository {
  create(data: Omit<Project, 'id' | 'created_at'>): Promise<Project>;
  getById(id: string): Promise<Project>;
  list(limit: number, offset: number): Promise<Project[]>;
  update(id: string, data: Partial<Omit<Project, 'id' | 'created_at'>>): Promise<Project>;
  delete(id: string): Promise<void>;
}

export interface ITaskRepository {
  create(data: Omit<Task, 'id' | 'created_at'>): Promise<Task>;
  getById(id: string): Promise<Task>;
  list(limit: number, offset: number): Promise<Task[]>;
  updateStatus(id: string, status: Task['status']): Promise<Task>;
  delete(id: string): Promise<void>;
  hasTasksByProject(projectId: string): Promise<boolean>;
}

export interface ICalendarEventRepository {
  create(data: Omit<CalendarEvent, 'id' | 'created_at'>): Promise<CalendarEvent>;
  getById(id: string): Promise<CalendarEvent>;
  list(limit: number, offset: number): Promise<CalendarEvent[]>;
  delete(id: string): Promise<void>;
}

export interface ILeadRepository {
  create(data: Omit<Lead, 'id' | 'created_at'>): Promise<Lead>;
  getById(id: string): Promise<Lead>;
  list(limit: number, offset: number): Promise<Lead[]>;
  delete(id: string): Promise<void>;
}

export interface ITransactionRepository {
  create(data: Omit<Transaction, 'id' | 'created_at'>): Promise<Transaction>;
  getById(id: string): Promise<Transaction>;
  list(limit: number, offset: number): Promise<Transaction[]>;
  delete(id: string): Promise<void>;
}
