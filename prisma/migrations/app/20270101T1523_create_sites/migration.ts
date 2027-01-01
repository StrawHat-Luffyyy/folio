#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/7a4500fe08540c47a2b376cc616c6b1df7459e5cc15924520c8601a1861ef121/contract';
import endContract from '../../snapshots/7a4500fe08540c47a2b376cc616c6b1df7459e5cc15924520c8601a1861ef121/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Site',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('draft', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('lastSaveId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('revision', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Version',
        columns: [
          col('draft', 'json', { notNull: true, codecRef: { codecId: 'pg/json@1' } }),
          col('number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('siteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['siteId', 'number'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Site',
        index: 'Site_userId_updatedAt_idx_250a33c8',
        columns: ['userId', { name: 'updatedAt', direction: 'desc' }],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Version',
        foreignKey: {
          name: 'Version_siteId_fkey',
          columns: ['siteId'],
          references: { schema: 'public', table: 'Site', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
