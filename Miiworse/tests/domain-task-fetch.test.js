const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const test = require('node:test');
const domainFetch = require('domain-task/fetch');

test('domain-task fetch does not forward authorization to another host', async t => {
    const target = http.createServer((request, response) => {
        response.end(JSON.stringify({ authorization: request.headers.authorization || null }));
    });
    target.listen(0, 'localhost');
    await once(target, 'listening');
    t.after(() => target.close());

    const source = http.createServer((request, response) => {
        if (request.url === '/redirect') {
            response.writeHead(302, { location: `http://localhost:${target.address().port}/` });
            response.end();
            return;
        }
        response.end(JSON.stringify({ authorization: request.headers.authorization || null }));
    });
    source.listen(0, '127.0.0.1');
    await once(source, 'listening');
    t.after(() => source.close());

    domainFetch.baseUrl(`http://127.0.0.1:${source.address().port}`);
    const options = { headers: { authorization: 'Bearer test' }, signal: AbortSignal.timeout(5000) };
    const normal = await domainFetch.fetch('/', options);
    assert.deepEqual(await normal.json(), { authorization: 'Bearer test' });

    const redirected = await domainFetch.fetch('/redirect', options);
    assert.deepEqual(await redirected.json(), { authorization: null });
});
