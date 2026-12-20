export function createElement(tag, className) {
    const node = document.createElement(tag);
    node.className = className;
    return node;
}

export function makeInert(elements) {
    const previous = Array.from(elements, node => [node, node.inert]);
    for (const [node] of previous) node.inert = true;
    return () => {
        for (const [node, inert] of previous) node.inert = inert;
    };
}
