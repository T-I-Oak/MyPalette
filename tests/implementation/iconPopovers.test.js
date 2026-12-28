import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        const { installDom } = await import("../helpers/dom.js");

        const { createIconPopovers } = await import("../../src/iconPopovers.js");

        function setup(t) {
            const { root, document, window } = installDom(t);
            const released = [];
            const popovers = createIconPopovers({
                createPopup(value, pressed) {
                    const popup = document.createElement('div');
                    popup.textContent = `${value}:${pressed}`; popup.offsetWidth = 100; popup.offsetHeight = 40;
                    return popup;
                }, releasePopup: popup => released.push(popup),
            });
            const anchor = document.createElement('span'); root.append(anchor);
            anchor.ownerDocument = document;
            document.defaultView = window;
            root.contains = node => node === anchor || node === root;
            anchor.contains = node => node === anchor;
            anchor.getBoundingClientRect = () => ({ left: 20, right: 40, top: 20, bottom: 40 });
            window.innerWidth = 800; window.innerHeight = 600;
            let hovering = true;
            document.elementFromPoint = () => hovering ? anchor : root;
            popovers.bind(anchor, 'effect');
            return { root, document, window, anchor, popovers, released,
                tip: () => document.body.children.at(-1), leave: () => { hovering = false; } };
        }

        await t.test('mouse hover, press and release restore the single description; click cannot pin', async t => {
            const s = setup(t);
            await s.anchor.emit('pointerenter', { pointerType: 'mouse' });
            assert.equal(s.tip().textContent, 'effect:false');
            await s.anchor.emit('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0 });
            assert.equal(s.tip().textContent, 'effect:true');
            await s.window.emit('pointerup', { pointerType: 'mouse', pointerId: 1 });
            assert.equal(s.tip().textContent, 'effect:false');
            await s.anchor.click();
            s.leave(); await s.anchor.emit('pointerleave', { pointerType: 'mouse' });
            assert.equal(s.anchor.getAttribute('aria-expanded'), 'false');
            assert.equal(s.document.body.children.length, 1);
        });

        await t.test('touch release and compatibility mouse events never reopen the description', async t => {
            const s = setup(t);
            await s.anchor.emit('pointerenter', { pointerType: 'touch' });
            assert.equal(s.document.body.children.length, 1);
            await s.anchor.emit('pointerdown', { pointerType: 'touch', pointerId: 2, button: 0 });
            assert.equal(s.tip().textContent, 'effect:true');
            await s.window.emit('pointerup', { pointerType: 'touch', pointerId: 2 });
            await s.anchor.emit('mouseenter'); await s.anchor.click();
            assert.equal(s.anchor.getAttribute('aria-expanded'), 'false');
        });

        for (const action of ['pointercancel', 'scroll', 'blur', 'pagehide', 'visibilitychange', 'release', 'outside', 'detached']) {
            await t.test(`${action} releases pressed state and popup`, async t => {
                const s = setup(t);
                await s.anchor.emit('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0 });
                if (action === 'release') s.popovers.release(s.root);
                else if (action === 'outside') s.popovers.outside(s.root);
                else if (action === 'detached') { s.anchor.remove(); s.popovers.refresh(); }
                else await s.window.emit(action, { pointerId: 1 });
                await s.window.emit('pointerup', { pointerType: 'mouse', pointerId: 1 });
                assert.equal(s.anchor.getAttribute('aria-expanded'), 'false');
                assert.equal(s.document.body.children.length, 1);
                assert.equal(s.released.length, 1);
            });
        }

        await t.test('release outside the anchor closes even when pointerleave was missed', async t => {
            const s = setup(t);
            await s.anchor.emit('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0 });
            s.leave();
            await s.window.emit('pointerup', { pointerType: 'mouse', pointerId: 1 });
            assert.equal(s.anchor.getAttribute('aria-expanded'), 'false');
        });

        await t.test('switching targets releases the old description and ignores its pointer release', async t => {
            const s = setup(t);
            const other = s.document.createElement('span'); s.root.append(other);
            other.ownerDocument = s.document;
            other.getBoundingClientRect = s.anchor.getBoundingClientRect;
            other.contains = node => node === other;
            s.popovers.bind(other, 'other');
            await s.anchor.emit('pointerdown', { pointerType: 'touch', pointerId: 1, button: 0 });
            await other.emit('pointerdown', { pointerType: 'touch', pointerId: 2, button: 0 });
            assert.equal(s.anchor.getAttribute('aria-expanded'), 'false');
            assert.equal(s.tip().textContent, 'other:true');
            await s.window.emit('pointerup', { pointerType: 'touch', pointerId: 1 });
            assert.equal(s.tip().textContent, 'other:true');
            await s.window.emit('pointerup', { pointerType: 'touch', pointerId: 2 });
            assert.equal(other.getAttribute('aria-expanded'), 'false');
        });

        await t.test('focus leaving a tab during pointerdown does not cancel the explanation', async t => {
            const s = setup(t);
            await s.anchor.emit('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0 });
            await s.window.emit('blur', { target: s.anchor });
            assert.equal(s.tip().textContent, 'effect:true');
            await s.window.emit('blur');
            assert.equal(s.anchor.getAttribute('aria-expanded'), 'false');
        });


    }
});
