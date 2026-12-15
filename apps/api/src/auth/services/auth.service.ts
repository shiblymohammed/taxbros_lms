import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  NotFoundException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtTokenService, JwtPayload } from './jwt.service';
import { RefreshTokenService } from './refresh-token.service';
import * as bcrypt from 'bcrypt';
import {
  CHECK_HOLD_MS,
  FREE_ATTEMPTS,
  FailureState,
  afterWrongPassword,
  liveCount,
  secondsLeft,
  signInLimitOff,
  waitSeconds,
  waitText,
} from './sign-in-limit';

/** 429 with the seconds left, so the sign-in screen can count down */
function waitError(seconds: number): HttpException {
  return new HttpException(
    {
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      error: 'Too Many Requests',
      message: `Too many wrong passwords. Try again in ${waitText(seconds)}.`,
      retryAfterSeconds: seconds,
    },
    HttpStatus.TOO_MANY_REQUESTS
  );
}

/** 401 for a wrong email or password; attemptsLeft = wrong passwords left before the first wait */
function wrongPasswordError(failures: number): UnauthorizedException {
  return new UnauthorizedException({
    statusCode: HttpStatus.UNAUTHORIZED,
    error: 'Unauthorized',
    message: 'Invalid email or password',
    attemptsLeft: Math.max(0, FREE_ATTEMPTS - failures),
  });
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    role: string;
    mustChangePassword: boolean;
    /** Student profile id (null for staff and administrators) */
    studentId: string | null;
  };
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  /**
   * Wrong attempts for emails with no account, kept in memory so they wait exactly like real
   * accounts do (otherwise the limit would reveal which emails exist)
   */
  private readonly unknownEmailFailures = new Map<string, FailureState>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtTokenService: JwtTokenService,
    private readonly refreshTokenService: RefreshTokenService
  ) {}

  /**
   * Login method: validate credentials and generate tokens.
   * After FREE_ATTEMPTS wrong passwords in a row, each further one makes the account wait
   * longer (30 seconds up to 1 hour, see sign-in-limit.ts); a correct password resets it.
   * @param email User email
   * @param password User password (plain text)
   * @returns Login response with access token, refresh token, and user info
   * @throws UnauthorizedException if credentials are invalid
   * @throws HttpException (429) while the account has to wait after wrong passwords
   */
  async login(email: string, password: string): Promise<LoginResponse> {
    const limited = !signInLimitOff();
    // Find user by email (the profiles are not needed to sign in: one query, not three)
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Same answers as a wrong password, so it does not reveal which emails exist
      if (!limited) throw wrongPasswordError(0);
      throw this.unknownEmailAttempt(email, new Date());
    }

    // Check if account is active
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    const before: FailureState = { count: user.failedLoginAttempts, until: user.lockedUntil };
    if (limited) {
      const now = new Date();
      const wait = secondsLeft(user.lockedUntil, now);
      if (wait > 0) throw waitError(wait);
      // Hold the account while this password is checked, so parallel guesses wait their turn
      const held = await this.prisma.user.updateMany({
        where: { id: user.id, OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }] },
        data: { lockedUntil: new Date(now.getTime() + CHECK_HOLD_MS) },
      });
      if (held.count === 0) {
        const latest = await this.prisma.user.findUnique({
          where: { id: user.id },
          select: { lockedUntil: true },
        });
        throw waitError(Math.max(1, secondsLeft(latest?.lockedUntil ?? null, new Date())));
      }
    }

    // Verify password using bcrypt
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      if (!limited) throw wrongPasswordError(0);
      const next = afterWrongPassword(before, new Date());
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: next.count, lockedUntil: next.until },
      });
      const wait = waitSeconds(next.count);
      throw wait > 0 ? waitError(wait) : wrongPasswordError(next.count);
    }


    // Create JWT payload
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    // Generate access token (15 minutes)
    const accessToken = this.jwtTokenService.generateAccessToken(payload);

    // Update last login time and start the wrong-password count again, and store the refresh
    // token (7 days); independent writes, so they run together (one round trip, not two)
    // The student profile id is read at the same time: the app needs it for its first screen
    const [, { token: refreshToken }, studentProfile] = await Promise.all([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      this.refreshTokenService.createRefreshToken(user.id),
      user.role === 'STUDENT'
        ? this.prisma.student.findUnique({ where: { userId: user.id }, select: { id: true } })
        : Promise.resolve(null),
    ]);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
        studentId: studentProfile?.id ?? null,
      },
    };
  }

  /** A sign-in with an email that has no account: counted and answered like a wrong password */
  private unknownEmailAttempt(email: string, now: Date): HttpException {
    const key = email.trim().toLowerCase();
    const state = this.unknownEmailFailures.get(key) ?? { count: 0, until: null };
    const wait = secondsLeft(state.until, now);
    if (wait > 0) return waitError(wait);
    const next = afterWrongPassword(state, now);
    this.unknownEmailFailures.set(key, next);
    if (this.unknownEmailFailures.size > 10_000) {
      for (const [k, v] of this.unknownEmailFailures) {
        if (liveCount(v, now) === 0 || secondsLeft(v.until, now) === 0) {
          this.unknownEmailFailures.delete(k);
        }
      }
    }
    const nextWait = waitSeconds(next.count);
    return nextWait > 0 ? waitError(nextWait) : wrongPasswordError(next.count);
  }

  /**
   * Refresh method: validate refresh token and rotate tokens
   * @param refreshToken Current refresh token
   * @returns New access token and refresh token
   * @throws UnauthorizedException if refresh token is invalid or expired
   */
  async refresh(refreshToken: string): Promise<RefreshResponse> {
    // Validate refresh token and get user ID
    const userId = await this.refreshTokenService.validateRefreshToken(refreshToken);

    if (!userId) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Get user from database
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Check if account is still active
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    // Create JWT payload
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    // Generate new access token
    const accessToken = this.jwtTokenService.generateAccessToken(payload);

    // Rotate refresh token (invalidate old, create new)
    const { token: newRefreshToken } = await this.refreshTokenService.rotateRefreshToken(
      refreshToken,
      user.id
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  /**
   * Logout method: invalidate refresh token
   * @param refreshToken Refresh token to invalidate
   * @returns Success boolean
   */
  async logout(refreshToken: string): Promise<{ success: boolean; message: string }> {
    if (!refreshToken) {
      return { success: false, message: 'No refresh token provided' };
    }

    const invalidated = await this.refreshTokenService.invalidateRefreshToken(refreshToken);

    if (invalidated) {
      return { success: true, message: 'Logged out successfully' };
    } else {
      return { success: false, message: 'Token not found or already invalidated' };
    }
  }

  /**
   * Validate user credentials (used by Passport local strategy)
   * @param email User email
   * @param password User password
   * @returns User object if credentials are valid, null otherwise
   */
  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      return null;
    }

    if (user.status !== 'ACTIVE') {
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...result } = user;
    return result;
  }

  /**
   * Change user password
   * @param userId User ID
   * @param currentPassword Current password for verification
   * @param newPassword New password
   * @throws UnauthorizedException if current password is invalid
   * @throws NotFoundException if user not found
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // R36.1: verify the current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      throw new BadRequestException('The new password must be different from the current one');
    }

    // R36.6: bcrypt with 12 salt rounds
    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: newPasswordHash,
        mustChangePassword: false,
      },
    });

    // R36.5: sign out every other session, then start a fresh one for this device
    await this.refreshTokenService.invalidateAllUserTokens(userId);
    const accessToken = this.jwtTokenService.generateAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    const { token: refreshToken } = await this.refreshTokenService.createRefreshToken(user.id);

    return { accessToken, refreshToken };
  }
}
