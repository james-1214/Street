
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';

// Load test environment before importing the application.
await import('./setup-env.js');

const { default: app } = await import('../src/app.js');

test('unknown route returns JSON 404', async () => {
  const server = createServer(app);

  await new Promise(resolve =>
    server.listen(0, '127.0.0.1', resolve)
  );

  try {
    const address = server.address();

    const response = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/not-a-route`
    );

    const body = await response.json();

    assert.equal(response.status, 404);
    assert.equal(body.success, false);
  } finally {
    await new Promise((resolve, reject) =>
      server.close(error =>
        error ? reject(error) : resolve()
      )
    );
  }
});
