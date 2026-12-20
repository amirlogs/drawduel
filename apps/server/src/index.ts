import http from 'node:http';
import { createApp } from './app.js';
import { closeRedis } from './cache/redis.js';
import { env } from './config/env.js';
import { closeDatabase } from './db/index.js';
import { createSocketServer } from './socket/index.js';

const app = createApp();
const httpServer = http.createServer(app);
createSocketServer(httpServer);

httpServer.listen(env.PORT, env.HOST, () => {
  console.log(`DrawDuel server listening on http://${env.HOST}:${env.PORT}`);
  console.log(`Allowed CORS origins: ${env.corsOrigins.join(', ')}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down gracefully...`);
  httpServer.close(async () => {
    await Promise.all([closeDatabase(), closeRedis()]);
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
