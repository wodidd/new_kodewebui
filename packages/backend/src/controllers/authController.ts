import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/jwtAuth';
import { authService } from '../services/authService';
import { OAuthProvider } from '@kodewebui/shared';

export class AuthController {

  // GitHub OAuth login endpoint
  static async githubLogin(req: Request, res: Response): Promise<void> {
    try {
      const { code } = req.body;

      if (!code) {
        res.status(400).json({
          success: false,
          error: 'Authorization code required'
        });
        return;
      }

      // In a real implementation, exchange code for access token from GitHub
      // For demo purposes, we'll simulate the OAuth response
      const simulatedOAuthData = {
        githubId: code, // Use code as fake ID for demo
        email: req.body.email || `user_${Date.now()}@github.com`,
        username: req.body.username || `github_user_${Date.now()}`,
        deviceInfo: req.body.deviceInfo,
        networkInfo: req.body.networkInfo
      };

      const result = await authService.githubLogin(simulatedOAuthData);

      if (result.success && result.tokens) {
        res.json(result);
      } else {
        res.status(401).json(result);
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Login failed'
      });
    }
  }

  // Logout endpoint
  static async logout(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (req.user) {
        const success = await authService.logout(req.user.id);
        res.json({
          success,
          message: 'Logged out successfully'
        });
      } else {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Logout failed'
      });
    }
  }

  // Get current user endpoint
  static async getCurrentUser(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (req.user) {
        const user = await authService.getUser(req.user.id);
        if (user) {
          res.json({
            success: true,
            user
          });
        } else {
          res.status(404).json({
            success: false,
            error: 'User not found'
          });
        }
      } else {
        res.status(401).json({
          success: false,
          error: 'Not authenticated'
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to get user'
      });
    }
  }

  // Refresh token endpoint
  static async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        res.status(400).json({
          success: false,
          error: 'Refresh token required'
        });
        return;
      }

      const result = await authService.refreshToken(refreshToken);

      if (result.success) {
        res.json(result);
      } else {
        res.status(401).json(result);
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Token refresh failed'
      });
    }
  }

  // GitHub OAuth redirect (for OAuth flow)
  static githubOAuthUrl(req: Request, res: Response): void {
    const clientId = process.env.GITHUB_CLIENT_ID || 'demo_client_id';
    const redirectUri = process.env.GITHUB_REDIRECT_URI || 'http://localhost:4000/auth/github/callback';
    const scope = 'user:email,read:user';

    const githubUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${redirectUri}&scope=${scope}&response_type=code`;

    res.json({
      success: true,
      oauthUrl: githubUrl
    });
  }

  // OAuth callback handler (would be called by GitHub)
  static async githubOAuthCallback(req: Request, res: Response): Promise<void> {
    try {
      const { code } = req.query;

      if (!code || typeof code !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Authorization code missing'
        });
        return;
      }

      // Exchange code for tokens with GitHub (simulated)
      // In real implementation, make HTTP request to GitHub API

      // For demo, redirect to frontend with tokens
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/callback?code=${code}&provider=github`;

      res.redirect(redirectUrl);
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'OAuth callback failed'
      });
    }
  }
}