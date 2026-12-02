export class DiceAcquisitionState {
    request = null;
    autoOpened = false;
    update(request, visible) {
        const previous = this.request;
        if (previous === request) return null;
        this.request = request;
        if (previous && request && previous.acquisition === request.acquisition) return null;
        const closePrevious = Boolean(previous && this.autoOpened && visible);
        this.autoOpened = false;
        if (!request) return closePrevious ? 'close' : null;
        if (!visible || closePrevious) {
            this.autoOpened = true;
            return closePrevious ? 'reopen' : 'open';
        }
        return null;
    }
    manualOpen() { this.autoOpened = false; }
    reset() { this.request = null; this.autoOpened = false; }
}
