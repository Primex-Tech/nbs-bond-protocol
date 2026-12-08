import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool, QueryResult, QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool | null;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (connectionString) {
      this.pool = new Pool({
        connectionString,
        max: Number(process.env.PG_POOL_MAX) || 10,
        idleTimeoutMillis: 30_000,
      });
    } else {
      this.pool = null;
    }
  }

  isEnabled(): boolean {
    return this.pool !== null;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    if (!this.pool) {
      throw new Error('DatabaseService is disabled (DATABASE_URL is not set)');
    }
    return this.pool.query<T>(text, params);
  }

  async healthCheck(): Promise<boolean> {
    if (!this.pool) return false;
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch (err) {
      this.logger.warn(
        `PostgreSQL health check failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end().catch((err) => {
        this.logger.warn(
          `Error closing PostgreSQL pool: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    }
  }
}
