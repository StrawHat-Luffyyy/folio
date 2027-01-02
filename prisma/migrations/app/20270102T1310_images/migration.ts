#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/11b10ebe406085c2fa4b660cda9c0f65031b57ddae0e633ce8d1b6f85faa2bd7/contract';
import endContract from '../../snapshots/11b10ebe406085c2fa4b660cda9c0f65031b57ddae0e633ce8d1b6f85faa2bd7/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/b20262e2d397a9fab75cefd1ea7dcb66cc2d2d8375095cb212b341acfe1e7262/contract';
import startContract from '../../snapshots/b20262e2d397a9fab75cefd1ea7dcb66cc2d2d8375095cb212b341acfe1e7262/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Image',
        columns: [
          col('bytes', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('siteId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Image',
        index: 'Image_siteId_idx_cabdc5ab',
        columns: ['siteId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Image',
        index: 'Image_userId_createdAt_idx_f726f04a',
        columns: ['userId', 'createdAt'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
