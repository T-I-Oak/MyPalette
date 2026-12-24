export function applyFormTextures(node) {
    node.classList.add('texture-focus');
    if (['INPUT', 'SELECT'].includes(node.tagName)) node.classList.add('texture-outlined');
    if (node.tagName === 'INPUT') node.classList.add('texture-check');
    if (node.tagName === 'FIELDSET') node.classList.add('texture-group');
    if (node.tagName === 'BUTTON') node.classList.add('texture-toggle', 'texture-current');
}
