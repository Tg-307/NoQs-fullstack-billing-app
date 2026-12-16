const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const REPORT_DIR = path.join(ROOT_DIR, 'reports');
const JEST_JSON_PATH = path.join(REPORT_DIR, 'jest-results.json');

if (!fs.existsSync(REPORT_DIR)) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
}

console.log('==============================================================');
console.log('  NoQs Billing Platform — Automated Unit & Integration Pipeline');
console.log('==============================================================\n');

const stages = [
  {
    name: 'Phase 1: Unit Validation Architecture (Jest)',
    command: 'npx jest tests/unit --verbose',
  },
  {
    name: 'Phases 2 & 3: HTTP Endpoint Verification & DB Mocking (Supertest + Jest)',
    command: 'npx jest tests/integration --verbose',
  },
  {
    name: 'Full Suite + Coverage + JSON Report',
    command: `npx jest --coverage --json --outputFile="${JEST_JSON_PATH}"`,
  },
];

let allPassed = true;

for (const stage of stages) {
  console.log(`\n>>> Running ${stage.name}...`);
  try {
    execSync(stage.command, { cwd: ROOT_DIR, stdio: 'inherit' });
    console.log(`[PASS] ${stage.name}`);
  } catch (err) {
    console.error(`[FAIL] ${stage.name}`);
    allPassed = false;
    break;
  }
}

if (allPassed && fs.existsSync(JEST_JSON_PATH)) {
  const report = JSON.parse(fs.readFileSync(JEST_JSON_PATH, 'utf8'));
  console.log('\n==============================================================');
  console.log('  Pipeline Summary');
  console.log('==============================================================');
  console.log(`  Test Suites : ${report.numPassedTestSuites}/${report.numTotalTestSuites} passed`);
  console.log(`  Test Cases  : ${report.numPassedTests}/${report.numTotalTests} passed`);
  console.log(`  Report File : ${JEST_JSON_PATH}`);
  console.log('==============================================================\n');
}

process.exit(allPassed ? 0 : 1);
