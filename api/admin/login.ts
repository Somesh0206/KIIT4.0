import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  createAdminToken,
  verifyAdminCredentials,
  verifyAdminRequest,
} from '../_lib/auth.js';

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const isAdmin = verifyAdminRequest(req);
    return res.status(isAdmin ? 200 : 401).json({
      ok: isAdmin,
      role: isAdmin ? 'admin' : 'guest',
    });
  }

  if (req.method === 'POST') {
    const body = (req.body ?? {}) as { username?: string; password?: string };
    const username = String(body.username || 'admin');
    const password = String(body.password || '');

    if (!verifyAdminCredentials(username, password)) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid admin username or password.',
      });
    }

    const { token, expiresAt } = createAdminToken(username.trim() || 'admin');
    return res.status(200).json({
      ok: true,
      token,
      expiresAt,
      adminUser: username.trim() || 'admin',
    });
  }

  return res.status(405).json({ ok: false, error: 'Method not allowed' });
}
