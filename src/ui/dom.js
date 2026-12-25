export function createElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className !== undefined) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function makeInert(elements) {
    const previous = Array.from(elements, node => [node, node.inert]);
    for (const [node] of previous) node.inert = true;
    return () => {
        for (const [node, inert] of previous) node.inert = inert;
    };
}

export function createButton(text, action, disabled = false, className = 'Button texture-raised texture-bordered') {
    const node = createElement('button', className, text);
    node.type = 'button';
    node.tabIndex = -1;
    node.disabled = disabled;
    if (action) node.addEventListener('click', action);
    return node;
}
