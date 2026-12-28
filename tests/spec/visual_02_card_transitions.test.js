import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {

    async always(t, context) {
        await t.test('02 最大45枚の個体を保持し、公開・移動・画面切替の中間面と即時遷移を表示する', async t => {
            const { evaluateSource } = await import('../helpers/sourcePage.js');
            const result = await evaluateSource(t, context, async () => {
                await import('/MyPalette/src/ui/theme.css'); await import('/MyPalette/src/ui/textures.css');
                await import('/MyPalette/src/ui/screenLayout/layout.css');
                const { initializeAppVersion } = await import('/MyPalette/src/version.js'); initializeAppVersion();
                const { Game } = await import('/MyPalette/src/game/engine.js');
                const { createLayoutScreen } = await import('/MyPalette/src/ui/screenLayout/createLayoutScreen.js');
                const { createCardScene } = await import('/MyPalette/src/game/cardScene.js');
                const settings = await (await fetch('/MyPalette/data/cards.json')).json(), game = new Game(settings, () => .4);
                const host = document.createElement('main'); host.style.cssText = 'width:1000px;height:700px'; document.body.append(host);
                const released = [], matrix = () => new DOMMatrix().translate(20, 20).scale(.2).toFloat64Array();
                const screen = createLayoutScreen(host, document.createElement('button')), play = { begin() {}, sample() {}, finish() {},
                    cardMatrix: matrix, cardDestinationMatrix: matrix, shipmentMatrix: matrix, releaseCanvas: id => released.push(id) };
                const scene = createCardScene(screen, play); scene.initialize(game.definitions, game.state); scene.update();
                const originals = new Map([...host.querySelectorAll('.CardSceneCard')].map(n => [n.dataset.sceneId, n]));
                const next = structuredClone(scene.display), card = next.stocks.A.shift(); next.hand.push(card); next.public.A = next.stocks.A[0]?.id ?? null;
                const nativeFrame = requestAnimationFrame, clocks = new WeakMap();
                window.requestAnimationFrame = fn => nativeFrame(() => { const time = (clocks.get(fn) ?? 0) + 16; clocks.set(fn, time); fn(time); });
                let flips = 0, flatErrors = 0, countErrors = 0, resized = false;
                scene.onDraw(() => {
                    if (host.querySelectorAll('.CardSceneCard').length !== 45) countErrors++;
                    const flipping = host.querySelector('.PaintingCard.state-flipping');
                    if (flipping) { flips++; const faces = flipping.querySelector('.PaintingFaces');
                        if (getComputedStyle(flipping).perspective === 'none' || getComputedStyle(faces).transformStyle !== 'preserve-3d' || getComputedStyle(flipping.querySelector('.PaintingFront')).backfaceVisibility !== 'hidden') flatErrors++;
                        if (!resized) { resized = true; host.style.cssText = 'width:390px;height:844px'; screen.render(); scene.update(); }
                    }
                });
                try {
                    await scene.move(next, 80, 'acquire');
                    const discarded = structuredClone(scene.display), index = discarded.hand.findIndex(c => c.id === card.id); discarded.discard.push(discarded.hand.splice(index, 1)[0]);
                    await scene.move(discarded, 0, 'discard'); const before = flips;
                    const recycled = structuredClone(scene.display); recycled.deck.push(recycled.discard.pop()); await scene.move(recycled, 0, 'recycle');
                    const stable = [...host.querySelectorAll('.CardSceneCard')].every(n => originals.get(n.dataset.sceneId) === n);
                    const instant = flips === before && !host.querySelector('.PaintingCard.state-flipping');
                    const field = structuredClone(scene.display), subject = field.deck.pop(); subject.step = 2; field.field.push(subject);
                    await scene.move(field, 0, 'play');
                    const shipped = structuredClone(scene.display), painting = shipped.field.pop(); painting.step = 3; shipped.shipped.push(painting);
                    const image = document.createElement('canvas'); image.width = 1536; image.height = 1024;
                    await scene.move(shipped, 0, 'ship', { shipment: { id: painting.id, image } });
                    const shipment = host.querySelector('.SceneShippedPainting .SceneShippedArtwork') === image &&
                        image.width / image.height === 1.5 && released.length === 1 && released[0] === painting.id;
                    const final = { count: originals.size, stable, intermediate: flips > 0, flatErrors, countErrors, resized, instant, shipment };
                    scene.dispose(); final.disposed = !host.querySelector('.CardSceneCard'); return final;
                } finally { window.requestAnimationFrame = nativeFrame; }
            });
            assert.deepEqual(result, { count: 45, stable: true, intermediate: true, flatErrors: 0, countErrors: 0, resized: true, instant: true, shipment: true, disposed: true });
        });
    }
});
