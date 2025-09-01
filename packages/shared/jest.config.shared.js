/**
 * Shared Jest configuration for all packages
 * This config provides common testing setup and utilities
 */

const config = {
  // Test environment
  testEnvironment: 'node',
  testTimeout: 15000,

  // Test discovery
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.test.(js|jsx|ts|tsx)',
    '<rootDir>/src/**/?(*.)+(spec|test).(js|jsx|ts|tsx)'
  ],
  testPathIgnorePatterns: ['/node_modules/', '/dist/', '/.cache/'],

  // Module resolution
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@shared/(.*)$': '<rootDir>/../shared/src/$1',
    '^@backend/(.*)$': '<rootDir>/../backend/src/$1',
    '^@frontend/(.*)$': '<rootDir>/../frontend/src/$1'
  },

  // Transform and compilation
  transform: {
    '^.+\\.(ts|tsx)$': ['ts-jest', {
      tsconfig: '<rootDir>/tsconfig.json',
      isolatedModules: true
    }],
    '^.+\\.(js|jsx)$': ['babel-jest', {
      presets: [
        ['@babel/preset-env', { targets: { node: '18' } }],
        '@babel/preset-typescript'
      ]
    }]
  },

  // Coverage configuration
  collectCoverageFrom: [
    'src/**/*.{ts,tsx,js,jsx}',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
    '!src/**/__mocks__/**',
    '!src/**/test/**',
    '!src/**/*.test.{ts,tsx,js,jsx}',
    '!src/**/*.spec.{ts,tsx,js,jsx}',
    '!src/index.ts' // Entry point exports only
  ],
  coverageDirectory: '<rootDir>/coverage',
  coverageReporters: [
    'text',
    'lcov',
    'html',
    'cobertura'
  ],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 75,
      lines: 75,
      statements: 75
    }
  },

  // Test setup and teardown
  setupFilesAfterEnv: ['<rootDir>/src/test/setupTests.ts'],
  globalSetup: '<rootDir>/src/test/globalSetup.ts',
  globalTeardown: '<rootDir>/src/test/globalTeardown.ts',

  // Mocks and external dependencies
  modulePathIgnorePatterns: [
    '<rootDir>/dist/',
    '<rootDir>/.cache/'
  ],

  // Test reporting
  reporters: [
    'default',
    ['jest-junit', {
      outputDirectory: '<rootDir>/test-results',
      outputName: 'junit.xml',
      classNameTemplate: '{classname}',
      titleTemplate: '{title}',
      ancestorSeparator: ' › ',
      usePathForSuiteName: true
    }],
    ['jest-html-reporter', {
      pageTitle: 'KodeWebUI Test Report',
      outputPath: '<rootDir>/test-results/test-report.html',
      includeFailureMsg: true,
      includeStackTrace: true,
      includeConsoleLog: true
    }]
  ],

  // Watch mode configuration
  watchPathIgnorePatterns: [
    '<rootDir>/node_modules/',
    '<rootDir>/dist/',
    '<rootDir>/test-results/',
    '<rootDir>/coverage/'
  ],

  // Error handling
  bail: false,
  verbose: true,

  // Performance optimization
  maxWorkers: '50%',
  cache: true,

  // Custom matchers and utilities
  snapshotSerializers: [
    // Add custom snapshot serializers here if needed
  ]
};

module.exports = config;