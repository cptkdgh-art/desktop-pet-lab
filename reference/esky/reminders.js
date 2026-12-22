"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isQuietTime = isQuietTime;
exports.validateReminderInput = validateReminderInput;
exports.getDueReminders = getDueReminders;
exports.advanceReminder = advanceReminder;
exports.getReminderMessage = getReminderMessage;
function isQuietTime(settings, now = new Date()) {
    const current = now.getHours() * 60 + now.getMinutes();
    const [startHour, startMinute] = settings.quietStart.split(':').map(Number);
    const [endHour, endMinute] = settings.quietEnd.split(':').map(Number);
    const start = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;
    if (start === end)
        return false;
    return start < end ? current >= start && current < end : current >= start || current < end;
}
function validateReminderInput(input, now = new Date()) {
    const title = input.title.trim();
    const timestamp = new Date(input.at).getTime();
    if (!title || title.length > 60)
        throw new Error('알림 제목은 1자 이상 60자 이하로 적어 줘.');
    if (!Number.isFinite(timestamp))
        throw new Error('알림 시간을 다시 확인해 줘.');
    if (timestamp <= now.getTime())
        throw new Error('현재보다 뒤의 시간을 골라 줘.');
    if (!['todo', 'broadcast'].includes(input.kind))
        throw new Error('알림 종류가 올바르지 않아.');
    if (!['none', 'daily', 'weekly'].includes(input.repeat))
        throw new Error('반복 설정이 올바르지 않아.');
    return { ...input, title, at: new Date(timestamp).toISOString() };
}
function getDueReminders(reminders, now = new Date()) {
    return reminders
        .filter((item) => item.enabled && new Date(item.at).getTime() <= now.getTime())
        .sort((left, right) => left.at.localeCompare(right.at));
}
function advanceReminder(reminder, now) {
    if (reminder.repeat === 'none') {
        return { ...reminder, enabled: false, lastTriggeredAt: now.toISOString() };
    }
    const nextAt = new Date(reminder.at);
    const days = reminder.repeat === 'daily' ? 1 : 7;
    do
        nextAt.setDate(nextAt.getDate() + days);
    while (nextAt <= now);
    return { ...reminder, at: nextAt.toISOString(), lastTriggeredAt: now.toISOString() };
}
function getReminderMessage(reminder) {
    return reminder.kind === 'broadcast'
        ? `방송 준비할 시간이야: ${reminder.title}`
        : `잊으면 안 돼: ${reminder.title}`;
}
