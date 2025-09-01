import bcrypt from 'bcrypt';
import { jwtAuth } from '../middleware/jwtAuth';
import { UserModel, UserDocument } from '../models/user.model';
import { User, UserRole, AuthTokens, AuthResponse } from '@kodewebui/shared';
import { ZeroTrustSecurityModel } from './zeroTrust';

export class AuthService {
  private zeroTrust: ZeroTrustSecurityModel;

  constructor() {
    this.zeroTrust = new ZeroTrustSecurityModel();
  }

  // GitHub OAuth login/registration
  async githubLogin(oauthData: {
    githubId: string;
    email: string;
    username: string;
    deviceInfo?: any;
    networkInfo?: any;
  }): Promise<AuthResponse> {
    try {
      // Check zero trust security
      const zeroTrustResult = await this.zeroTrust.preAuthCheck({
        oauthId: oauthData.githubId,
        deviceInfo: oauthData.deviceInfo,
        networkInfo: oauthData.networkInfo
      });

      if (!zeroTrustResult.allow) {
        return {
          success: false,
          error: zeroTrustResult.reason || 'Security check failed'
        };
      }

      // Find or create user
      let user = await UserModel.findByOAuth('github', oauthData.githubId);

      if (!user) {
        user = await UserModel.create({
          email: oauthData.email,
          username: oauthData.username,
          role: UserRole.USER,
          permissions: [],
          isVerified: true,
          oauthProvider: 'github',
          oauthId: oauthData.githubId
        });
      }

      // Generate tokens
      const tokens = this.generateTokens(this.convertToUser(user));

      // Update last activity
      await UserModel.updateById(user._id.toString(), { lastActivity: new Date() });

      return {
        success: true,
        user: this.convertToUser(user),
        tokens
      };
    } catch (error) {
      return {
        success: false,
        error: 'Authentication failed'
      };
    }
  }

  // Refresh token
  async refreshToken(refreshToken: string): Promise<AuthResponse> {
    try {
      const payload = jwtAuth.verifyRefreshToken(refreshToken);

      if (!payload || !payload.userId) {
        return {
          success: false,
          error: 'Invalid refresh token'
        };
      }

      const user = await UserModel.findById(payload.userId);

      if (!user) {
        return {
          success: false,
          error: 'User not found'
        };
      }

      const tokens = this.generateTokens(this.convertToUser(user));

      return {
        success: true,
        user: this.convertToUser(user),
        tokens
      };
    } catch (error) {
      return {
        success: false,
        error: 'Token refresh failed'
      };
    }
  }

  // Logout
  async logout(userId: string): Promise<Boolean> {
    // In a real implementation, you might blacklist the token
    // For now, we'll just update the last activity
    await UserModel.updateById(userId, { lastActivity: new Date() });
    return true;
  }

  // Get user by ID
  async getUser(userId: string): Promise<User | null> {
    const userDoc = await UserModel.findById(userId);
    return userDoc ? this.convertToUser(userDoc) : null;
  }

  // Password hashing
  private async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return bcrypt.hash(password, saltRounds);
  }

  // Verify password
  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  // Generate tokens
  private generateTokens(user: User): AuthTokens {
    const payload = {
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      permissions: user.permissions
    };

    const accessToken = jwtAuth.generateToken(payload);
    const refreshToken = jwtAuth.generateRefreshToken(payload);

    return {
      accessToken,
      refreshToken,
      expiresIn: 86400, // 24 hours
      tokenType: 'Bearer'
    };
  }

  // Convert database document to user object
  private convertToUser(userDoc: UserDocument): User {
    return {
      id: userDoc._id.toString(),
      username: userDoc.username,
      email: userDoc.email,
      role: userDoc.role,
      permissions: userDoc.permissions,
      isVerified: userDoc.isVerified,
      lastActivity: userDoc.lastActivity.toISOString(),
      createdAt: userDoc.createdAt.toISOString(),
      updatedAt: userDoc.updatedAt.toISOString()
    };
  }
}

export const authService = new AuthService();