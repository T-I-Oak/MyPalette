import { readDocument, readDocumentResult, serializeDocument } from './cardData.js';

export function revision(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return (hash >>> 0).toString(16);
}

export async function loadSettings(fetcher = fetch) {
    return loadSettingsFile(cardsUrl(), readDocument, fetcher);
}
function cardsUrl() {
    return `${import.meta.env?.BASE_URL ?? '/'}data/cards.json`;
}

export async function loadSettingsResult(fetcher = fetch) {
    const request = fetcher(cardsUrl(), { cache: 'no-store' });
    let response;
    try {
        response = await request;
    } catch (error) {
        // Fetch rejects with TypeError when the request fails at the network layer.
        if (!(error instanceof TypeError)) throw error;
        return { ok: false, error };
    }
    if (!response.ok) return { ok: false };

    const body = response.text();
    let text;
    try {
        text = await body;
    } catch (error) {
        // An interrupted or unreadable response body rejects while being consumed.
        if (!(error instanceof TypeError) && !(error instanceof DOMException && error.name === 'AbortError')) throw error;
        return { ok: false, error };
    }
    return readDocumentResult(text);
}

export async function loadSettingsFile(url, reader, fetcher = fetch) {
    const response = await fetcher(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('ゲーム設定を読み込めませんでした。再読み込みしてください。');
    const text = await response.text();
    return { document: reader(text), revision: revision(text) };
}

export async function saveSettings(document, savedRevision, fetcher = fetch) {
    return saveSettingsFile('/api/card-settings', serializeDocument(document), savedRevision, fetcher);
}
export async function saveSettingsFile(url, body, savedRevision, fetcher = fetch) {
    const response = await fetcher(url, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'If-Match': savedRevision }, body,
    });
    if (!response.ok) {
        if (response.headers.get('content-type')?.includes('application/json')) throw new Error((await response.json()).error);
        throw new Error('ゲーム設定を保存できませんでした。ローカル開発サーバーで開いてください。');
    }
    return (await response.json()).revision;
}
