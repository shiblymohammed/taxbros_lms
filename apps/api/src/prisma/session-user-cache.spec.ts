import { SessionUserCache, touchesSession } from './session-user-cache';

describe('SessionUserCache', () => {
  it('shares one load between parallel lookups and reuses it until it expires', async () => {
    let now = 1_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    const cache = new SessionUserCache<string>(15_000);
    const load = jest.fn(async () => 'row');

    await Promise.all([cache.get('u1', load), cache.get('u1', load), cache.get('u1', load)]);
    expect(load).toHaveBeenCalledTimes(1);

    now += 14_000;
    await cache.get('u1', load);
    expect(load).toHaveBeenCalledTimes(1);

    now += 2_000;
    await cache.get('u1', load);
    expect(load).toHaveBeenCalledTimes(2);
    jest.restoreAllMocks();
  });

  it('loads again after clear()', async () => {
    const cache = new SessionUserCache<string>();
    const load = jest.fn(async () => 'row');
    await cache.get('u1', load);
    cache.clear();
    await cache.get('u1', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not keep a row whose load started before a clear()', async () => {
    const cache = new SessionUserCache<string>();
    let finish!: (v: string) => void;
    const first = cache.get('u1', () => new Promise<string>((r) => (finish = r)));
    cache.clear();
    finish('old');
    await expect(first).resolves.toBe('old');

    const load = jest.fn(async () => 'new');
    await expect(cache.get('u1', load)).resolves.toBe('new');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('never caches a missing user', async () => {
    const cache = new SessionUserCache<string>();
    const load = jest.fn(async () => undefined);
    await cache.get('u1', load);
    await cache.get('u1', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('always loads when turned off', async () => {
    const cache = new SessionUserCache<string>(15_000, false);
    const load = jest.fn(async () => 'row');
    await cache.get('u1', load);
    await cache.get('u1', load);
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe('touchesSession', () => {
  it('is true for writes to users, students and staff, and for raw SQL writes', () => {
    expect(touchesSession('User', 'update')).toBe(true);
    expect(touchesSession('Student', 'upsert')).toBe(true);
    expect(touchesSession('Staff', 'deleteMany')).toBe(true);
    expect(touchesSession(undefined, 'executeRaw')).toBe(true);
  });

  it('is false for reads and for other models', () => {
    expect(touchesSession('User', 'findUnique')).toBe(false);
    expect(touchesSession('Course', 'update')).toBe(false);
    expect(touchesSession('WorkTask', 'create')).toBe(false);
    expect(touchesSession('TaskEvent', 'create')).toBe(false);
    expect(touchesSession(undefined, 'queryRaw')).toBe(false);
  });
});
