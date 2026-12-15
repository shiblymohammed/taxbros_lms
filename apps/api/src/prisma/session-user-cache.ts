/**
 * Short-lived, in-process cache of the per-request session lookup (user + profiles) that
 * JwtStrategy runs on every authenticated request.
 *
 * Why: the database is remote, so each lookup is a full network round trip. A page opens with
 * several API calls at once; without this, every one of them reads the same user row first.
 *
 * Safety:
 * - Parallel lookups for the same user share one query (in-flight de-duplication).
 * - Any write to a User, Student or Staff row through Prisma clears the whole cache at once
 *   (see PrismaService), so deactivation, role, password-change and name edits apply immediately.
 * - A lookup that started before such a write is not stored (generation check), so it cannot
 *   put stale data back.
 * - Entries expire after TTL_MS anyway, which bounds staleness across several API instances.
 * - Misses (no user) are never cached.
 */
const TTL_MS = 15_000;
const MAX_ENTRIES = 5_000;

interface Entry<T> {
  value: T;
  expiresAt: number;
}

export class SessionUserCache<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly inFlight = new Map<string, Promise<T | undefined>>();
  private generation = 0;

  constructor(
    private readonly ttlMs = TTL_MS,
    /** Off: every call loads (the unit tests of other modules must not share cached users) */
    private readonly enabled = true
  ) {}

  async get(key: string, load: () => Promise<T | undefined>): Promise<T | undefined> {
    if (!this.enabled) return load();
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.value;
    if (hit) this.entries.delete(key);

    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const startedAt = this.generation;
    const promise = load()
      .then((value) => {
        if (value !== undefined && startedAt === this.generation) {
          if (this.entries.size >= MAX_ENTRIES) this.entries.clear();
          this.entries.set(key, { value, expiresAt: Date.now() + this.ttlMs });
        }
        return value;
      })
      .finally(() => {
        if (this.inFlight.get(key) === promise) this.inFlight.delete(key);
      });
    this.inFlight.set(key, promise);
    return promise;
  }

  /** Forget everything, including lookups still in flight (they will not be stored). */
  clear(): void {
    this.generation++;
    this.entries.clear();
    this.inFlight.clear();
  }
}

/** Models whose writes can change what the session lookup returns. */
export const SESSION_MODELS = new Set(['User', 'Student', 'Staff']);

const WRITE_ACTIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
  'executeRaw',
  'executeRawUnsafe',
]);

/** True when a Prisma operation may change a session row (raw SQL writes count, to be safe). */
export function touchesSession(model: string | undefined, action: string): boolean {
  if (action === 'executeRaw' || action === 'executeRawUnsafe') return true;
  return !!model && SESSION_MODELS.has(model) && WRITE_ACTIONS.has(action);
}

/** One cache shared by the whole process (JwtStrategy reads it, PrismaService clears it). */
export const sessionUserCache = new SessionUserCache<unknown>(
  TTL_MS,
  process.env.NODE_ENV !== 'test'
);
