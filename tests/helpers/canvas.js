import { installDom } from './dom.js';

// Records the target module's Canvas API boundary; it does not emulate pixels or layout.
export function installCanvas(t) {
    const dom = installDom(t), canvases = [], observations = [];
    const createElement = dom.document.createElement;
    dom.document.createElement = tag => {
        const node = createElement(tag);
        if (tag !== 'canvas') return node;
        const calls = [], context = { calls, canvas: node,
            measureText: text => ({ width: String(text).length * 8 }),
            getImageData: (x, y, width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
            createLinearGradient: (...args) => ({ args, stops: [], addColorStop(offset, color) { this.stops.push([offset, color]); } }),
        };
        for (const method of ['save', 'restore', 'resetTransform', 'setTransform', 'translate', 'rotate', 'scale',
            'clearRect', 'fillRect', 'strokeRect', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'bezierCurveTo',
            'quadraticCurveTo', 'arc', 'ellipse', 'rect', 'roundRect', 'clip', 'fill', 'stroke', 'setLineDash',
            'fillText', 'strokeText', 'drawImage', 'putImageData'])
            context[method] = (...args) => { calls.push([method, ...args]); };
        node.getContext = type => { if (type !== '2d') throw Error('Canvas boundary fixture supports only 2d'); return context; };
        node.toDataURL = () => `data:image/png;base64,fixture-${canvases.indexOf(node)}`;
        canvases.push(node); return node;
    };
    const globals = { devicePixelRatio: 1, getComputedStyle: node => ({ width: '16px', height: '16px', zoom: '1',
        getPropertyValue: () => '#ffffff', ...node.computedStyle }),
        Path2D: class { constructor(path) { this.path = path; } },
        ResizeObserver: class {
            constructor(callback) { this.callback = callback; this.targets = new Set(); observations.push(this); }
            observe(target) { this.targets.add(target); }
            unobserve(target) { this.targets.delete(target); }
            disconnect() { this.targets.clear(); }
        },
    };
    dom.window.devicePixelRatio = 1;
    for (const [key, value] of Object.entries(globals)) {
        const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { value, writable: true, configurable: true });
        t.after(() => { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; });
    }
    return { ...dom, canvases, observations };
}
