import { randomBytes } from 'crypto';

export const randomRequestId = (): string => randomBytes(16).toString('hex');
