"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AUTO_NIGHT_ACTIONS = exports.AUTO_DAY_ACTIONS = void 0;
exports.chooseAutoAction = chooseAutoAction;
exports.getAutoActionDuration = getAutoActionDuration;
exports.getArrivalResolution = getArrivalResolution;
exports.AUTO_DAY_ACTIONS = [
    'idle', 'idle', 'sit', 'sit', 'read', 'pout', 'walk', 'walk', 'jump',
];
exports.AUTO_NIGHT_ACTIONS = [
    'sleep', 'sleep', 'sleep', 'idle', 'sit', 'pout',
];
const MOVING_RANGES = {
    quiet: [12_000, 22_000],
    normal: [7_000, 14_000],
    lively: [4_000, 8_000],
};
const STATIONARY_RANGES = {
    quiet: [30_000, 52_000],
    normal: [18_000, 36_000],
    lively: [10_000, 22_000],
};
function chooseAutoAction(hour, random = Math.random()) {
    const actions = hour >= 23 || hour < 7 ? exports.AUTO_NIGHT_ACTIONS : exports.AUTO_DAY_ACTIONS;
    const index = Math.min(actions.length - 1, Math.floor(Math.max(0, random) * actions.length));
    return actions[index];
}
function getAutoActionDuration(behavior, action, random = Math.random()) {
    const isLocomotion = action === 'walk' || action === 'jump';
    const [minimum, maximum] = (isLocomotion ? MOVING_RANGES : STATIONARY_RANGES)[behavior];
    const ratio = Math.min(1, Math.max(0, random));
    return minimum + ratio * (maximum - minimum);
}
function getArrivalResolution(mode) {
    return mode === 'auto' || mode === 'roam' ? 'decide' : 'hold';
}
