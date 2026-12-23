import { describe, expect, it } from 'vitest';
import {
  DrawStrokePayloadSchema,
  JoinRoomSocketSchema,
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

  it('validates a valid join room socket payload', () => {
    const result = JoinRoomSocketSchema.safeParse({
      roomCode: 'dd8492',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.roomCode).toBe('DD8492');
    }
  });

  it('rejects invalid room codes', () => {
    const result = JoinRoomSocketSchema.safeParse({
      roomCode: 'duel-1!',
    });

    expect(result.success).toBe(false);
  });

  it('validates normalized stroke coordinates and tools', () => {
    const result = DrawStrokePayloadSchema.safeParse({
      roomCode: 'DD8492',
      strokeId: 'stroke-1',
      tool: 'arrow',
      color: '#112233',
      brushSize: 8,
      opacity: 0.75,
      points: [
        { x: 0.1, y: 0.2 },
        { x: 0.5, y: 0.6 },
      ],
    });

    expect(result.success).toBe(true);
  });
});
