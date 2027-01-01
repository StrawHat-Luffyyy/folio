#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7a4500fe08540c47a2b376cc616c6b1df7459e5cc15924520c8601a1861ef121/contract';
import startContract from '../../snapshots/7a4500fe08540c47a2b376cc616c6b1df7459e5cc15924520c8601a1861ef121/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/b20262e2d397a9fab75cefd1ea7dcb66cc2d2d8375095cb212b341acfe1e7262/contract';
import endContract from '../../snapshots/b20262e2d397a9fab75cefd1ea7dcb66cc2d2d8375095cb212b341acfe1e7262/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'AiUsage',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('month', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('siteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Site',
        column: col('build', 'json', { codecRef: { codecId: 'pg/json@1' } }),
      }),
      this.createIndex({
        schema: 'public',
        table: 'AiUsage',
        index: 'AiUsage_userId_month_idx_3048d3ae',
        columns: ['userId', 'month'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
