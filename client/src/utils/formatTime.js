// 24-hour "HH:MM" -> 12-hour "h:MM AM/PM" ("19:30" -> "7:30 PM", "09:00" -> "9:00 AM").
// Invalid / empty / non-string -> '' (data stays 24-hour on the server; this is display only).
function formatTime12(value) {
  if (typeof value !== 'string') return '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return '';
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return '';
  const meridiem = hours >= 12 ? 'PM' : 'AM';
  const hours12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hours12}:${match[2]} ${meridiem}`;
}

export { formatTime12 };
