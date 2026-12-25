import { Controller, Get, INestApplication, Post } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AppThrottlerGuard } from './app-throttler.guard';
import { buildThrottlers } from './throttler.config';

@Controller()
class TestController {
  @Get('ping')
  ping() {
    return { ok: true };
  }

  @Post('auth/login')
  login() {
    return { ok: true };
  }
}

async function makeApp(
  env: Record<string, string>
): Promise<{ app: INestApplication; jwt: JwtService }> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      JwtModule.register({ secret: 'test-secret' }),
      ThrottlerModule.forRoot(buildThrottlers(env as NodeJS.ProcessEnv)),
    ],
    controllers: [TestController],
    providers: [{ provide: APP_GUARD, useClass: AppThrottlerGuard }],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return { app, jwt: moduleRef.get(JwtService) };
}

describe('API rate limiting (Task 61, R38)', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  it('never limits sign-in attempts', async () => {
    ({ app } = await makeApp({}));
    const server = app.getHttpServer();
    for (let i = 0; i < 20; i++) {
      await request(server).post('/auth/login').expect(201);
    }
  });

  it('limits each authenticated user separately (R38.1)', async () => {
    let jwt: JwtService;
    ({ app, jwt } = await makeApp({ USER_RATE_LIMIT: '2', IP_RATE_LIMIT: '100' }));
    const server = app.getHttpServer();
    const alice = `Bearer ${jwt.sign({ sub: 'alice' })}`;
    const bob = `Bearer ${jwt.sign({ sub: 'bob' })}`;

    await request(server).get('/ping').set('Authorization', alice).expect(200);
    await request(server).get('/ping').set('Authorization', alice).expect(200);
    await request(server).get('/ping').set('Authorization', alice).expect(429);

    // Same IP, different user: still allowed
    await request(server).get('/ping').set('Authorization', bob).expect(200);
  });

  it("a forged token cannot spend another user's quota", async () => {
    let jwt: JwtService;
    ({ app, jwt } = await makeApp({ USER_RATE_LIMIT: '1', IP_RATE_LIMIT: '100' }));
    const server = app.getHttpServer();
    const forged = `Bearer ${new JwtService({ secret: 'wrong' }).sign({ sub: 'alice' })}`;
    const real = `Bearer ${jwt.sign({ sub: 'alice' })}`;

    // Forged token is bucketed by IP, not as "alice"
    await request(server).get('/ping').set('Authorization', forged).expect(200);
    await request(server).get('/ping').set('Authorization', real).expect(200);
  });

  it('enforces the per-IP limit for unauthenticated requests (R38.2)', async () => {
    ({ app } = await makeApp({ IP_RATE_LIMIT: '3', USER_RATE_LIMIT: '100' }));
    const server = app.getHttpServer();
    for (let i = 0; i < 3; i++) await request(server).get('/ping').expect(200);
    await request(server).get('/ping').expect(429);
  });

  it('does not let 50 authenticated users behind one office IP hit the per-IP limit', async () => {
    let jwt: JwtService;
    ({ app, jwt } = await makeApp({ IP_RATE_LIMIT: '5', USER_RATE_LIMIT: '10' }));
    const server = app.getHttpServer();

    for (let i = 0; i < 50; i++) {
      const token = `Bearer ${jwt.sign({ sub: `user-${i}` })}`;
      await request(server).get('/ping').set('Authorization', token).expect(200);
    }
  });
});
