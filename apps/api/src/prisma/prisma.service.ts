import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient } from '@prisma/client';
import { sessionUserCache, touchesSession } from './session-user-cache';

/** Connections opened at start-up, so the first page loads don't each wait for a new one. */
const WARM_CONNECTIONS = 5;
const DEFAULT_SLOW_QUERY_MS = 200;

interface TxTracker {
  touchedSession: boolean;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly txStore = new AsyncLocalStorage<TxTracker>();
  private readonly slowQueryMs: number;

  constructor() {
    super({
      // The SQL of every query is printed in development only: in production it is a console
      // write per query on the hot path (PRISMA_LOG_QUERIES=true turns it back on there)
      log:
        process.env.NODE_ENV !== 'production' || process.env.PRISMA_LOG_QUERIES === 'true'
          ? ['query', 'info', 'warn', 'error']
          : ['info', 'warn', 'error'],
    });

    const envSlow = Number(process.env.SLOW_QUERY_MS);
    this.slowQueryMs = Number.isFinite(envSlow) && envSlow > 0 ? envSlow : DEFAULT_SLOW_QUERY_MS;

    // A write to a user, student or staff row may change who is signed in as what: drop the
    // cached session lookups (see session-user-cache.ts) once it has run, and log slow queries.
    this.$use(async (params, next) => {
      const started = Date.now();
      const result = await next(params);
      const durationMs = Date.now() - started;
      if (durationMs >= this.slowQueryMs && process.env.NODE_ENV !== 'test') {
        this.logger.warn(
          `Slow query (${durationMs}ms): ${params.model ?? 'raw'}.${params.action}`
        );
      }
      if (touchesSession(params.model, params.action)) {
        const tx = this.txStore.getStore();
        if (tx) {
          tx.touchedSession = true;
        } else {
          sessionUserCache.clear();
        }
      }
      return result;
    });

    // A write inside a transaction is only visible once it commits: clear when the transaction
    // finishes ONLY if it actually wrote to a session model (User, Student, Staff). Non-session
    // transactions (WorkTask, Attendance, etc.) must not wipe the cache for all active users.
    const transaction = this.$transaction.bind(this) as (...args: unknown[]) => Promise<unknown>;
    (this as unknown as { $transaction: typeof transaction }).$transaction = async (...args) => {
      const tracker: TxTracker = { touchedSession: false };
      return this.txStore.run(tracker, async () => {
        try {
          return await transaction(...args);
        } finally {
          if (tracker.touchedSession) {
            sessionUserCache.clear();
          }
        }
      });
    };
  }

  async onModuleInit() {
    try {
      await this.$connect();
      this.logger.log('✅ Database connected successfully');
      // Open a few pooled connections in the background (the database is remote, so a new
      // connection costs several round trips). Never blocks or fails start-up.
      void Promise.all(
        Array.from({ length: WARM_CONNECTIONS }, () => this.$queryRaw`SELECT 1`)
      ).catch(() => undefined);
    } catch (error) {
      this.logger.error('❌ Failed to connect to database', error);
      throw error;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('🔌 Database disconnected');
  }

  /**
   * Clean up database connection for testing
   */
  async cleanDatabase() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clean database in production');
    }
    
    // This will be used in tests to reset the database
    const models = Reflect.ownKeys(this).filter(
      (key) => typeof key === 'string' && key[0] !== '_' && key !== 'constructor'
    ) as string[];

    return Promise.all(
      models.map((modelKey) => {
        const model = (this as any)[modelKey];
        if (model && typeof model.deleteMany === 'function') {
          return model.deleteMany();
        }
      })
    );
  }
}
