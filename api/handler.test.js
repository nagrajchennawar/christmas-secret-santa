import test from 'node:test';
import assert from 'node:assert/strict';
import handler from './[...path].js';

test('Vercel API clearly reports missing database configuration', async () => {
  const previousUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    await handler({ url: '/api/health', headers: {} }, response);
    assert.equal(response.statusCode, 503);
    assert.match(response.body.error, /DATABASE_URL/);
  } finally {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});
