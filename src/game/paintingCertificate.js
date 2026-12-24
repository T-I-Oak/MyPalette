import { bindText } from '../ui/localization.js';
import { cardName } from '../cardNames.js';

export function paintingCertificate(id) {
    const make = (tag, className, text) => {
        const node = document.createElement(tag); node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const certificate = make('div', 'PaintingCertificate texture-paper-message texture-bordered');
    const signature = make('span', 'PaintingAtelierSignature texture-fine-rule');
    signature.append(make('span', 'PaintingAtelierLabel', 'Atelier'), ' My Palette');
    certificate.append(make('span', 'PaintingCertificateNumber texture-subdued', id),
        bindText(make('strong', 'PaintingCertificateTitle'), () => cardName(id)), signature);
    return certificate;
}
