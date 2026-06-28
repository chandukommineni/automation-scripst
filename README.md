# Automation Scripts

Playwright E2E test suite.

## Setup
npm ci
npx playwright install

## Run
PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test

## Run specific story
npx playwright test --grep @ANTHARA-97
