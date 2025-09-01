import { Request, Response, NextFunction } from 'express';
import jwt, { VerifyErrors, Secret } from 'jsonwebtoken';
import { User, JWTPayload } from '@kodewebui/shared';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

// JWT Authentication Middleware
export class JWTAuthMiddleware {
  private secretKey: Secret;
  private expiresIn: string;

  constructor(secretKey: string, expiresIn: string = '24h') {
    this.secretKey = secretKey as Secret;
    this.expiresIn = expiresIn;
  }

  // Verify JWT token and attach user to request
  authenticate = (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const token = this.extractToken(req);

    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Access token required'
      });
      return;
    }

    jwt.verify(token, this.secretKey, (err: VerifyErrors | null, payload: any) => {
      if (err) {
        const status = err.name === 'TokenExpiredError' ? 401 : 403;
        const message = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';

        res.status(status).json({
          success: false,
          error: message
        });
        return;
      }

      req.user = payload as User;
      next();
    });
  };

  // Extract token from Authorization header
  private extractToken(req: Request): string | null {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  // Generate JWT token for user
  generateToken(payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
    return (jwt.sign as any)(payload, this.secretKey, {
      expiresIn: this.expiresIn
    });
  }

  // Generate refresh token
  generateRefreshToken(payload: Partial<JWTPayload>): string {
    return (jwt.sign as any)(payload, this.secretKey, {
      expiresIn: '7d'
    });
  }

  // Verify refresh token
  verifyRefreshToken(token: string): JWTPayload | null {
    try {
      return jwt.verify(token, this.secretKey) as JWTPayload;
    } catch {
      return null;
    }
  }
}

// Export singleton instance
export const jwtAuth = new JWTAuthMiddleware(
  process.env.JWT_SECRET || 'your-secret-key',
  process.env.JWT_EXPIRES_IN || '24h'
);