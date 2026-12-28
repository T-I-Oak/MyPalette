import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { cardName } = await import("../../../src/cardNames.js");

        const { refreshLocalized } = await import("../../../src/ui/localization.js");

        const { setLanguage } = await import("../../../../GameWorksOAK/src/lib/core/i18n.js");

        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        const layersByStep = [
            [[1, true]],
            [[1, false], [2, true]],
            [[2, false], [3, true]],
            [[3, false]],
        ];

        async function loadArtwork(t) {
            globalThis.document = {
                createElement(tagName) {
                    const classes = new Set();
                    const properties = new Map();
                    return {
                        tagName,
                        children: [],
                        style: {
                            setProperty: (name, value) => properties.set(name, value),
                            getPropertyValue: name => properties.get(name),
                        },
                        classList: {
                            toggle(name, enabled) {
                                if (enabled) classes.add(name);
                                else classes.delete(name);
                            },
                            contains: name => classes.has(name),
                        },
                        append(child) { this.children.push(child); },
                        setAttribute(name, value) { this[name] = value; },
                    };
                },
            };
            t.after(() => { delete globalThis.document; });
            const { paintingArtworkElement } = await loadOrchestrator(t,
                new URL('../../../src/game/paintingArtworkElement.js', import.meta.url), {
                    './paintingImages.js': {
                        bindPainting(image, id, step) { image.src = `${id}-${step}.png`; },
                    },
                });
            return paintingArtworkElement;
        }

        await t.test('Step 0〜3の画像順、マスク、ドラッグ抑止、空の代替テキスト', async t => {
            const artwork = await loadArtwork(t);
            layersByStep.forEach((layers, step) => {
                const element = artwork('A01', step);
                assert.equal(element.tagName, 'div');
                assert.equal(element.className, 'PaintingArtwork texture-paper texture-outlined');
                assert.equal(element.style.getPropertyValue('--painting-mask'), 'linear-gradient(135deg, transparent 21%, #000 80%)');
                assert.deepEqual(element.children.map(image => [
                    image.tagName, image.className, image.src, image.classList.contains('state-masked'), image.draggable, image.alt,
                ]), layers.map(([layerStep, masked]) => ['img', 'PaintingImage', `A01-${layerStep}.png`, masked, false, '']));
            });
        });

        await t.test('絵画の指定レイヤーだけが言語切替後のカード名を代替テキストに持つ', async t => {
            const artwork = await loadArtwork(t);
            let language = 'ja';
            const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
            Object.defineProperty(globalThis, 'localStorage', {
                configurable: true,
                value: {
                    getItem: () => language,
                    setItem: (_, value) => { language = value; },
                },
            });
            t.after(() => {
                if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
                else delete globalThis.localStorage;
            });
            const elements = layersByStep.map((_, step) => artwork('A01', step,
                layerStep => layerStep === (step || 1) ? cardName('A01') : ''));

            function checkAlt(name) {
                assert.deepEqual(elements.map(element => element.children.map(image => image.alt)),
                    [[name], [name, ''], [name, ''], [name]]);
            }
            checkAlt('レモンのある静物');
            setLanguage('en');
            elements.forEach(refreshLocalized);
            checkAlt('Still Life with Lemons');
        });
    },
});
