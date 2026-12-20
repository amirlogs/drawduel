import { describe, expect, it } from 'vitest';
import {
  DrawStrokePayloadSchema,
  JoinMatchPayloadSchema,
  LoginSchema,
  RegisterSchema,
} from '../schemas.js';

describe('shared schemas', () => {
  it('validates a valid registration payload', () => {
    const result = RegisterSchema.safeParse({
      username: 'alice_draw',
      email: 'Alice@Example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('alice@example.com');
    }
  });

  it('rejects mismatched password confirmation', () => {
    const result = RegisterSchema.safeParse({
      username: 'alice_draw',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'DifferentPassword!',
    });

    expect(result.success).toBe(false);
  });

  it('rejects unsafe characters in username', () => {
    const result = RegisterSchema.safeParse({
      username: '<script>alert(1)</script>',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    expect(result.success).toBe(false);
  });

  it('validates login payload', () => {
    const result = LoginSchema.safeParse({
      email: 'user@example.com',
      password: 'Password123!',
    });

    expect(result.success).toBe(true);
  });

  it('validates a valid join match payload', () => {
    const result = JoinMatchPayloadSchema.safeParse({
      matchCode: 'DUEL01',
      role: 'player_a',
      displayName: 'Alice',
    });

    expect(result.success).toBe(true);
  });

  it('rejects lowercase or invalid match codes', () => {
    const result = JoinMatchPayloadSchema.safeParse({
      matchCode: 'duel-1',
      role: 'host',
      displayName: 'Host',
    });

    expect(result.success).toBe(false);
  });

  it('validates normalized stroke coordinates', () => {
    const result = DrawStrokePayloadSchema.safeParse({
      matchCode: 'DUEL01',
      color: '#112233',
      brushSize: 8,
      points: [
        { x: 0.1, y: 0.2 },
        { x: 0.5, y: 0.6 },
      ],
    });

    expect(result.success).toBe(true);
  });
});
