import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './jwtAuth';
import { UserRole, RolePermissions, PermissionCheck } from '@kodewebui/shared';

// Permission Check Middleware Factory
export class PermissionMiddleware {

  // Factory function to create permission-checking middleware
  static requirePermissions(requiredPermissions: string[]) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      if (req.user.role === UserRole.UNVERIFIED) {
        res.status(403).json({
          success: false,
          error: 'Account not verified'
        });
        return;
      }

      // Check if user has required permissions
      const hasPermission = this.hasPermission(req.user, requiredPermissions);

      if (!hasPermission) {
        res.status(403).json({
          success: false,
          error: 'Insufficient permissions'
        });
        return;
      }

      next();
    };
  }

  // Factory function for role-based access
  static requireRole(allowedRoles: UserRole[]) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      if (!allowedRoles.includes(req.user.role)) {
        res.status(403).json({
          success: false,
          error: 'Access denied for this role'
        });
        return;
      }

      next();
    };
  }

  // Check if user has specific permission
  private static hasPermission(user: any, requiredPermissions: string[]): boolean {
    // Get user permissions from role
    const userPermissions = (user.role && RolePermissions[user.role as UserRole]) || [];
    const userCustomPermissions = user.permissions || [];

    const allPermissions = [...userPermissions, ...userCustomPermissions];

    // Check if user has all required permissions
    return requiredPermissions.every(perm =>
      allPermissions.includes(perm)
    );
  }

  // Custom permission check function
  static customPermissionCheck(fn: PermissionCheck) {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      const allowed = fn(req.user, []);
      if (!allowed) {
        res.status(403).json({
          success: false,
          error: 'Permission denied by custom check'
        });
        return;
      }

      next();
    };
  }
}