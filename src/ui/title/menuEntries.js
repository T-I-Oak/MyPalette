const artwork = name => `${import.meta.env.BASE_URL}assets/title/${name}`;

export const titleMenuEntries = [
    { id: 'start', label: 'ゲーム開始', artwork: artwork('start-painting.webp'), unlocked: true },
    { id: 'records', label: '記録', artwork: artwork('records-painting.png'), unlocked: false },
    { id: 'gallery', label: 'ギャラリー', artwork: artwork('gallery-painting.png'), unlocked: false },
];
