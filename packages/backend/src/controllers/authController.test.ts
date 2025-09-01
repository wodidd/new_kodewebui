import request from 'supertest';
import express from 'express';
import { AuthController } from './authController';
import { authService } from '../services/authService';

// Create a test app
const app = express();
app.use(express.json());

// Mock the authService
jest.mock('../services/authService', () => ({
  authService: {
    githubLogin: jest.fn(),
    logout: jest.fn(),
    getUser: jest.fn(),
    refreshToken: jest.fn(),
  },
}));

// Routes
app.post('/auth/github/login', AuthController.githubLogin);
app.post('/auth/logout', AuthController.logout);
app.get('/auth/user', AuthController.getCurrentUser);
app.post('/auth/refresh', AuthController.refreshToken);
app.get('/auth/github/url', AuthController.githubOAuthUrl);
app.get('/auth/github/callback', AuthController.githubOAuthCallback);

// Mock middleware
jest.mock('../middleware/jwtAuth', () => ({
  AuthenticatedRequest: jest.fn(),
}));

describe('AuthController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /auth/github/login', () => {
    test('should login with valid code', async () => {
      const mockResponse = {
        success: true,
        tokens: { accessToken: 'token', refreshToken: 'refresh' },
      };

      (authService.githubLogin as jest.Mock).mockResolvedValue(mockResponse);

      const response = await request(app)
        .post('/auth/github/login')
        .send({
          code: 'test-code',
          email: 'test@example.com',
          username: 'testuser',
          deviceInfo: {},
          networkInfo: {},
        });

      expect(response.status).toBe(200);
      expect(response.body).toEqual(mockResponse);
      expect(authService.githubLogin).toHaveBeenCalledWith(
        expect.objectContaining({
          githubId: 'test-code',
          email: 'test@example.com',
          username: 'testuser',
        })
      );
    });

    test('should return 400 for missing code', async () => {
      const response = await request(app)
        .post('/auth/github/login')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        success: false,
        error: 'Authorization code required',
      });
    });

    test('should handle service error', async () => {
      (authService.githubLogin as jest.Mock).mockResolvedValue({
        success: false,
        error: 'Invalid code',
      });

      const response = await request(app)
        .post('/auth/github/login')
        .send({ code: 'invalid-code' });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    test('should handle service exception', async () => {
      (authService.githubLogin as jest.Mock).mockRejectedValue(new Error('Service error'));

      const response = await request(app)
        .post('/auth/github/login')
        .send({ code: 'test-code' });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        error: 'Login failed',
      });
    });
  });
});

// const mockUser = { id: '1', email: 'test@example.com' };
// const mockRequest = {
//   user: mockUser,
// } as AuthenticatedRequest;

// // Mock the middleware manually for the requests that use it
// const mockAuthMiddleware = jest.fn((req, res, next) => {
//   (req as AuthenticatedRequest).user = mockUser;
//   next();
// });

// app.use('/protected', mockAuthMiddleware);

// describe('AuthController - Protected Routes', () => {
//   beforeEach(() => {
//     jest.clearAllMocks();
//   });
//
//   describe('POST /auth/logout', () => {
//     test('should logout with user', async () => {
//       (authService.logout as jest.Mock).mockResolvedValue(true);
//
//       const response = await request(app)
//         .post('/auth/logout')
//         .set('Authorization', 'Bearer token');
//
//       expect(response.status).toBe(200);
//       expect(response.body).toEqual({
//         success: true,
//         message: 'Logged out successfully',
//       });
//       expect(authService.logout).toHaveBeenCalledWith('1');
//     });
//
//     test('should handle logout without user', async () => {
//       const response = await request(app)
//         .post('/auth/logout');
//
//       expect(response.status).toBe(401);
//       expect(response.body).toEqual({
//         success: false,
//         error: 'Not authenticated',
//       });
//     });
//   });
//
//   describe('GET /auth/user', () => {
//     test('should return current user', async () => {
//       (authService.getUser as jest.Mock).mockResolvedValue(mockUser);
//
//       const response = await request(app)
//         .get('/auth/user')
//         .set('Authorization', 'Bearer token');
//
//       expect(response.status).toBe(200);
//       expect(response.body).toEqual({
//         success: true,
//         user: mockUser,
//       });
//       expect(authService.getUser).toHaveBeenCalledWith('1');
//     });
//
//     test('should return 404 for not found user', async () => {
//       (authService.getUser as jest.Mock).mockResolvedValue(null);
//
//       const response = await request(app)
//         .get('/auth/user')
//         .set('Authorization', 'Bearer token');
//
//       expect(response.status).toBe(404);
//       expect(response.body).toEqual({
//         success: false,
//         error: 'User not found',
//       });
//     });
//
//     test('should handle get user exception', async () => {
//       (authService.getUser as jest.Mock).mockRejectedValue(new Error('Service error'));
//
//       const response = await request(app)
//         .get('/auth/user')
//         .set('Authorization', 'Bearer token');
//
//       expect(response.status).toBe(500);
//       expect(response.body).toEqual({
//         success: false,
//         error: 'Failed to get user',
//       });
//     });
//   });
// });
//
// describe('AuthController - Utility Routes', () => {
//   test('should return GitHub OAuth URL', async () => {
//     const response = await request(app)
//       .get('/auth/github/url');
//
//     expect(response.status).toBe(200);
//     expect(response.body.success).toBe(true);
//     expect(response.body.oauthUrl).toContain('github.com/login/oauth');
//   });
//
//   test('should handle GitHub OAuth callback', async () => {
//     const response = await request(app)
//       .get('/auth/github/callback')
//       .query({ code: 'test-code' });
//
//     expect(response.status).toBe(302); // redirect
//     expect(response.headers.location).toContain('code=test-code');
//   });
//
//   test('should handle OAuth callback without code', async () => {
//     const response = await request(app)
//       .get('/auth/github/callback');
//
//     expect(response.status).toBe(400);
//     expect(response.body).toEqual({
//       success: false,
//       error: 'Authorization code missing',
//     });
//   });
// });