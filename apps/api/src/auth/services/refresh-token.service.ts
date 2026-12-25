import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { createHash, randomBytes } from 'crypto';

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // hourly

@Injectable()
export class RefreshTokenService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RefreshTokenService.name);
  private cleanupTimer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onModuleInit() {
    if (process.env.JEST_WORKER_ID || process.env.BACKGROUND_JOBS === 'off') return;
    this.cleanupTimer = setInterval(() => {
      void this.cleanupExpiredTokens().catch((err) =>
        this.logger.warn(`Expired refresh token cleanup failed: ${(err as Error).message}`)
      );
    }, CLEANUP_INTERVAL_MS);
    this.cleanupTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  /**
   * Hash a high-entropy refresh token with SHA-256 before storing or querying.
   * SHA-256 is fast (no event-loop stall) and avoids bcrypt's 72-byte truncation limit.
   */
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  /**
   * Generate a secure random refresh token
   * @returns 64-character hexadecimal token
   */
  generateSecureToken(): string {
    // Generate 32 random bytes and convert to hex (64 characters)
    return randomBytes(32).toString('hex');
  }

  /**
   * Calculate expiry date for refresh token (7 days from now)
   * @returns Date object representing expiry time
   */
  private calculateExpiryDate(): Date {
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 7);
    return expiryDate;
  }

  /**
   * Create and store a new refresh token (hashed) in the database
   * @param userId User ID to associate with the token
   * @returns Created refresh token object with raw token string (for cookie) and expiry date
   */
  async createRefreshToken(userId: string): Promise<{ token: string; expiresAt: Date }> {
    const token = this.generateSecureToken();
    const expiresAt = this.calculateExpiryDate();

    await this.prisma.refreshToken.create({
      data: {
        token: this.hashToken(token),
        userId,
        expiresAt,
      },
    });

    return { token, expiresAt };
  }

  /**
   * Validate a refresh token (checks SHA-256 hash first, then legacy plaintext fallback
   * so active sessions are not logged out during rollout).
   * @param token Token string to validate
   * @returns User ID if token is valid, null if invalid or expired
   */
  async validateRefreshToken(token: string): Promise<string | null> {
    const hashed = this.hashToken(token);
    let refreshToken = await this.prisma.refreshToken.findUnique({
      where: { token: hashed },
    });

    if (!refreshToken) {
      refreshToken = await this.prisma.refreshToken.findUnique({
        where: { token },
      });
    }

    if (!refreshToken) {
      return null;
    }

    // Check if token has expired
    if (refreshToken.expiresAt < new Date()) {
      await this.prisma.refreshToken.deleteMany({
        where: { id: refreshToken.id },
      });
      return null;
    }

    return refreshToken.userId;
  }

  /**
   * Invalidate a refresh token (used for logout). Deletes either hashed or legacy plaintext row.
   * @param token Token string to invalidate
   * @returns True if a token was deleted, false if not found
   */
  async invalidateRefreshToken(token: string): Promise<boolean> {
    const hashed = this.hashToken(token);
    const result = await this.prisma.refreshToken.deleteMany({
      where: { token: { in: [hashed, token] } },
    });
    return result.count > 0;
  }

  /**
   * Invalidate all refresh tokens for a user (used for security actions)
   * @param userId User ID whose tokens should be invalidated
   * @returns Number of tokens deleted
   */
  async invalidateAllUserTokens(userId: string): Promise<number> {
    const result = await this.prisma.refreshToken.deleteMany({
      where: { userId },
    });
    return result.count;
  }

  /**
   * Atomically rotate refresh token: invalidate old token and create new one in a transaction.
   * @param oldToken Token to invalidate
   * @param userId User ID for the new token
   * @returns New refresh token object
   */
  async rotateRefreshToken(
    oldToken: string,
    userId: string
  ): Promise<{ token: string; expiresAt: Date }> {
    const oldHashed = this.hashToken(oldToken);
    const newToken = this.generateSecureToken();
    const expiresAt = this.calculateExpiryDate();

    await this.prisma.$transaction([
      this.prisma.refreshToken.deleteMany({
        where: { token: { in: [oldHashed, oldToken] } },
      }),
      this.prisma.refreshToken.create({
        data: {
          token: this.hashToken(newToken),
          userId,
          expiresAt,
        },
      }),
    ]);

    return { token: newToken, expiresAt };
  }

  /**
   * Clean up expired tokens (runs hourly in background)
   * @returns Number of tokens deleted
   */
  async cleanupExpiredTokens(): Promise<number> {
    const result = await this.prisma.refreshToken.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });
    return result.count;
  }
}
