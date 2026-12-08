// Seasonal dressing of the store. Today: Yalda. The server (or ?season=off for a demo) can switch it off; the
// left showcase then becomes "best sellers" and the Yalda decor is left out.
const param = new URLSearchParams(location.search).get('season');
export const SEASON = param === 'off' || param === 'none' ? null : param || 'yalda';
