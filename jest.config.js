module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.ts'],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  testTimeout: 30000,
  // Unit tests run without a database; integration tests need one.
  // `npm test` runs everything — integration tests skip gracefully
  // when the DB is unreachable (they check connectivity in beforeAll).
};
