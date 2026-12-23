import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { AppConfig, CONFIG } from '../config/configuration';

export interface QueryResult<T> {
  rows: T[];
}

/**
 * Camada de acesso ao Postgres.
 *
 * Dois drivers, mesma linguagem SQL:
 *  - `pglite`   : Postgres compilado em WebAssembly, roda dentro do processo Node.
 *                 É o padrão de desenvolvimento — não exige instalar banco nenhum.
 *  - `postgres` : conexão real (Supabase/Railway), usada quando DATABASE_URL existe.
 *
 * Como os dois falam o mesmo dialeto e usam placeholders $1, $2..., o código de
 * aplicação é idêntico nos dois cenários e a migração para produção é só uma env.
 */
@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private client: { query: (sql: string, params?: unknown[]) => Promise<any> } | null = null;
  private pool: any = null;
  private pglite: any = null;

  constructor(@Inject(CONFIG) private readonly config: AppConfig) {}

  get driver(): 'pglite' | 'postgres' {
    return this.config.database.url ? 'postgres' : 'pglite';
  }

  async onModuleInit(): Promise<void> {
    if (this.config.database.url) {
      const { Pool } = await import('pg');
      this.pool = new Pool({
        connectionString: this.config.database.url,
        ssl: this.config.database.url.includes('localhost') ? undefined : { rejectUnauthorized: false },
        max: 10,
      });
      this.client = this.pool;
      this.logger.log('Banco: Postgres remoto (DATABASE_URL)');
    } else {
      const dir = resolve(this.config.database.pgliteDir);
      await mkdir(dirname(dir), { recursive: true });
      const { PGlite } = await import('@electric-sql/pglite');
      this.pglite = new PGlite(dir);
      await this.pglite.waitReady;
      this.client = this.pglite;
      this.logger.log(`Banco: PGlite local em ${dir}`);
    }
    await this.runMigrations();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) await this.pool.end();
    if (this.pglite) await this.pglite.close();
  }

  /** Aplica db/schema.sql. Todas as instruções são idempotentes (IF NOT EXISTS). */
  async runMigrations(): Promise<void> {
    const candidates = [
      resolve(process.cwd(), 'db/schema.sql'),
      resolve(__dirname, '../../db/schema.sql'),
      resolve(__dirname, '../../../db/schema.sql'),
    ];
    let sql: string | null = null;
    for (const path of candidates) {
      try {
        sql = readFileSync(path, 'utf8');
        break;
      } catch {
        /* tenta o próximo caminho */
      }
    }
    if (!sql) throw new Error('db/schema.sql não encontrado');

    // Os comentários saem antes do split: um bloco que começa com "--" continua
    // sendo uma instrução válida, e descartá-lo inteiro deixaria tabelas de fora.
    const withoutComments = sql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');

    for (const statement of withoutComments.split(';')) {
      const trimmed = statement.trim();
      if (!trimmed) continue;
      await this.client!.query(trimmed);
    }
    this.logger.log('Migrações aplicadas');
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<QueryResult<T>> {
    const result = await this.client!.query(sql, params);
    return { rows: (result?.rows ?? []) as T[] };
  }

  /** Atalho para consultas que devolvem no máximo uma linha. */
  async one<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const { rows } = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }
}
