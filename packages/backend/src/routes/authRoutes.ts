import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { jwtAuth } from '../middleware/jwtAuth';
import { PermissionMiddleware } from '../middleware/permissions';
import { UserRole } from '@kodewebui/shared';

const router = Router();

// Public routes (no authentication required)
router.post('/github/login', AuthController.githubLogin);
router.post('/refresh', AuthController.refreshToken);
router.get('/github/url', AuthController.githubOAuthUrl);
router.get('/github/callback', AuthController.githubOAuthCallback);

// Protected routes (authentication required)
router.use(jwtAuth.authenticate);

router.post('/logout', AuthController.logout);
router.get('/me', AuthController.getCurrentUser);

// Admin only routes
router.get(
  '/users',
  PermissionMiddleware.requireRole([UserRole.ADMIN]),
  (req, res) => {
    // TODO: Implement user list for admin
    res.json({
      success: true,
      data: []
    });
  }
);

export default router;