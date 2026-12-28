import assert from 'node:assert/strict';
import { defineSourceTests } from '../helpers/sourceTests.js';

export default defineSourceTests(import.meta.url, {
    async always(t) {
        const { createDocument } = await import("../../src/cardData.js");

        const { createEvaluation, serializeEvaluation } = await import("../../src/effectEvaluation.js");

        const { sortDocumentGoals } = await import("../../src/goalOrdering.js");

        const { installDom, namedButton } = await import("../helpers/dom.js");

        const { deferred, loadOrchestrator } = await import("../helpers/loadOrchestrator.js");

        async function setup(t, { language = 'ja' } = {}) {
            const dom = installDom(t); globalThis.localStorage = { getItem: () => language };
            const settings = createDocument(), evaluation = createEvaluation(), writes = [];
            settings.cards[0].steps[0].goals = [{ material: 'pastel', color: 'red' }, { material: 'brush', color: 'blue' }];
            const icon = value => { const node = document.createElement('span'); node.textContent = JSON.stringify(value); return node; };
            const { mountEvaluationEditor } = await loadOrchestrator(t, new URL('../../src/evaluationEditor.js', import.meta.url), {
                './devtools/cardIcons.js': { effectTypeIcon: icon },
            });
            const { mountEditor } = await loadOrchestrator(t, new URL('../../src/editor.js', import.meta.url), {
                './devtools/cardIcons.js': { goalIcons: icon, effectIcons: icon },
                './evaluationEditor.js': { mountEvaluationEditor },
                './probabilityDisplay.js': { createProbabilityDisplay: () => ({ output: icon, difficultyOutput: icon, controls: () => icon('controls') }) },
            });
            let respond = () => ({ ok: true, json: async () => ({ revision: `saved-${writes.length}` }) });
            const previous = globalThis.fetch;
            globalThis.fetch = async (url, options) => { writes.push({ url, ...options }); return respond(url, options); };
            t.after(() => { globalThis.fetch = previous; });
            mountEditor(dom.root, settings, 'cards-base', { document: evaluation, revision: 'evaluation-base' });
            return { ...dom, settings, evaluation, writes, respond: fn => { respond = fn; },
                save: () => namedButton(dom.root, 'ゲーム設定を保存').click(),
                editMaterial: async checked => {
                    const input = dom.root.querySelector('.MetadataRow').querySelector('input');
                    input.checked = checked; await input.emit('change');
                } };
        }

        await t.test('一覧から編集し、一覧・カード切替後も変更と未保存警告を維持する', async t => {
            const x = await setup(t);
            assert.equal(x.root.querySelector('.EditorLayout').hidden, true);
            await x.root.querySelector('.OverviewCardLink').click();
            assert.equal(x.root.querySelector('.Overview').hidden, true);
            await x.editMaterial(false);
            assert.match(x.root.textContent, /未保存の変更あり/);
            assert.equal((await x.window.emit('beforeunload')).defaultPrevented, true);
            await namedButton(x.root, '全体一覧').click();
            assert.match(x.root.querySelector('.Overview').textContent, /レモンのある静物/);
            await x.root.querySelectorAll('.OverviewCardLink')[1].click();
            await namedButton(x.root, 'A01　レモンのある静物').click();
            assert.equal(x.root.querySelector('.MetadataRow').querySelector('input').checked, false);
            assert.equal(x.root.querySelector('.CardHeading').querySelector('input'), null);
            assert.equal(x.writes.length, 0);
        });

        await t.test('保存待機中は操作を止め、成功後はソート済み目標と保存状態を画面へ反映する', async t => {
            const x = await setup(t), gate = deferred();
            await x.editMaterial(false);
            x.respond(() => gate.promise);
            const saving = x.save();
            assert.equal(x.root.querySelector('.EditorLayout').inert, true);
            assert.equal(x.root.querySelector('.Overview').inert, true);
            assert.match(x.root.querySelector('.Message').textContent, /保存しています/);
            assert.equal(x.writes[0].headers['If-Match'], 'cards-base');
            const expected = sortDocumentGoals(x.settings);
            assert.deepEqual(JSON.parse(x.writes[0].body), expected);
            gate.resolve({ ok: true, json: async () => ({ revision: 'cards-new' }) }); await saving;
            assert.match(x.root.textContent, /ゲーム設定に保存済み/);
            assert.match(x.root.querySelector('.CardDetail').textContent, new RegExp('brush'));
            const goalText = JSON.stringify(expected.cards[0].steps[0].goals);
            assert.ok(x.root.querySelector('.CardDetail').textContent.includes(goalText));
            assert.ok(x.root.querySelector('.Overview').textContent.includes(goalText));
            assert.equal((await x.window.emit('beforeunload')).defaultPrevented, false);
            assert.equal(x.root.querySelector('.EditorLayout').inert, false);
            await x.save(); assert.equal(x.writes.length, 1, '保存済み内容を再送しない');
            await x.editMaterial(true); x.respond(() => ({ ok: true, json: async () => ({ revision: 'cards-latest' }) }));
            await x.save(); assert.equal(x.writes[1].headers['If-Match'], 'cards-new');
        });

        for (const failure of ['network', 'conflict']) await t.test(`カード保存失敗（${failure}）で編集・revisionを保持し操作を復帰する`, async t => {
            const x = await setup(t); await x.editMaterial(false);
            x.respond(() => {
                if (failure === 'network') throw new Error('offline');
                return { ok: false, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ error: '別のタブが更新しました' }) };
            });
            await x.save();
            assert.match(x.root.querySelector('.Message').textContent, /保存できませんでした。編集内容は保持/);
            assert.match(x.root.querySelector('.Message').textContent, failure === 'network' ? /offline/ : /別のタブ/);
            assert.equal(x.root.querySelector('.MetadataRow').querySelector('input').checked, false);
            assert.equal((await x.window.emit('beforeunload')).defaultPrevented, true);
            for (const selector of ['.EditorLayout', '.Overview', '.EvaluationScreen', '.Toolbar']) assert.equal(x.root.querySelector(selector).inert, false);
            x.respond(() => ({ ok: true, json: async () => ({ revision: 'retried' }) }));
            await x.save(); assert.equal(x.writes[1].headers['If-Match'], 'cards-base');
            assert.match(x.root.querySelector('.Message').textContent, /カード設定を保存しました/);
        });

        await t.test('カード保存後の評価保存失敗では部分成功を表示し、再試行は評価だけを保存する', async t => {
            const x = await setup(t); await x.editMaterial(false);
            await namedButton(x.root, '効果の評価設定').click();
            const multiplier = x.root.querySelector('[aria-label="ステップ0の倍率"]');
            multiplier.value = '2'; await multiplier.emit('input');
            const expectedEvaluation = serializeEvaluation(x.evaluation);
            x.respond(url => {
                if (url === '/api/effect-evaluation') throw new Error('評価保存失敗');
                return { ok: true, json: async () => ({ revision: 'cards-new' }) };
            });
            await x.save();
            assert.deepEqual(x.writes.map(write => write.url), ['/api/card-settings', '/api/effect-evaluation']);
            assert.match(x.root.textContent, /カード保存済み・評価設定未保存/);
            assert.match(x.root.querySelector('.Message').textContent, /カード設定は保存済みですが/);
            assert.equal((await x.window.emit('beforeunload')).defaultPrevented, true);
            assert.equal(x.root.querySelector('.EvaluationScreen').inert, false);
            x.respond(() => ({ ok: true, json: async () => ({ revision: 'evaluation-new' }) }));
            await x.save();
            assert.equal(x.writes.length, 3); assert.equal(x.writes[2].url, '/api/effect-evaluation');
            assert.equal(x.writes[2].headers['If-Match'], 'evaluation-base');
            assert.equal(x.writes[2].body, expectedEvaluation);
            assert.equal((await x.window.emit('beforeunload')).defaultPrevented, false);
            multiplier.value = '3'; await multiplier.emit('input'); await x.save();
            assert.equal(x.writes[3].headers['If-Match'], 'evaluation-new');
        });

        await t.test('固定名は一覧・サイドバー・詳細で一致し、保存データに名前を追加しない', async t => {
            const x = await setup(t, {language:'en'});
            assert.match(x.root.querySelector('.Overview').textContent, /レモンのある静物/);
            assert.ok(namedButton(x.root, 'A01　レモンのある静物'));
            assert.match(x.root.querySelector('.CardHeading').textContent, /レモンのある静物/);
            assert.equal(x.root.querySelector('.CardHeading').querySelector('input'), null);
            await x.editMaterial(false); await x.save();
            for (const card of JSON.parse(x.writes[0].body).cards) assert.equal(Object.hasOwn(card, 'name'), false);
        });

        for (const outcome of ['success', 'network', 'conflict', 'evaluation']) await t.test(`save restores all prior inert states: ${outcome}`, async t => {
            const x = await setup(t), gate = deferred();
            await x.editMaterial(false);
            if (outcome === 'evaluation') {
                const input = x.root.querySelector('.EvaluationScreen').querySelector('input');
                input.value = '2'; await input.emit('input');
            }
            const regions = [...x.root.querySelectorAll('.Toolbar'), x.root.querySelector('.EditorLayout'), x.root.querySelector('.Overview'), x.root.querySelector('.EvaluationScreen')];
            assert.ok(regions.every(Boolean));
            regions.forEach((node, index) => { node.inert = index % 2 === 0; });
            const previous = regions.map(node => node.inert);
            x.respond(async url => {
                await gate.promise;
                if (outcome === 'network') throw new Error('offline');
                if (outcome === 'conflict' || outcome === 'evaluation' && url.includes('effect-evaluation'))
                    return { ok: false, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ error: 'conflict' }) };
                return { ok: true, json: async () => ({ revision: 'new' }) };
            });
            const saving = x.save();
            assert.ok(regions.every(node => node.inert));
            gate.resolve(); await saving;
            assert.deepEqual(regions.map(node => node.inert), previous);
            if (outcome === 'evaluation') assert.equal(x.writes.length, 2);
        });
    },
});
