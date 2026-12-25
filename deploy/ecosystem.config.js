/**
 * PM2 process file (Tasks 68-69). From the repository root on the server:
 *   pm2 start deploy/ecosystem.config.js && pm2 save
 *
 * - API: defaults to 1 fork instance for a 1-vCPU VPS (avoids CPU thrashing with PostgreSQL
 *   and keeps sessionUserCache + in-memory rate-limit state unified). Override with API_INSTANCES=2
 *   on 2+ vCPU servers.
 * - Web: Next.js standalone server, 1 instance (unused when web is hosted on Vercel)
 */
const path = require('path');

const root = path.resolve(__dirname, '..');
const apiInstances = Math.max(1, Number(process.env.API_INSTANCES) || 1);

module.exports = {
  apps: [
    {
      name: 'taxbros-api',
      cwd: path.join(root, 'apps/api'),
      script: 'dist/main.js',
      instances: apiInstances,
      exec_mode: apiInstances > 1 ? 'cluster' : 'fork',
      env: { NODE_ENV: 'production' }, // everything else comes from apps/api/.env
      max_memory_restart: '512M',
      kill_timeout: 10000,
      time: true,
    },
    {
      name: 'taxbros-web',
      cwd: path.join(root, 'apps/web/.next/standalone/apps/web'),
      script: 'server.js',
      instances: 1,
      exec_mode: 'fork',
      env: { NODE_ENV: 'production', PORT: '3000', HOSTNAME: '127.0.0.1' },
      max_memory_restart: '512M',
      time: true,
    },
  ],
};
