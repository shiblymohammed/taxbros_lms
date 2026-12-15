import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { sessionUserCache, touchesSession } from './session-user-cache';

/** Connections opened at start-up, so the first page loads don't each wait for a new one. */
const WARM_CONNECTIONS = 5;

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      // The SQL of every query is printed in development only: in production it is a console
      // write per query on the hot path (PRISMA_LOG_QUERIES=true turns it back on there)
      log:
        process.env.NODE_ENV !== 'production' || process.env.PRISMA_LOG_QUERIES === 'true'
          ? ['query', 'info', 'warn', 'error']
          : ['info', 'warn', 'error'],
    });

    // A write to a user, student or staff row may change who is signed in as what: drop the
    // cached session lookups (see session-user-cache.ts) once it has run
    this.$use(async (params, next) => {
      const result = await next(params);
      if (touchesSession(params.model, params.action)) sessionUserCache.clear();
      return result;
    });

    // A write inside a transaction is only visible once it commits: clear again when any
    // transaction ends, so a lookup made before the commit can't keep the old row cached
    const transaction = this.$transaction.bind(this) as (...args: unknown[]) => Promise<unknown>;
    (this as unknown as { $transaction: typeof transaction }).$transaction = async (...args) => {
      try {
        return await transaction(...args);
      } finally {
        sessionUserCache.clear();
      }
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
