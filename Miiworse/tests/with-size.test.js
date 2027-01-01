const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const test = require('node:test');
const vm = require('node:vm');
const React = require('react');
const { renderToString } = require('react-dom/server');
const ts = require('typescript');

const sourcePath = path.resolve(__dirname, '../ClientApp/components/withSize.tsx');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;

function loadWithSize(ResizeObserver) {
    const exports = {};
    vm.runInNewContext(compiled, { exports, require: createRequire(sourcePath), ResizeObserver });
    return exports.withSize;
}

test('measures the current root and disconnects on unmount', () => {
    const observed = [];
    const unobserved = [];
    let observer;
    class FakeResizeObserver {
        constructor(callback) { this.callback = callback; observer = this; }
        observe(element) { observed.push(element); }
        unobserve(element) { unobserved.push(element); }
        disconnect() { this.disconnected = true; }
    }

    const withSize = loadWithSize(FakeResizeObserver);
    const Sized = withSize(() => null);
    const instance = new Sized({ name: 'test' });
    instance.setState = update => { instance.state = { ...instance.state, ...update }; };
    const child = instance.render();
    assert.equal(child.props.name, 'test');
    let rectangle = { width: 320, height: 100 };
    const first = { getBoundingClientRect: () => rectangle };
    child.props.sizeRef(first);
    instance.componentDidMount();
    assert.deepEqual(observed, [first]);
    assert.deepEqual({ ...instance.state }, { width: 320, height: 100 });

    rectangle = { width: 800, height: 200 };
    observer.callback();
    assert.deepEqual({ ...instance.state }, { width: 800, height: 200 });

    const second = { getBoundingClientRect: () => ({ width: 400, height: 50 }) };
    child.props.sizeRef(second);
    assert.deepEqual(unobserved, [first]);
    assert.deepEqual(observed, [first, second]);
    assert.deepEqual({ ...instance.state }, { width: 400, height: 50 });
    child.props.sizeRef(null);
    assert.deepEqual(unobserved, [first, second]);
    child.props.sizeRef(first);
    instance.componentWillUnmount();
    assert.equal(observer.disconnected, true);
    rectangle = { width: 900, height: 300 };
    observer.callback();
    assert.deepEqual({ ...instance.state }, { width: 800, height: 200 });
});

test('renders on the server without a DOM or ResizeObserver', () => {
    const withSize = loadWithSize(undefined);
    const Sized = withSize(({ size, sizeRef }) =>
        React.createElement('div', { ref: sizeRef }, `${size.width}:${size.height}`));
    assert.equal(renderToString(React.createElement(Sized)), '<div>null:null</div>');
});
