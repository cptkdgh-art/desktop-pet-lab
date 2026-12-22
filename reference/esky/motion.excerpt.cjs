function resolveOutfit(outfit, now = new Date()) {
    if (outfit !== 'auto')
        return outfit;
    const hour = now.getHours();
    if (hour >= 22 || hour < 8)
        return 'pajamas';
    if (hour >= 18)
        return 'hoodie';
    if (now.getDay() === 0 || now.getDay() === 6)
        return 'gothic';
    return 'cardigan';
}
function getMotionState() {
    const outfit = smokeOutfit ?? resolveOutfit(store.getState().settings.outfit);
    return { action: currentAction, direction, outfit };
}
function broadcastState() {
    const state = store.getState();
    updatePetWindowShape(state.settings.size);
    petWindow?.webContents.send('state:changed', state);
    settingsWindow?.webContents.send('state:changed', state);
    petWindow?.webContents.send('pet:motion', getMotionState());
}
function setAction(action, durationMs) {
    if (action !== 'turn' && isTurning)
        cancelTurn();
    if (action !== 'walk' && action !== 'jump' && action !== 'turn')
        roamTargetX = null;
    currentAction = action;
    if (action !== 'walk' && action !== 'jump' && action !== 'turn')
        walkPixelCarry = 0;
    nextDecisionAt = Date.now() + durationMs;
    petWindow?.webContents.send('pet:motion', getMotionState());
}
function startDirectedMotion(action, minimumDurationMs) {
    if (!petWindow)
        return setAction(action, minimumDurationMs);
    const bounds = petWindow.getBounds();
    const display = electron_1.screen.getDisplayMatching(bounds);
    const minimumX = display.workArea.x - 40;
    const maximumX = display.workArea.x + display.workArea.width - bounds.width + 40;
    const leftRoom = bounds.x - minimumX;
    const rightRoom = maximumX - bounds.x;
    const directions = [
        ...(leftRoom >= 120 ? [-1] : []),
        ...(rightRoom >= 120 ? [1] : []),
    ];
    const desiredDirection = directions.length
        ? directions[Math.floor(Math.random() * directions.length)]
        : direction;
    const availableRoom = desiredDirection === 1 ? rightRoom : leftRoom;
    const distance = Math.min(availableRoom, 140 + Math.random() * 260);
    roamTargetX = Math.round(bounds.x + desiredDirection * distance);
    const travelDuration = (distance / walk_physics_1.WALK_SPEED_PX_PER_SECOND) * 1_000 + 900;
    const needsTurn = desiredDirection !== direction;
    setAction(action, Math.max(minimumDurationMs, travelDuration + (needsTurn ? TURN_DURATION_MS : 0)));
    if (needsTurn)
        turnAround(action);
}
function makeDecision() {
    if (behaviorMode === 'roam') {
        const roamingActions = ['walk', 'walk', 'walk', 'jump', 'idle', 'sit', 'read'];
        const action = roamingActions[Math.floor(Math.random() * roamingActions.length)];
        const duration = 2_500 + Math.random() * 5_500;
        return action === 'walk' || action === 'jump'
            ? startDirectedMotion(action, duration)
            : setAction(action, duration);
    }
    if (behaviorMode !== 'auto') {
        roamTargetX = null;
        return setAction(behaviorMode, 60_000);
    }
    const settings = store.getState().settings;
    if ((0, reminders_1.isQuietTime)(settings))
        return setAction('sleep', 60_000);
    const action = (0, behavior_policy_1.chooseAutoAction)(new Date().getHours());
    const duration = (0, behavior_policy_1.getAutoActionDuration)(settings.behavior, action);
    if (action === 'walk')
        startDirectedMotion(action, duration);
    else {
        roamTargetX = null;
        setAction(action, duration);
    }
}
function cancelTurn() {
    if (turnTimer)
        clearTimeout(turnTimer);
    turnTimer = undefined;
    isTurning = false;
}
function turnAround(resumeAction = 'walk') {
    if (isTurning || currentAction !== resumeAction)
        return;
    isTurning = true;
    const resumeUntil = nextDecisionAt;
    setAction('turn', TURN_DURATION_MS + MOTION_TICK_MS);
    turnTimer = setTimeout(() => {
        direction = direction === 1 ? -1 : 1;
        walkPixelCarry = 0;
        isTurning = false;
        turnTimer = undefined;
        setAction(resumeAction, Math.max(800, resumeUntil - Date.now()));
    }, TURN_DURATION_MS);
}
function movePet() {
    const isDirectedMotion = currentAction === 'walk' || (currentAction === 'jump' && roamTargetX !== null);
    if (!petWindow || isDragging || isTurning || !isDirectedMotion)
        return;
    const bounds = petWindow.getBounds();
    const display = electron_1.screen.getDisplayMatching(bounds);
    const minimumX = display.workArea.x - 40;
    const maximumX = display.workArea.x + display.workArea.width - bounds.width + 40;
    const step = (0, walk_physics_1.getWalkPixelStep)(walkPixelCarry, MOTION_TICK_MS);
    walkPixelCarry = step.carry;
    if (step.pixels === 0)
        return;
    const nextX = Math.max(minimumX, Math.min(maximumX, bounds.x + direction * step.pixels));
    if (roamTargetX !== null) {
        const reachedTarget = direction === 1 ? nextX >= roamTargetX : nextX <= roamTargetX;
        if (reachedTarget) {
            petWindow.setPosition(roamTargetX, bounds.y, false);
            roamTargetX = null;
            if ((0, behavior_policy_1.getArrivalResolution)(behaviorMode) === 'decide')
                makeDecision();
            return;
        }
    }
    petWindow.setPosition(Math.round(nextX), bounds.y, false);
    if (nextX === minimumX || nextX === maximumX)
        turnAround(currentAction);
}
