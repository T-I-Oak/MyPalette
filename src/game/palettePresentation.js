import { bindText, bindAttribute } from '../ui/localization.js';
import { gameText } from './gameMessages.js';
import { cardMessages } from './cardMessages.js';
import { DiceGroup } from '../dice/DiceGroup.js';
import { DiceScene } from '../dice/DiceScene.js';
import { loadResultGraphics } from '../dice/resultGraphics.js';
import { syncPaletteSnapshot } from './paletteSnapshot.js';
import { rerollTicketCanvas, controlIconElement, goalIconCanvas } from '../icons/render.js';
import {paletteSizeForScale} from '../dice/paletteLayout.js';
import { specialIconCanvas } from '../dice/icons.js';
import { createDiceList } from './diceList.js';
import '../dice/layout.css';
import '../dice/states.css';
import './palette.css';

export function createPalettePresentation(area, host, relayout, resultGraphics) {
    host.classList.add('PaletteArea');
    area.bottomRightOffset = { x: 0, y: 40 };
    const controls = document.createElement('div');
    controls.className = 'PaletteFixedActions';
    controls.addEventListener('pointerdown', event => event.preventDefault(), { passive: false });
    area.fixedLayer.append(controls);
    const rerolls = document.createElement('div');
    rerolls.className = 'PaletteRerolls texture-text-outline texture-text'; rerolls.setAttribute('role', 'img'); rerolls.hidden = true;
    const ticket = rerollTicketCanvas(); ticket.setAttribute('aria-hidden', 'true');
    const quantity = document.createElement('span');
    rerolls.append(ticket, quantity); controls.append(rerolls);
    const searchNotice = document.createElement('output'); searchNotice.className = 'PaletteSearchNotice Surface texture-floating texture-bordered';
    searchNotice.hidden = true; area.fixedLayer.append(searchNotice);
    const name = area.fixedLayer.querySelector('.LayoutAreaName');
    name.hidden = true;
    const viewport = document.createElement('div');
    viewport.className = 'PaletteViewport';
    viewport.setAttribute('role', 'img');
    let scene, group, disposed = false, generation = 0, started = false, snapshot = [];
    let request = null, actions;
    const list = createDiceList(host.closest('.LayoutScreen'), toggleDie, visible => {
        openList.setAttribute('aria-expanded',String(visible));
        openList.setAttribute('aria-pressed',String(visible));
        openList.classList.toggle('state-selected',visible);
        bindAttribute(openList, 'aria-label', () => gameText(openList.getAttribute('aria-expanded') === 'true' ? 'closeDiceList' : 'openDiceList'));
    });
    const openList = document.createElement('button'); openList.type = 'button'; openList.tabIndex = -1;
    openList.className = 'Button DiceListOpen texture-raised texture-bordered'; bindAttribute(openList, 'aria-label', () => gameText(openList.getAttribute('aria-expanded') === 'true' ? 'closeDiceList' : 'openDiceList'));
    openList.setAttribute('aria-expanded','false');
    openList.setAttribute('aria-pressed','false');
    openList.append(controlIconElement('list'));
    const listLabel = document.createElement('span'); bindText(listLabel, () => gameText('diceList')); openList.append(listLabel);
    openList.addEventListener('click',() => list.toggle()); area.fixedLayer.append(openList);
    function toggleDie(id) {
        const ids = actions.toggleDie(id); actions.selectedDice = ids;
        scene?.setSelected(ids); list.select(ids); updateActions();
    }
    let pendingSearch = null;
    let rollScheduled = false;
    const held = new Set();
    const creditMaterials = new Set();
    const notice = document.createElement('div'); notice.className = 'PaletteNotice Surface texture-floating texture-bordered texture-text';
    const noticeText = document.createElement('div');
    noticeText.setAttribute('role', 'status');
    notice.append(noticeText);
    const retry = document.createElement('button'); retry.tabIndex = -1; retry.type = 'button';
    retry.className = 'Button texture-raised texture-bordered'; bindText(retry, () => gameText('reload'));
    retry.addEventListener('click', initialize);
    function updateActions() {
        controls.replaceChildren(rerolls);
        if (!request && actions.diceEffectSelection) {
            const button = document.createElement('button'); button.type = 'button'; button.tabIndex = -1;
            button.className = 'Button PaletteEffectConfirm texture-raised state-attention texture-bordered';
            const selection = actions.diceEffectSelection;
            const count = () => selection.effectType === 'reroll' ? gameText('atLeastOne') : selection.min === 1 ? gameText('oneDie') : gameText('diceCount', { count: selection.min });
            if (selection.effectType === 'reroll' || selection.effectType === 'useDie') {
                bindText(button, () => gameText(selection.effectType === 'reroll' ? 'selectReroll' : 'selectUse', { count: count() }));
                bindAttribute(button, 'aria-label', () => button.textContent);
            } else {
                const effect = selection.effect;
                const target = effect.color ?? effect.material ?? effect.face;
                const icon = effect.type === 'changeSpecialFace' ? specialIconCanvas(effect.face, 32)
                    : goalIconCanvas(effect.type === 'changeColor' ? {color: effect.color} : {material: effect.material}, 32);
                icon.setAttribute('aria-hidden', 'true');
                const before = document.createElement('span'), after = document.createElement('span');
                bindText(before, () => gameText('selectChangeBefore', { count: count() }));
                bindText(after, () => gameText('selectChangeAfter'));
                button.append(before, icon, after);
                bindAttribute(button, 'aria-label', () => gameText('selectChange', { count: count(), target: cardMessages().labels[target] }));
            }
            button.disabled = !actions.canConfirmDiceEffect(); button.dataset.gameAction = '';
            button.addEventListener('click', actions.confirmDiceEffect); controls.append(button); return;
        }
        {
            for (const [text, enabled, handler] of [
                ['rerollAll', actions.canChangeAll(), actions.changeAll],
                ['rerollOne', actions.canChangeOne(), actions.changeOne],
            ]) {
                const button = document.createElement('button'); button.type = 'button'; button.tabIndex = -1;
                button.className = 'Button texture-raised texture-bordered';
                const cost = document.createElement('span'); cost.className = 'RerollCost texture-struck'; cost.setAttribute('aria-hidden', 'true');
                const label = document.createElement('span'); bindText(label, () => gameText(text));
                cost.append(rerollTicketCanvas()); button.append(cost, label);
                bindAttribute(button, 'aria-label', () => gameText('rerollCost', { label: gameText(text) }));
                button.disabled = !!request || !enabled; button.dataset.gameAction = '';
                button.addEventListener('click', handler); controls.append(button);
            }
            if (!request) return;
        }
        if (!rollScheduled && group && request.status === 'ready' && actions.canStartRoll() && !group.dice.some(die => die.readyMotion)) {
            rollScheduled = true;
            queueMicrotask(() => { rollScheduled = false; if (!disposed) performRoll(); });
        }
    }
    async function performRoll() {
        if (!group || request?.status !== 'ready' || !actions.canStartRoll() || group.dice.some(die => die.readyMotion)) return;
        const token = generation, activeGroup = group, id = request.id, ids = [...request.ids];
        const callbacks = actions;
        callbacks.beginRoll(id);
        notice.remove();
        const results = await activeGroup.roll(ids);
        if (disposed || token !== generation) return;
        if (results.some(result => result.status !== 'settled')) throw new Error('全対象の物理ロール結果が必要です。');
        callbacks.completeRoll(id, results);
    }

    async function initialize() {
        started = true;
        const token = ++generation;
        scene?.dispose(); scene = null; group = null;
        retry.remove();
        if (!resultGraphics) {
            bindText(noticeText, () => gameText('loadingMaterials'));
            viewport.replaceChildren(notice);
        }
        let graphics, pendingGroup;
        try {
            graphics = resultGraphics ?? await loadResultGraphics();
            if (disposed || token !== generation) { graphics.dispose(); return; }
            pendingGroup = new DiceGroup({ onFieldResize: () => { resizePalette(); update(); } });
            const next = new DiceScene(viewport, pendingGroup, graphics, updateActions, {
                transparent: true,
                bottomAligned: true,
                draggable: true,
                searchNoticeOptions: { target: searchNotice, emptyOnly: true, palette: true },
                onTap: toggleDie,
                readSize: () => ({ width: area.logicalWidth, height: area.logicalHeight,
                    pixelRatio: Math.min(devicePixelRatio, 2) * area.layoutFrame.scale }),
            });
            scene = next; group = pendingGroup;
            next.setSelected(actions.selectedDice);
            next.renderer.domElement.setAttribute('aria-hidden', 'true');
            syncSnapshot(); notice.remove(); updateActions(); update();
            if (pendingSearch) { next.showFaceSearch(pendingSearch); pendingSearch = null; }
        } catch (error) {
            pendingGroup?.dispose(); graphics?.dispose();
            if (disposed || token !== generation) return;
            console.error(error);
            bindText(noticeText, () => gameText('materialsFailed'));
            notice.append(retry);
            viewport.replaceChildren(notice);
        }
    }
    function resizePalette(notify = true) {
        const size = paletteSizeForScale(group?.fieldScale ?? 1);
        const resized = area.standardWidth !== size.width || area.standardHeight !== size.height;
        area.standardWidth = size.width; area.standardHeight = size.height;
        if (resized && notify) relayout?.();
        return resized;
    }
    function update() {
        if (actions) list.update(snapshot, actions.selectedDice, area.layoutFrame.fixedScale, actions.candidateRequest, actions.acquireCandidate, !actions.waiting);
        if (!viewport.isConnected) return;
        scene?.resize();
    }
    function syncSnapshot() {
        syncPaletteSnapshot(group, snapshot.map(die => held.has(die.id) ? {...die,used:false} : die), request,
            { animateReady: !matchMedia('(prefers-reduced-motion: reduce)').matches });
    }
    function endAchievement() {
        held.clear();
        if (scene) {
            scene.travelling.clear();
            for (const id of creditMaterials) scene.travelling.add(id);
            scene.interactionLocked = false;
        }
        if (group) syncSnapshot();
    }
    return {
        hideCreditMaterials(ids) {
            for (const id of ids) {
                creditMaterials.add(id);
                scene?.travelling.add(id);
            }
        },
        waitReady(signal) {
            return new Promise(resolve => {
                let frame;
                const done = () => { cancelAnimationFrame(frame); signal.removeEventListener('abort', done); resolve(); };
                const tick = () => {
                    if (disposed || signal.aborted || group && group.dice.every(die => die.state === 'ready' && !die.readyMotion)) done();
                    else frame = requestAnimationFrame(tick);
                };
                signal.addEventListener('abort', done, { once: true }); tick();
            });
        },
        searchFaces(condition) {
            list.search(condition);
            if (scene) return scene.showFaceSearch(condition);
            pendingSearch = {...condition};
        },
        beginAchievement(ids) {
            for (const id of ids) held.add(id);
            if (scene) { scene.interactionLocked = true; scene.drag?.cancel(); }
        },
        endAchievement,
        captureMaterial(id) {
            const owner = scene, die = group.get(id), visual = owner.visuals.get(id);
            const element = visual.result.cloneNode(true);
            element.className = `AchievementMaterial${visual.result.classList.contains('state-special') ? ' state-special' : ''}`;
            element.style.cssText = ''; element.removeAttribute('hidden'); element.removeAttribute('data-die-id');
            element.setAttribute('aria-hidden','true');
            const contents = element.querySelector('.DiceResultMotion'); contents.className = 'AchievementMaterialContents';
            const read = () => {
                const rect = viewport.getBoundingClientRect(), scale = rect.width / owner.width;
                const p = owner.project({...die.body.position,y:die.body.position.y-.35}), body = owner.project(die.body.position);
                const size = parseFloat(visual.result.style.width);
                return { x:rect.left+(p.x+parseFloat(visual.result.style.left))*scale,
                    y:rect.top+(p.y+parseFloat(visual.result.style.top)+size/2)*scale,
                    size:size*scale, body:{x:rect.left+body.x*scale,y:rect.top+body.y*scale} };
            };
            return { id, element, read,
                start() { owner.travelling.add(id); visual.result.hidden = true; },
                consume() {
                    if (scene !== owner) return;
                    held.delete(id); die.setConsumed(true); owner.travelling.delete(id); visual.result.hidden = true;
                },
            };
        },
        present(state, callbacks) {
            if (state.phase === 'play' && creditMaterials.size) {
                for (const id of creditMaterials) scene?.travelling.delete(id);
                creditMaterials.clear();
            }
            rerolls.hidden = state.phase === 'awaitingStart';
            quantity.textContent = `×${state.rerolls}`;
            bindAttribute(rerolls, 'aria-label', () => gameText('rerolls', { count: state.rerolls }));
            request = state.rollRequest ? structuredClone(state.rollRequest) : null;
            actions = callbacks;
            const showingDayEnd = state.phase === 'betweenDays' || state.dayEndRequest?.kind === 'cleanup';
            snapshot = structuredClone(showingDayEnd ? state.dayEndDice ?? [] : state.dice);
            const resized=resizePalette(false);
            bindAttribute(viewport, 'aria-label', () => gameText('palette', { dice: snapshot.map(die => gameText('die', {
                lifetime: gameText(die.lifetime), status: gameText(die.used ? 'used' : 'unused'),
                face: die.current === null ? gameText('rollWaiting') : gameText('faceNumber', { index: die.current + 1 }),
            })).join('; ') }));
            if (viewport.parentNode !== host) host.append(viewport);
            if (group) syncSnapshot();
            else if (!started) initialize();
            scene?.setSelected(actions.selectedDice);
            if(resized)relayout?.();
            updateActions(); update();
        },
        update,
        clear() { controls.replaceChildren(); },
        reset() {
            list.reset();
            held.clear();
            creditMaterials.clear();
            pendingSearch = null; searchNotice.hidden = true; searchNotice.replaceChildren();
            generation++; scene?.dispose(); scene = null; group = null;
            snapshot = []; request = null; actions = null; viewport.replaceChildren(); controls.replaceChildren(); rerolls.hidden = true; started = false;
        },
        dispose() { disposed = true; generation++; list.dispose(); openList.remove(); scene?.dispose(); viewport.remove(); controls.remove(); rerolls.remove(); searchNotice.remove(); name.hidden = false; },
    };
}
