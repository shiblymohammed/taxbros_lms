import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtTokenService } from './jwt.service';
import { RefreshTokenService } from './refresh-token.service';

/**
 * AuthService unit tests (R2, R36, R37).
 * Sign-in limit: 3 wrong passwords are free, then waits of 30 s, 1, 2, 5, 15, 30 min and 1 h.
 */
describe('AuthService', () => {
  let service: AuthService;

  const mockUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    passwordHash: '',
    role: 'STUDENT' as const,
    status: 'ACTIVE' as const,
    mustChangePassword: false,
    studentProfile: null,
    staffProfile: null,
  };

  /** The stored user row: updates change it, like the database would */
  let row: typeof mockUser & {
    failedLoginAttempts: number;
    lockedUntil: Date | null;
    lastLoginAt?: Date;
  };

  const prisma = {
    user: {
      findUnique: jest.fn(async ({ where }: any) =>
        where.email && where.email !== row.email ? null : { ...row }
      ),
      update: jest.fn(async ({ data }: any) => Object.assign(row, data)),
      updateMany: jest.fn(async ({ where, data }: any) => {
        const free = row.lockedUntil === null || row.lockedUntil <= where.OR[1].lockedUntil.lte;
        if (free) Object.assign(row, data);
        return { count: free ? 1 : 0 };
      }),
    },
    student: {
      findUnique: jest.fn(async () => ({ id: 'test-student-id' })),
    },
  };
  const jwt = { generateAccessToken: jest.fn().mockReturnValue('mock-access-token') };
  const refreshTokens = {
    createRefreshToken: jest.fn().mockResolvedValue({ token: 'mock-refresh-token' }),
    invalidateAllUserTokens: jest.fn().mockResolvedValue(1),
    validateRefreshToken: jest.fn(),
    rotateRefreshToken: jest.fn(),
    invalidateRefreshToken: jest.fn(),
  };

  let clock = Date.parse('2026-12-07T09:00:00Z');
  const advance = (seconds: number) => {
    clock += seconds * 1000;
    jest.setSystemTime(clock);
  };

  beforeAll(async () => {
    mockUser.passwordHash = await bcrypt.hash('correctPassword', 4);
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useFakeTimers({
      doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'],
    });
    advance(0);
    row = { ...mockUser, failedLoginAttempts: 0, lockedUntil: null };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtTokenService, useValue: jwt },
        { provide: RefreshTokenService, useValue: refreshTokens },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  afterEach(() => {
    jest.useRealTimers();
    delete process.env.LOGIN_LOCKOUT;
  });

  /** The error a sign-in gives: status, message and extra fields */
  async function attempt(password: string, email = mockUser.email): Promise<Record<string, any>> {
    const err = await service.login(email, password).then(
      () => null,
      (e) => e
    );
    if (!err) return { status: 200 };
    return { status: err.getStatus(), ...(err.getResponse() as Record<string, any>) };
  }

  async function failLogin(times: number) {
    for (let i = 0; i < times; i++) await attempt('wrong');
  }

  describe('login', () => {
    it('returns tokens and the user, records the login time and clears earlier wrong passwords', async () => {
      await failLogin(2);
      const result = await service.login(mockUser.email, 'correctPassword');

      expect(result).toMatchObject({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        user: {
          id: mockUser.id,
          email: mockUser.email,
          role: 'STUDENT',
          mustChangePassword: false,
          studentId: 'test-student-id',
        },
      });
      expect(prisma.user.update).toHaveBeenLastCalledWith({
        where: { id: mockUser.id },
        data: { lastLoginAt: expect.any(Date), failedLoginAttempts: 0, lockedUntil: null },
      });
      expect(row.failedLoginAttempts).toBe(0);
    });

    it('allows 3 wrong passwords, saying how many are left, then makes the account wait 30 seconds', async () => {
      expect(await attempt('wrong')).toMatchObject({
        status: 401,
        message: 'Invalid email or password',
        attemptsLeft: 2,
      });
      expect(await attempt('wrong')).toMatchObject({ status: 401, attemptsLeft: 1 });
      expect(await attempt('wrong')).toMatchObject({ status: 401, attemptsLeft: 0 });
      expect(await attempt('wrong')).toMatchObject({
        status: 429,
        message: 'Too many wrong passwords. Try again in 30 seconds.',
        retryAfterSeconds: 30,
      });
    });

    it('refuses even the right password during the wait, without checking it', async () => {
      await failLogin(4);
      advance(10);
      expect(await attempt('correctPassword')).toMatchObject({
        status: 429,
        retryAfterSeconds: 20,
      });
      expect(row.failedLoginAttempts).toBe(4);
      advance(20);
      expect(await attempt('correctPassword')).toEqual({ status: 200 });
    });

    it('makes each further wrong password wait longer, up to an hour', async () => {
      await failLogin(3);
      const waits: number[] = [];
      for (let i = 0; i < 8; i++) {
        const r = await attempt('wrong');
        waits.push(r.retryAfterSeconds);
        advance(r.retryAfterSeconds);
      }
      expect(waits).toEqual([30, 60, 120, 300, 900, 1800, 3600, 3600]);
    });

    it('forgets wrong passwords after a day without another one', async () => {
      await failLogin(3);
      advance(25 * 3600);
      expect(await attempt('wrong')).toMatchObject({ status: 401, attemptsLeft: 2 });
    });

    it('lets only one of two sign-ins at the same moment check its password', async () => {
      const [a, b] = await Promise.all([attempt('wrong'), attempt('wrong')]);
      expect([a.status, b.status].sort()).toEqual([401, 429]);
      expect(row.failedLoginAttempts).toBe(1);
    });

    it('answers unknown emails exactly like a wrong password, waits included', async () => {
      const nobody = 'nobody@example.com';
      expect(await attempt('x', nobody)).toMatchObject({
        status: 401,
        message: 'Invalid email or password',
        attemptsLeft: 2,
      });
      await attempt('x', nobody);
      await attempt('x', nobody);
      expect(await attempt('x', 'NOBODY@example.com')).toMatchObject({
        status: 429,
        retryAfterSeconds: 30,
      });
    });

    it('never waits when LOGIN_LOCKOUT=off', async () => {
      process.env.LOGIN_LOCKOUT = 'off';
      await failLogin(10);
      expect(await attempt('correctPassword')).toEqual({ status: 200 });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('rejects inactive accounts (R1.8)', async () => {
      row = { ...row, status: 'INACTIVE' as any };
      await expect(service.login(mockUser.email, 'correctPassword')).rejects.toThrow(
        UnauthorizedException
      );
    });
  });

  describe('changePassword (R36)', () => {
    it('stores a new 12-round hash, clears the flag, revokes sessions and issues new tokens', async () => {
      const result = await service.changePassword(mockUser.id, 'correctPassword', 'N3w#Password');

      const data = prisma.user.update.mock.calls[0][0].data;
      expect(bcrypt.getRounds(data.passwordHash)).toBe(12);
      expect(data.mustChangePassword).toBe(false);
      expect(refreshTokens.invalidateAllUserTokens).toHaveBeenCalledWith(mockUser.id);
      expect(result).toEqual({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
      });
    });

    it('rejects a wrong current password without changing anything', async () => {
      await expect(service.changePassword(mockUser.id, 'wrong', 'N3w#Password')).rejects.toThrow(
        BadRequestException
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(refreshTokens.invalidateAllUserTokens).not.toHaveBeenCalled();
    });

    it('throws NotFound for an unknown user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.changePassword('missing', 'a', 'N3w#Password')).rejects.toThrow(
        NotFoundException
      );
    });
  });
});
