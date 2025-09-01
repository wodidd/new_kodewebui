#!/usr/bin/env node

/**
 * Complete Test Execution Script
 * Runs all test suites with proper isolation and comprehensive reporting
 */

const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logStep(step, message) {
  log(`${colors.blue}[${step}]${colors.reset} ${message}`);
}

function logSuccess(message) {
  log(`✓ ${message}`, colors.green);
}

function logError(message) {
  log(`✗ ${message}`, colors.red);
}

function logWarning(message) {
  log(`! ${message}`, colors.yellow);
}

async function runCommand(command, options = {}) {
  return new Promise((resolve, reject) => {
    try {
      const result = execSync(command, {
        encoding: 'utf8',
        stdio: options.silent ? 'pipe' : 'inherit',
        cwd: options.cwd || process.cwd(),
        env: { ...process.env, ...options.env }
      });
      resolve(result);
    } catch (error) {
      reject(error);
    }
  });
}

// Test execution functions
async function setupTestEnvironment() {
  logStep('SETUP', 'Setting up test environment...');

  try {
    // Ensure MongoDB Memory Server is installed
    await runCommand('cd packages/backend && npm ls mongodb-memory-server', { silent: true });
    logSuccess('Test environment setup complete');
  } catch (error) {
    logWarning('Installing test dependencies (this may take a moment)...');
    await runCommand('npm install', { cwd: 'packages/backend' });
    logSuccess('Test dependencies installed');
  }
}

async function runBackendUnitTests() {
  logStep('UNIT', 'Running backend unit tests...');

  try {
    await runCommand('cd packages/backend && npm test', {
      env: {
        NODE_ENV: 'test',
        MONGODB_URI: 'mongodb://localhost:27017/test',
        REDIS_URL: 'redis://localhost:6379',
        JWT_SECRET: 'test-jwt-secret',
        PORT: '4005'
      }
    });
    logSuccess('Backend unit tests passed');
    return true;
  } catch (error) {
    logError('Backend unit tests failed');
    return false;
  }
}

async function runBackendIntegrationTests() {
  logStep('INTEGRATION', 'Running backend integration tests...');

  try {
    await runCommand('cd packages/backend && npm run test:integration', {
      env: {
        NODE_ENV: 'test',
        MONGODB_URI: 'mongodb://localhost:27017/test-integration',
        REDIS_URL: 'redis://localhost:6379',
        JWT_SECRET: 'test-jwt-secret-integration',
        PORT: '4006'
      }
    });
    logSuccess('Backend integration tests passed');
    return true;
  } catch (error) {
    logError('Backend integration tests failed');
    return false;
  }
}

async function runFrontendUnitTests() {
  logStep('UNIT', 'Running frontend unit tests...');

  try {
    await runCommand('cd packages/frontend && npm test', {
      env: {
        CI: 'true',
        NODE_ENV: 'test'
      }
    });
    logSuccess('Frontend unit tests passed');
    return true;
  } catch (error) {
    logError('Frontend unit tests failed');
    return false;
  }
}

async function runE2ETests() {
  logStep('E2E', 'Running end-to-end tests...');

  try {
    // First build the frontend
    await runCommand('cd packages/frontend && npm run build', {
      env: { NODE_ENV: 'test' }
    });

    // Then run E2E tests
    await runCommand('cd packages/frontend && npm run test:e2e', {
      env: {
        CI: 'true',
        TEST_BASE_URL: 'http://localhost:3000',
        NODE_ENV: 'test'
      }
    });
    logSuccess('E2E tests passed');
    return true;
  } catch (error) {
    logError('E2E tests failed');
    return false;
  }
}

async function generateTestReport() {
  logStep('REPORT', 'Generating test reports...');

  const reportPath = path.join(__dirname, 'test-report');

  if (!fs.existsSync(reportPath)) {
    fs.mkdirSync(reportPath, { recursive: true });
  }

  try {
    // Combine coverage reports
    const coveragePath = path.join(reportPath, 'coverage');
    if (fs.existsSync(path.join(__dirname, 'packages/backend/coverage'))) {
      fs.cpSync('packages/backend/coverage', path.join(coveragePath, 'backend'), { recursive: true });
    }
    if (fs.existsSync(path.join(__dirname, 'packages/frontend/coverage'))) {
      fs.cpSync('packages/frontend/coverage', path.join(coveragePath, 'frontend'), { recursive: true });
    }

    // Create summary report
    const summary = {
      timestamp: new Date().toISOString(),
      results: {
        backend_unit: undefined,
        backend_integration: undefined,
        frontend_unit: undefined,
        frontend_e2e: undefined
      },
      coverage: {
        backend: fs.existsSync('packages/backend/coverage'),
        frontend: fs.existsSync('packages/frontend/coverage')
      }
    };

    fs.writeFileSync(
      path.join(reportPath, 'summary.json'),
      JSON.stringify(summary, null, 2)
    );

    logSuccess(`Test reports generated in: ${reportPath}`);
  } catch (error) {
    logWarning('Failed to generate some reports, but continuing...');
  }
}

async function main() {
  const startTime = Date.now();
  let overallSuccess = true;
  const results = {};

  log(`\n${colors.bright}${colors.cyan}🚀 KodeWebUI Complete Test Suite${colors.reset}`);
  log('================================\n');

  try {
    // Setup
    await setupTestEnvironment();
    log('');

    // Backend Tests
    log(`${colors.bright}Backend Tests${colors.reset}`);
    log('--------------');

    results.backend_unit = await runBackendUnitTests();
    results.backend_integration = await runBackendIntegrationTests();

    if (!results.backend_unit || !results.backend_integration) {
      overallSuccess = false;
    }
    log('');

    // Frontend Tests
    log(`${colors.bright}Frontend Tests${colors.reset}`);
    log('---------------');

    results.frontend_unit = await runFrontendUnitTests();

    if (!results.frontend_unit) {
      overallSuccess = false;
    }
    log('');

    // E2E Tests (only if unit tests passed)
    if (overallSuccess) {
      log(`${colors.bright}End-to-End Tests${colors.reset}`);
      log('-----------------');

      results.frontend_e2e = await runE2ETests();

      if (!results.frontend_e2e) {
        overallSuccess = false;
      }
    } else {
      results.frontend_e2e = false;
      logError('Skipping E2E tests due to previous failures');
    }

    // Generate reports
    await generateTestReport();

    // Final results
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    log(`\n${colors.bright}Test Execution Summary ${colors.reset}(Time: ${duration}s)`);
    log('========================');

    Object.entries(results).forEach(([test, passed]) => {
      const icon = passed ? '✓' : '✗';
      const color = passed ? colors.green : colors.red;
      const displayName = test.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
      log(`${color}${icon} ${displayName}: ${passed ? 'PASSED' : 'FAILED'}${colors.reset}`);
    });

    if (overallSuccess) {
      log(`\n${colors.green}${colors.bright}🎉 All tests passed!${colors.reset}`);
      log('Your KodeWebUI application is ready for deployment.');
    } else {
      log(`\n${colors.red}${colors.bright}❌ Some tests failed!${colors.reset}`);
      log('Please review the test output above and fix any issues.');
      log('Check generated reports in ./test-report/ for detailed information.');
      process.exit(1);
    }

  } catch (error) {
    log(`\n${colors.red}${colors.bright}💥 Test execution failed with error:${colors.reset}`);
    log(error.message);
    log('\nPlease check the following:');
    log('• Ensure all dependencies are installed');
    log('• Verify MongoDB Memory Server setup');
    log('• Check Playwright configuration');
    log('• Review test environment variables');

    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { runBackendUnitTests, runBackendIntegrationTests, runFrontendUnitTests, runE2ETests };