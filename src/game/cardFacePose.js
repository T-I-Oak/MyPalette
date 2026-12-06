const ANGLE_TOLERANCE = .000001;

export function applyCardFacePose(element, angle) {
    const turn = ((angle % 180) + 180) % 180;
    const rotating = turn > ANGLE_TOLERANCE && turn < 180 - ANGLE_TOLERANCE;
    element.dataset.sceneBack = String(Math.cos(angle * Math.PI / 180) < 0);
    element.classList.toggle('state-flipping', rotating);
    if (rotating) element.style.setProperty('--painting-flip', `${angle}deg`);
    else element.style.removeProperty('--painting-flip');
}
