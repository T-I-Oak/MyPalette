// SE 2/3 CSS device size is a reference, not the guaranteed visible browser height.
const phoneViewports = [
    { width: 375, height: 667 }, { width: 667, height: 375 },
    { width: 375, height: 553 }, { width: 667, height: 285 },
    { width: 390, height: 844 }, { width: 844, height: 390 },
];
module.exports = { phoneViewports,
    journalViewports: [{ width: 1200, height: 800 }, { width: 800, height: 1200 }, ...phoneViewports],
    browserUIAssumptions: 'Edge viewport simulation: SE portrait 375×667 minus 114px = 375×553; landscape 667×375 minus 90px = 667×285. These are explicit UI-occupancy scenarios, not measurements of Safari chrome.',
};
