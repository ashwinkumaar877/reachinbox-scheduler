import { Router } from 'express';
import passport from 'passport';
import { getMeHandler, logoutHandler } from './auth.controller';
import { requireAuth } from '../../middleware/auth.middleware';

const router = Router();

// Initiate Google OAuth
router.get('/google', passport.authenticate('google', {
  scope: ['profile', 'email'],
  session: true,
}));

// Google OAuth callback
router.get(
  '/google/callback',
  passport.authenticate('google', { failureRedirect: '/login?error=auth_failed', session: true }),
  (req, res) => {
    if (req.user && (req.user as any).id) {
      req.session.userId = (req.user as any).id;
    }
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    res.redirect(`${frontendUrl}/dashboard`);
  }
);

// Get current user
router.get('/me', requireAuth, getMeHandler);

// Logout
router.post('/logout', logoutHandler);

export default router;
