const bindings = new WeakMap();

// Only attached views are traversed. No language subscriber retains removed game UI.
export function bindLocalized(node, slot, update) {
    if (!bindings.has(node)) bindings.set(node, new Map());
    bindings.get(node).set(slot, update);
    update();
    return node;
}

export function bindText(node, read) {
    return bindLocalized(node, 'text', () => { node.textContent = read(); });
}

export function bindAttribute(node, attribute, read) {
    return bindLocalized(node, attribute, () => { node.setAttribute(attribute, read()); });
}

export function unbindLocalized(node, slot) {
    bindings.get(node)?.delete(slot);
}

export function refreshLocalized(root) {
    for (const update of bindings.get(root)?.values() ?? []) update();
    for (const child of [...root.children]) refreshLocalized(child);
}
