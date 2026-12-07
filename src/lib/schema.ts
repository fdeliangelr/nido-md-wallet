import {
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const couples = pgTable('couples', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().default('Nuestro Nido'),
  inviteCode: text('invite_code').notNull().unique(),
  splitMode: text('split_mode').notNull().default('50_50'),
  user1Ratio: integer('user1_ratio').notNull().default(50),
  user2Ratio: integer('user2_ratio').notNull().default(50),
  ratioUserId: integer('ratio_user_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  paymentAlias: text('payment_alias'),
  coupleId: integer('couple_id').references(() => couples.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  coupleId: integer('couple_id').references(() => couples.id, {
    onDelete: 'set null',
  }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  category: text('category').notNull(),
  description: text('description').notNull(),
  amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
  currency: text('currency').notNull().default('USD'),
  deletedAt: timestamp('deleted_at'),
  deletionReason: text('deletion_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull(),
  coupleId: integer('couple_id'),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  type: text('type').notNull(),
  category: text('category').notNull(),
  description: text('description'),
  date: timestamp('date').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  deletionReason: text('deletion_reason'),
  deletedAt: timestamp('deleted_at'),
});

export const transactionDeletionAudit = pgTable('transaction_deletion_audit', {
  id: serial('id').primaryKey(),
  transactionId: integer('transaction_id').notNull(),
  userId: integer('user_id'),
  coupleId: integer('couple_id'),
  title: text('title').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  currency: text('currency').notNull(),
  type: text('type').notNull(),
  category: text('category').notNull(),
  paidBy: text('paid_by').notNull(),
  reason: text('reason'),
  deletedAt: timestamp('deleted_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  coupleId: integer('couple_id')
    .notNull()
    .references(() => couples.id, { onDelete: 'cascade' }),
  senderId: integer('sender_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  recipientId: integer('recipient_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  amount: numeric('amount', { precision: 18, scale: 6 }).notNull(),
  currency: text('currency').notNull().default('USD'),
  paymentMethod: text('payment_method').notNull(),
  paymentAlias: text('payment_alias'),
  message: text('message'),
  readAt: timestamp('read_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type Couple = typeof couples.$inferSelect;
export type User = typeof users.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type TransactionDeletionAudit = typeof transactionDeletionAudit.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
