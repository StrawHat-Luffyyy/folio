#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/11b10ebe406085c2fa4b660cda9c0f65031b57ddae0e633ce8d1b6f85faa2bd7/contract';
import startContract from '../../snapshots/11b10ebe406085c2fa4b660cda9c0f65031b57ddae0e633ce8d1b6f85faa2bd7/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/1b8b58f95fafef03798bf7f451cda021f0575756082f8d5127ac436502266f28/contract';
import endContract from '../../snapshots/1b8b58f95fafef03798bf7f451cda021f0575756082f8d5127ac436502266f28/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Site',
        column: col('published', 'json', { codecRef: { codecId: 'pg/json@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Site',
        column: col('publishedAt', 'timestamptz(3)', {
          codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Site',
        column: col('publishedRevision', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Site',
        column: col('slug', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'Site',
        constraint: 'Site_slug_key',
        columns: ['slug'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
