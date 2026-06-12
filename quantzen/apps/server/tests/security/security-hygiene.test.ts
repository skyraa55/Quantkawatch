import { describe, expect, it } from 'vitest';
import { execSync } from 'child_process';

describe('security hygiene', () => {
  it('no console.log key leakage patterns', () => {
    try {
      const out = execSync(
        "rg -n \"console\\.(log|debug).*\\b(key|sharedSecret|ciphertext|signature)\\b\" ../../src --glob '!node_modules'",
        { cwd: __dirname, encoding: 'utf8' }
      );
      expect(out.trim().length).toBe(0);
    } catch (err) {
      const e = err as { status?: number; stdout?: Buffer | string };
      if (e.status === 1) {
        expect(true).toBe(true);
        return;
      }
      throw err;
    }
  });
});
