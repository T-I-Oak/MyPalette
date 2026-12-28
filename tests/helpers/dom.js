// A deliberately small DOM for orchestration tests. Layout, rendering, focus,
// native input behaviour and accessibility are verified by browser scripts.
class TestNode {
    constructor(tag) {
        this.tagName = tag.toUpperCase();
        this.children = []; this.parentNode = null; this.dataset = {};
        this.attributes = new Map(); this.listeners = new Map();
        this.className = ''; this.value = ''; this.hidden = false; this.inert = false;
        this.disabled = false; this.checked = false; this.scrollTop = 0; this.scrollLeft = 0;
        this.style = { setProperty(name, value) { this[name] = String(value); }, removeProperty(name) { delete this[name]; } };
        const names = () => new Set(this.className.split(/\s+/).filter(Boolean));
        this.classList = {
            contains: name => names().has(name),
            toggle: (name, force) => {
                const list = names(), enabled = force ?? !list.has(name);
                if (enabled) list.add(name); else list.delete(name);
                this.className = [...list].join(' '); return enabled;
            },
            add: (...values) => values.forEach(value => this.classList.toggle(value, true)),
            remove: (...values) => values.forEach(value => this.classList.toggle(value, false)),
        };
    }
    get textContent() { return (this.text ?? '') + this.children.map(node => node.textContent).join(''); }
    set textContent(value) { this.replaceChildren(); this.text = String(value); }
    get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); }
    get firstElementChild() { return this.children[0] ?? null; }
    get childElementCount() { return this.children.length; }
    get parentElement() { return this.parentNode; }
    get isConnected() { return this.tagName === 'BODY' || Boolean(this.parentNode?.isConnected); }
    append(...nodes) {
        for (let node of nodes) {
            if (typeof node === 'string') { const text = new TestNode('#text'); text.text = node; node = text; }
            node.remove(); node.parentNode = this; this.children.push(node);
        }
    }
    prepend(...nodes) { const previous = [...this.children]; this.replaceChildren(...nodes, ...previous); }
    replaceChildren(...nodes) {
        for (const node of this.children) node.parentNode = null;
        this.children = []; this.text = ''; this.append(...nodes);
    }
    remove() {
        if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
        this.parentNode = null;
    }
    before(...nodes) {
        const parent = this.parentNode;
        if (!parent) return;
        for (const node of nodes) { node.remove(); node.parentNode = parent; parent.children.splice(parent.children.indexOf(this), 0, node); }
    }
    replaceWith(node) { this.before(node); this.remove(); }
    insertBefore(node, reference) { if (reference) reference.before(node); else this.append(node); return node; }
    removeAttribute(name) { this.attributes.delete(name); if (name.startsWith('data-')) delete this.dataset[dataKey(name)]; }
    getBoundingClientRect() {
        const { x = 0, y = 0, width = this.clientWidth ?? 100, height = this.clientHeight ?? 100 } = this.bounds ?? {};
        return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height };
    }
    setAttribute(name, value) {
        this.attributes.set(name, String(value));
        if (name.startsWith('data-')) this.dataset[dataKey(name)] = String(value);
    }
    getAttribute(name) {
        return name.startsWith('data-') ? this.dataset[dataKey(name)] ?? null : this.attributes.get(name) ?? null;
    }
    matches(selector) {
        return selector.split(',').some(part => {
            part = part.trim();
            const tag = part.match(/^[\w-]+/);
            if (tag && this.tagName !== tag[0].toUpperCase()) return false;
            for (const [, name] of part.matchAll(/\.([\w-]+)/g)) if (!this.classList.contains(name)) return false;
            for (const [, name, value] of part.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
                const actual = this.getAttribute(name);
                if (actual === null || value !== undefined && actual !== value) return false;
            }
            return true;
        });
    }
    contains(node) { return node === this || this.children.some(child => child.contains(node)); }
    closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest(selector) ?? null; }
    querySelectorAll(selector) {
        return this.children.flatMap(child => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    addEventListener(type, listener, options) {
        const list = this.listeners.get(type) ?? [];
        options?.signal?.addEventListener('abort', () => this.removeEventListener(type, listener, options), { once: true });
        list.push({ listener, capture: options === true || Boolean(options?.capture) }); this.listeners.set(type, list);
    }
    removeEventListener(type, listener, options) {
        const capture = options === true || Boolean(options?.capture);
        this.listeners.set(type, (this.listeners.get(type) ?? []).filter(item => item.listener !== listener || item.capture !== capture));
    }
    async emit(type, values = {}) {
        const event = { type, target: this, defaultPrevented: false,
            preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = true; }, ...values };
        const path = []; for (let node = this; node; node = node.parentNode) path.push(node);
        for (const [nodes, capture] of [[path.toReversed(), true], [path, false]]) {
            for (const node of nodes) {
                for (const item of node.listeners.get(type) ?? []) if (item.capture === capture) await item.listener(event);
                if (event.stopped) return event;
            }
        }
        return event;
    }
    async click() {
        for (let node = this; node; node = node.parentNode) if (node.inert || node.disabled) return;
        return this.emit('click');
    }
    setCustomValidity(message) { this.validationMessage = message; }
    checkValidity() {
        return !this.validationMessage && !(this.required && this.value === '') && this.children.every(child => child.checkValidity());
    }
    showModal() { this.open = true; }
    close() { this.open = false; void this.emit('close'); }
}
const dataKey = name => name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

export function installDom(t) {
    const document = new TestNode('#document');
    document.createElement = tag => new TestNode(tag);
    document.createTextNode = text => { const node = new TestNode('#text'); node.textContent = text; return node; };
    document.body = new TestNode('body');
    const window = new TestNode('window');
    const globals = { document, window, Option: function(text, value) {
        const node = document.createElement('option'); node.textContent = text; node.value = value; return node;
    }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), localStorage: { getItem: () => null } };
    for (const [key, value] of Object.entries(globals)) {
        const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
        t.after(() => { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; });
    }
    const root = document.createElement('main'); document.body.append(root);
    return { root, window, document };
}

export function namedButton(root, label) {
    const node = root.querySelectorAll('button').find(node => node.textContent === label);
    if (!node) throw new Error(`Button not found: ${label}`);
    return node;
}
