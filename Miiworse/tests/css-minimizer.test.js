const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const webpack = require('webpack');
const vendorConfig = require('../webpack.config.vendor');

test('production CSS is minified and comments are removed', async t => {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'archiverse-css-'));
    t.after(() => fs.rm(directory, { recursive: true, force: true }));
    await fs.writeFile(path.join(directory, 'index.js'), "import './style.css';\n");
    await fs.writeFile(path.join(directory, 'style.css'), '/*! comment */\n.example { color: red; }\n');

    const config = vendorConfig({ prod: true })[0];
    const compiler = webpack({
        ...config,
        context: directory,
        entry: './index.js',
        output: { path: path.join(directory, 'dist'), filename: 'bundle.js' },
        plugins: config.plugins.filter(plugin => plugin.constructor.name === 'MiniCssExtractPlugin'),
        resolveLoader: { modules: [path.resolve(__dirname, '../node_modules')] },
    });
    t.after(() => new Promise((resolve, reject) => compiler.close(error => error ? reject(error) : resolve())));
    await new Promise((resolve, reject) => compiler.run((error, stats) => {
        if (error) return reject(error);
        if (stats.hasErrors()) return reject(new Error(stats.toString({ all: false, errors: true })));
        resolve();
    }));

    const css = await fs.readFile(path.join(directory, 'dist/vendor.css'), 'utf8');
    assert.match(css, /\.example\{color:red\}/);
    assert.doesNotMatch(css, /comment/);
});
