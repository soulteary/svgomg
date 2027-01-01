const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const zlib = require('node:zlib');

for (const directory of ['imgs', 'fonts']) {
  for (const name of fs.readdirSync(`build/${directory}`, {
    recursive: true,
  })) {
    const filename = `${directory}/${name}`;
    if (fs.statSync(`build/${filename}`).isFile()) {
      assert.deepEqual(
        fs.readFileSync(`build/${filename}`),
        fs.readFileSync(`src/${filename}`),
        filename
      );
    }
  }
}

function checkWorker(name, message) {
  let response;
  const self = {
    postMessage(value) {
      response = value;
    },
  };
  const code = fs.readFileSync(`build/js/${name}-worker.js`, 'utf8');
  vm.runInNewContext(code, { self, TextDecoder, TextEncoder });
  self.onmessage({ data: message });
  assert.equal(response.error, undefined);
  return response.result;
}

const data = '<svg viewBox="0 0 10 5"><!--test--><path d="M0 0h5"/></svg>';
const plugins = Object.fromEntries(
  require('../src/config.json').plugins.map(({ id, enabledByDefault }) => [
    id,
    enabledByDefault,
  ])
);
const { data: svg, dimensions } = checkWorker('svgo', {
  data,
  action: 'process',
  settings: { plugins, floatPrecision: 3, transformPrecision: 3 },
});
assert.ok(svg.startsWith('<svg'));
assert.ok(!svg.includes('<!--test-->'));
assert.equal(dimensions.width, 10);
assert.equal(dimensions.height, 5);
const compressed = checkWorker('gzip', { data });
assert.equal(zlib.gunzipSync(Buffer.from(compressed)).toString(), data);
