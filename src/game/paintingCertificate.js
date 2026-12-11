import { bindText } from '../ui/localization.js';
import { cardName } from '../cardNames.js';

export function paintingCertificate(id) {
    const make = (tag, className, text) => {
        const node = document.createElement(tag); node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const certificate = make('div', 'PaintingCertificate');
    const signature = make('span', 'PaintingAtelierSignature');
    signature.append(make('span', 'PaintingAtelierLabel', 'Atelier'), ' My Palette');
    certificate.append(make('span', 'PaintingCertificateNumber', id),
        bindText(make('strong', 'PaintingCertificateTitle'), () => cardName(id)), signature);
    return certificate;
}
