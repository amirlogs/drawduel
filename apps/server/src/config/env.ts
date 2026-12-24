import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(currentDir, '../../../../.env') });

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('0.0.0.0'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: z.string().min(1).default('http://localhost:5173,http://127.0.0.1:5173'),
  DATABASE_URL: z
    .string()
    .url()
    .default('postgresql://drawduel:drawduel_dev_password@localhost:5432/drawduel'),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  CACHE_DEFAULT_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  CACHE_MATCH_HISTORY_TTL_SECONDS: z.coerce.number().int().positive().default(30),
  OLLAMA_BASE_URL: z.string().url().default('http://localhost:11434'),
  OLLAMA_VISION_MODEL: z.string().min(1).default('llava:7b'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_FALLBACK_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
  AI_JUDGE_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),
  SESSION_COOKIE_NAME: z.string().min(1).default('drawduel_session'),
  CSRF_COOKIE_NAME: z.string().min(1).default('drawduel_csrf'),
  SESSION_TTL_HOURS: z.coerce.number().int().positive().default(24),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(10),
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  cookieSecure: parsed.data.COOKIE_SECURE ?? parsed.data.NODE_ENV === 'production',
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
