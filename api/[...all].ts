import type { IncomingMessage, ServerResponse } from 'node:http';
import { app, ensureAppReady } from '../server.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  await ensureAppReady();
  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
