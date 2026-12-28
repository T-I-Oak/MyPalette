import assert from 'node:assert/strict';
import { defineSourceTests } from '../../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
async always(t, context) {
        const { installDom } = await import("../../helpers/dom.js");

        const { initializeAppVersion } = await import("../../../src/version.js");

        const { loadOrchestrator } = await import("../../helpers/loadOrchestrator.js");

        const { getLanguage, getActiveLanguage, setLanguage, clearL10nCache } = await import("../../../../GameWorksOAK/src/lib/core/i18n.js");

        async function setup(t, saved, options) {
            initializeAppVersion();
            const { root, document } = installDom(t);
            document.append(document.body);
            const observer = Object.getOwnPropertyDescriptor(globalThis, 'MutationObserver');
            globalThis.MutationObserver = class { observe() {} disconnect() {} };
            t.after(() => {
                if (observer) Object.defineProperty(globalThis, 'MutationObserver', observer);
                else delete globalThis.MutationObserver;
            });
            const create = document.createElement;
            document.createElement = tag => {
                const node = create(tag);
                node.appendChild = child => node.append(child);
                node.focus = () => { document.activeElement = node; };
                return node;
            };
            const values = new Map([['gameworks_portal_lang', saved]]);
            globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, next) => { values.set(key, next); } };
            clearL10nCache(); t.after(clearL10nCache);
            const { DataManager } = await import('../../../../GameWorksOAK/src/lib/core/dataManager.js');
            const manager = new DataManager('MyPalette');
            const preferences = {
                loadCardAlignment: () => manager.getSavedData('ui.cardAlignment', { init: () => false }),
                saveCardAlignment: value => manager.setSavedData('ui.cardAlignment', value),
            };
            const { createSettings } = await loadOrchestrator(t, new URL('../../../src/ui/createSettings.js', import.meta.url), {
                '../game/cardAlignmentPreferences.js': preferences,
                '../game/galleryRecords.js': { resetGalleryRecords() {} },
            });
            const settings = createSettings(document.body, options);
            t.after(() => settings.dispose());
            return { root, settings, choices: settings.dialog.querySelectorAll('[data-language]') };
        }

        await t.test('初回は日本語、設定を開く前に対応言語を登録し、共有の未対応言語を保持する', async t => {
            const { settings, choices } = await setup(t, 'zh');
            assert.equal(getLanguage(), 'zh'); assert.equal(getActiveLanguage(), 'en');
            assert.equal(settings.button.getAttribute('aria-label'), 'Settings');
            assert.equal(settings.button.textContent, '', 'gear has no visible settings text');
            assert.equal(choices.length, 2);
            assert.deepEqual(choices.map(choice => choice.textContent), ['日本語', 'English']);
            assert.equal(choices[1].getAttribute('aria-pressed'), 'true');
            await settings.button.click(); assert.equal(settings.dialog.parentNode.className, 'GameModalLayer texture-scrim');
            await choices[0].click(); assert.equal(getLanguage(), 'ja');
            assert.equal(choices[0].getAttribute('aria-pressed'), 'true');
            await settings.dialog.querySelector('.SettingsClose').click(); assert.equal(settings.button.getAttribute('aria-expanded'), 'false');
        });

        await t.test('リセットは確認が必要で、キャンセル・閉じるでは呼び出さず、Escapeでは戻らない', async t => {
            let attempts = 0, updated = 0;
            const { settings } = await setup(t, null, {
                resetRecords() { attempts++; },
                onRecordsReset() { updated++; },
            });
            const find = name => settings.dialog.querySelector(`.${name}`);
            await settings.button.click(); await find('SettingsReset').click();
            assert.equal(find('SettingsResetConfirmation').hidden, false);
            await find('SettingsResetCancel').click(); assert.equal(attempts, 0);
            await find('SettingsReset').click();
            await settings.dialog.emit('keydown', { key: 'Escape' }); assert.equal(attempts, 0);
            assert.equal(find('SettingsResetConfirmation').hidden, false);
            await find('SettingsResetCancel').click(); assert.equal(attempts, 0);
            assert.equal(find('SettingsResetConfirmation').hidden, true);
            await settings.button.click(); assert.equal(find('SettingsResetConfirmation').hidden, true);
            await find('SettingsReset').click(); await find('SettingsResetAccept').click();
            assert.equal(attempts, 1); assert.equal(updated, 1);
            assert.equal(find('SettingsResetConfirmation').hidden, true);
            assert.match(find('SettingsStatus').textContent, /リセットしました/);
        });

        await t.test('言語と整列は項目名と選択肢を持ち、同じ選択の再実行では再保存しない', async t => {
            const { settings } = await setup(t);
            const field = settings.dialog.querySelector('.SettingsAlignment');
            assert.equal(field.querySelector('legend').textContent, 'カード整列表示');
            const choices = field.querySelectorAll('button');
            assert.deepEqual(choices.map(choice => choice.textContent), ['オフ', 'オン']);
            assert.deepEqual(choices.map(choice => choice.getAttribute('aria-pressed')), ['true', 'false']);
            let writes = 0; const save = localStorage.setItem;
            localStorage.setItem = (key, value) => { writes++; save(key, value); };
            await choices[0].click(); assert.equal(writes, 0);
            await choices[1].click(); assert.equal(writes, 1);
            await choices[1].click(); assert.equal(writes, 1);
            assert.deepEqual(choices.map(choice => choice.getAttribute('aria-pressed')), ['false', 'true']);
            assert.equal(settings.dialog.querySelector('.SettingsReset').classList.contains('texture-danger'), true);
            await settings.dialog.querySelector('.SettingsReset').click();
            assert.equal(settings.dialog.querySelector('.SettingsFooter').hidden, true);
            assert.equal(settings.dialog.querySelector('h2').textContent, '記録をリセットしますか？');
            assert.equal(settings.dialog.querySelector('.SettingsResetCancel').textContent, 'キャンセル');
        });

        await t.test('設定の開閉と外部言語変更は盤面を保持し、破棄後の言語購読を解除する', async t => {
            const { root, settings, choices } = await setup(t);
            assert.equal(getActiveLanguage(), 'ja');
            const selected = document.createElement('button'); selected.dataset.selected = 'D1'; root.append(selected);
            await settings.button.click(); setLanguage('en'); await settings.dialog.querySelector('.SettingsClose').click();
            assert.equal(root.children[0], selected); assert.equal(selected.dataset.selected, 'D1');
            assert.equal(choices[1].getAttribute('aria-pressed'), 'true');
            settings.dispose(); setLanguage('ja');
            assert.equal(choices[1].getAttribute('aria-pressed'), 'true', 'disposed settings no longer subscribe');
        });

        await t.test('ゲーム中はストック固定層へ所属し、タイトルへ戻っても同じボタンを使う', async t => {
            const { root, settings } = await setup(t);
            const fixedLayer = document.createElement('div'); root.append(fixedLayer);
            const original = settings.button;
            settings.attachTo(fixedLayer);
            assert.equal(settings.button.parentNode, fixedLayer);
            assert.equal(settings.button.classList.contains('state-in-area'), true);
            assert.equal(settings.dialog.isConnected, false);
            await settings.button.click(); assert.equal(settings.dialog.parentNode.className, 'GameModalLayer texture-scrim'); await settings.dialog.querySelector('.SettingsClose').click();
            settings.attachTo(null);
            assert.equal(settings.button, original);
            assert.equal(settings.button.parentNode, document.body);
            assert.equal(settings.button.classList.contains('state-in-area'), false);
            assert.equal(fixedLayer.children.length, 0);
        });


    }
});
