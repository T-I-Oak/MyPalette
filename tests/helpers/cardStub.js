// Card drawing is a boundary; this stub records the orchestrator's arguments.
export class CardStub {
    constructor(id, element = document.createElement('article')) {
        this.id = id; this.element = element; this.element.className = 'PaintingCard'; this.faces = [];
    }
    setFace(definition, current, selected, onSelect) {
        this.faces.push({ definition, current, selected, onSelect });
        const faces = document.createElement('div'); faces.className = 'PaintingFaces';
        const front = document.createElement('div'); front.className = 'PaintingFront';
        faces.append(front); this.element.replaceChildren(faces);
    }
    setPresentation() {}
    setBack() { this.element.replaceChildren(); }
    render(value) { this.lastRender = value; }
}
