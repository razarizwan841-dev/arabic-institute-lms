// FUNC-S1: Global /api rate limiter (300/15min -> 429 RATE_LIMITED) + multi-origin CORS allow/deny
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('http');

// App require se pehle set karein (cors.js CLIENT_ORIGIN app.js load par hi padhta hai)
process.env.NODE_ENV = 'test';
process.env.CLIENT_ORIGIN = 'https://app.example.com, https://admin.example.com';

const app = require('../app');

let server;
let baseUrl;
let okResponses = 0;

// Single agent + serial sockets: taake har request ka remote address ek hi rahe (rate-limit key same)
const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });

function get(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `${baseUrl}${path}`,
      { method: 'GET', headers, agent },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let body = null;
          try {
            body = JSON.parse(text);
          } catch (err) {
            body = null;
          }
          resolve({ status: res.statusCode, headers: res.headers, body });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  agent.destroy();
  server.close();
});

describe('FUNC-S1: CORS multi-origin (CLIENT_ORIGIN comma-separated list)', () => {
  it('list ke har origin ko allow karta hai (exact match + credentials)', async () => {
    for (const origin of ['https://app.example.com', 'https://admin.example.com']) {
      const res = await get('/api/health', { Origin: origin });
      assert.strictEqual(res.status, 200, `${origin} allow hona chahiye`);
      assert.strictEqual(res.headers['access-control-allow-origin'], origin);
      assert.strictEqual(res.headers['access-control-allow-credentials'], 'true');
      okResponses += 1;
    }
  });

  it('list se bahar ke origin ko reject karta hai (CORS blocked, ACAO header nahi)', async () => {
    const res = await get('/api/health', { Origin: 'https://evil.example.com' });
    assert.strictEqual(res.status, 500);
    assert.ok(res.body && res.body.error, 'error JSON chahiye');
    assert.match(res.body.error.message, /CORS blocked/);
    assert.strictEqual(res.headers['access-control-allow-origin'], undefined);
  });
});

describe('FUNC-S1: Global /api rate limiter (300 requests / 15 min per IP)', () => {
  it('300 successful requests ke baad 429 RATE_LIMITED (standard error JSON)', async () => {
    let limited = null;

    for (let i = 0; i < 320; i += 1) {
      const res = await get('/api/health');
      if (res.status === 429) {
        limited = res;
        break;
      }
      assert.strictEqual(res.status, 200, `request #${i + 1} ko 200 chahiye tha`);
      okResponses += 1;
    }

    assert.ok(limited, '300+ requests ke baad 429 milna chahiye tha');
    assert.strictEqual(limited.body.error.code, 'RATE_LIMITED');
    assert.ok(limited.body.error.requestId, 'requestId present hona chahiye');
    assert.ok(
      okResponses >= 300,
      `kam se kam 300 successful requests hone chahiye the, hue: ${okResponses}`
    );
  });
});
