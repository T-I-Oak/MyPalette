import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        const { preventBrowserZoom, preventBrowserContextMenu, preventGameControlFocus } = await import("../../../src/ui/browserInteraction.js");

        await t.test('game context menus and native drags are canceled except text operations; disposal restores defaults', () => {
            const surface = new EventTarget();
            const dispose = preventBrowserContextMenu(surface);
            const send = (type, target) => {
                const event = new Event(type, { cancelable: true });
                event.composedPath = () => [target, surface];
                surface.dispatchEvent(event);
                return event.defaultPrevented;
            };
            const game = { closest: () => null, isContentEditable: false };
            for (const type of ['contextmenu', 'dragstart']) {
                assert.equal(send(type, game), true);
                assert.equal(send(type, { closest: () => ({}), isContentEditable: false }), false);
                assert.equal(send(type, { closest: () => null, isContentEditable: true }), false);
                for (const inputType of ['text', 'search', 'tel', 'url', 'email', 'password', 'number', 'checkbox', 'radio', 'range', 'button']) {
                    assert.equal(send(type, { closest: () => ({ tagName: 'INPUT', type: inputType }) }),
                        ['checkbox', 'radio', 'range', 'button'].includes(inputType));
                }
            }
            for (const type of ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'click', 'wheel', 'keydown', 'copy', 'paste', 'compositionstart']) {
                assert.equal(send(type, game), false);
            }
            dispose();
            assert.equal(send('contextmenu', game), false);
            assert.equal(send('dragstart', game), false);
            const disposeAgain = preventBrowserContextMenu(surface);
            assert.equal(send('contextmenu', game), true);
            disposeAgain();
            assert.equal(send('contextmenu', game), false);
        });

        function dispatch(surface, type, touches = 0) {
            const event = new Event(type, { cancelable: true });
            Object.defineProperty(event, 'touches', { value: Array(touches).fill({}) });
            surface.dispatchEvent(event);
            return event.defaultPrevented;
        }

        await t.test('zoom gestures are canceled while taps, scrolling and clicks remain available', () => {
            const surface = new EventTarget();
            const dispose = preventBrowserZoom(surface);
            for (const type of ['touchstart', 'touchmove']) {
                assert.equal(dispatch(surface, type, 2), true);
                assert.equal(dispatch(surface, type, 3), true);
                assert.equal(dispatch(surface, type, 1), false);
            }
            for (const type of ['gesturestart', 'gesturechange', 'dblclick']) {
                assert.equal(dispatch(surface, type), true);
            }
            for (let tap = 0; tap < 3; tap++) {
                for (const type of ['touchstart', 'touchmove', 'touchend', 'click']) {
                    assert.equal(dispatch(surface, type, type === 'touchend' ? 0 : 1), false);
                }
            }
            assert.equal(dispatch(surface, 'touchcancel'), false);
            dispose();
        });

        await t.test('disposal and re-registration do not leave zoom handlers behind', () => {
            const surface = new EventTarget();
            const dispose = preventBrowserZoom(surface);
            dispose();
            for (const type of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'dblclick']) {
                assert.equal(dispatch(surface, type, 2), false);
            }
            const disposeAgain = preventBrowserZoom(surface);
            assert.equal(dispatch(surface, 'touchstart', 2), true);
            disposeAgain();
            assert.equal(dispatch(surface, 'gesturechange'), false);
        });

        await t.test('game controls reject focus while editable input and click actions remain available', () => {
            const surface = new EventTarget();
            const dispose = preventGameControlFocus(surface);
            let blurred = 0;
            const button = { blur: () => blurred++ };
            const target = { closest: selector => selector.startsWith('input') ? null : button };
            const send = (type, element = target) => {
                const event = new Event(type, { cancelable: true });
                Object.defineProperty(event, 'target', { value: element });
                surface.dispatchEvent(event);
                return event.defaultPrevented;
            };
            assert.equal(send('mousedown'), true);
            send('focusin'); assert.equal(blurred, 1);
            for (const type of ['click', 'pointerdown', 'touchstart', 'touchmove', 'keydown', 'compositionstart']) assert.equal(send(type), false);
            const input = { closest: () => ({}) };
            assert.equal(send('mousedown', input), false);
            send('focusin', input); assert.equal(blurred, 1);
            dispose();
            assert.equal(send('mousedown'), false);
            send('focusin'); assert.equal(blurred, 1);
        });


    }
});
