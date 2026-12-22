"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isCursorOverPetControl = isCursorOverPetControl;
exports.getPetWindowShape = getPetWindowShape;
function contains(point, rectangle) {
    return point.x >= rectangle.x
        && point.x <= rectangle.x + rectangle.width
        && point.y >= rectangle.y
        && point.y <= rectangle.y + rectangle.height;
}
function isCursorOverPetControl(cursor, windowBounds, petSize) {
    return getPetWindowShape(windowBounds.width, windowBounds.height, petSize, false)
        .some((region) => contains(cursor, {
        ...region,
        x: windowBounds.x + region.x,
        y: windowBounds.y + region.y,
    }));
}
function getPetWindowShape(windowWidth, windowHeight, petSize, speechVisible) {
    const characterWidth = Math.max(150, Math.min(Math.round(petSize * 1.05), 230));
    const regions = [
        {
            x: Math.round((windowWidth - characterWidth) / 2),
            y: windowHeight - 20 - petSize,
            width: characterWidth,
            height: petSize + 6,
        },
    ];
    if (speechVisible)
        regions.push({ x: 18, y: 0, width: windowWidth - 36, height: 76 });
    return regions;
}
