"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WALK_SPEED_PX_PER_SECOND = exports.WALK_CYCLE_DISTANCE_PX = exports.WALK_FRAME_DURATION_MS = void 0;
exports.getWalkPixelStep = getWalkPixelStep;
exports.WALK_FRAME_DURATION_MS = 112;
exports.WALK_CYCLE_DISTANCE_PX = 48;
exports.WALK_SPEED_PX_PER_SECOND = exports.WALK_CYCLE_DISTANCE_PX / (exports.WALK_FRAME_DURATION_MS * 8 / 1_000);
function getWalkPixelStep(carry, elapsedMs) {
    const distance = carry + exports.WALK_SPEED_PX_PER_SECOND * elapsedMs / 1_000;
    const pixels = Math.floor(distance + 1e-9);
    return { pixels, carry: distance - pixels };
}
