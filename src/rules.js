// The rules both sides must agree on. The browser and the server import this same file, so the
// score you see is the score that counts.
export const TEAM_MAX = 4;
export const VALUE = { paral: 1, manjakoori: 2, karimeen: 3, varaal: 5, kuyil: 10, chemmeen: 12, thilapia: 3 };
export const KINDS = Object.keys(VALUE);
export const CHICK_POINTS = 15; // for every young bird led safely out of the flood
const DAY = 864e5, IST = 5.5 * 36e5; // days and weeks turn at midnight in Kerala
export const dayNo = (now) => Math.floor((now + IST) / DAY);
export const dayOf = (now) => new Date(now + 198e5).toISOString().slice(0, 10); // the date in India
export const weekNo = (now) => Math.floor((dayNo(now) + 3) / 7); // Monday to Sunday
export const daysLeft = (now) => 7 - ((dayNo(now) + 3) % 7);
const mix = (n) => { let t = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); t = Math.imul(t ^ (t >>> 12), 0x297a2d39); return (t ^ (t >>> 15)) >>> 0; };
const VISITS = [['crane', 'A lost crane is resting near the hanging bridge', 470], ['egret', 'Egrets are gathering below the Areekode bridge', -190], ['stork', 'A stork is fishing by the lotus beds', 205], ['kuyil', 'Big kuyil are running in the upper gorge', 330], ['crane', 'A crane has been seen on the sand below the lower bridge', -450]];
// Every player in the world gets the same river on the same day.
export function today(now) { const d = dayNo(now), v = VISITS[mix(d * 7 + 3) % VISITS.length]; return { day: d, fish: ['paral', 'manjakoori', 'karimeen', 'varaal'][mix(d) % 4], visitor: v[0], news: v[1], z: v[2] }; }
// A fish with plastic in it feeds nobody: one point, whatever it was.
// One starved of air under the water weeds is worth nothing at all; let go in open water, it recovers.
// A fish from a fisherman's basket: this much on top, for the risk.
export const STEAL_POINTS = 15, CUT_POINTS = 10; // and for biting a friend out of a net
// Opening the trap across the stream, so that the breeding fish get through: points now, and more young fish in the river for two days.
export const RUN_POINTS = 8, FRY_DAYS = 2;
// A fish full of eggs, carried to the shallows and let go, pays well, and her young fill the river for some hours.
// Brought home she is one meal like any other. A fish too small to have bred costs points when it is eaten.
export const SPAWN_POINTS = 5, SPAWN_REST = 12e3, SMALL_COST = 3;
// Fine flying: a narrow gap at speed, touching nothing, pays 1 to 5. A bird has so much daring in it: 20 points
// saved up at most, one more every 15 seconds, so that nobody can circle one bridge to the top of the board.
export const SKILL_MOST = 5, SKILL_STORE = 20, SKILL_REST = 15e3;
// Flying hard into something solid costs 1 to 3 points: your own, never your friends', and never below zero.
export const CRASH_MOST = 3;
export const crash = (harm) => (harm < 0.055 ? 1 : harm < 0.085 ? 2 : CRASH_MOST), crashCost = (n, ...left) => (Number.isInteger(n) && n > 0 ? Math.max(0, Math.min(n, CRASH_MOST, ...left)) : 0);
export function dare(me, n, now) { const have = Math.min(SKILL_STORE, (me.dare ?? SKILL_STORE) + Math.max(0, now - (me.dareAt || now)) / SKILL_REST), got = Number.isInteger(n) && n > 0 ? Math.min(n, SKILL_MOST, Math.floor(have)) : 0; me.dare = have - got; me.dareAt = now; return got; }
// ---- the family and the Realm
// The first bird to bring the mate three fine fish (worth 3 or more) keeps the family that season, and earns a little
// more for all it does at the nest. Every level of the season pays everybody who is flying.
// One thing done in the story of a season (see tales.js), and the most a Realm can be paid for in one season.
export const TASK_POINTS = 3, TASK_MOST = 45;
export const GRAND = 3, KEEPER_POINTS = 2, BUILD_POINTS = 2, WARM_POINTS = 2, STEP_POINTS = [0, 5, 8, 12, 15], SEASON_POINTS = 25;
export const grand = (d) => !d.weak && !d.young && !d.sick && !d.ripe && (VALUE[d.k] || 0) >= GRAND;
// A Realm's level comes from every point it ever earned. It never goes down, whatever the weekly board says.
// How sharp the dangers are at a Realm's level: 0 up to level 2, 1 from level 15 on. Eagle, fishermen and pond owner use it.
export const toughAt = (level) => Math.min(1, Math.max(0, (level - 2) / 13));
export const levelFrom = (n) => 25 * n * (n - 1), levelOf = (life) => Math.max(1, Math.floor((1 + Math.sqrt(1 + Math.max(0, life || 0) * 4 / 25)) / 2 + 1e-9));
const LEVELS = ['First perch', 'Small burrow', 'Warm nest', 'Safe bank', 'Shady bend', 'Ferry landing', 'River island', 'Clear stream', 'Wide water', 'Living river', 'Upper river', 'Rock gate', 'Teak shade', 'Golden sand'];
export const levelName = (n) => LEVELS[Math.min(n, LEVELS.length) - 1];
export const hatch = (r, now) => { r.fry = Math.min(Math.max(r.fry || 0, now) + 6 * 36e5, now + FRY_DAYS * 864e5); };
export const points = (kind, planned, now, sick, weak) => (weak ? 0 : sick ? 1 : (VALUE[kind] || 0) * (planned ? 2 : 1) + (today(now).fish === kind ? 2 : 0));

// Rude words anywhere, or only as a whole word when they also sit inside ordinary names (Ishita, Kunnathur).
const BAD = /f+u+c+k|cunt|n[i1]gg[ea]|b[i1]tch/i, BADWORD = /(^|[^a-z])(sh[i1]t|rape|porn|dick|pussy|slut|whore|myr[ei]?|poor[i1]|thend[i1]|kunna)([^a-z]|$)/i;
// Names also appear on the public board, so links and addresses are taken apart.
// A message in a friend's own words, made safe to show: one line, no invisible tricks, not too long. Letters of every
// language stay whole, with the joiners that Malayalam and many emoji need.
export const WORDS_MAX = 60;
export function tidy(text, most = WORDS_MAX) { return typeof text !== 'string' || text.length > Math.max(400, most * 2) ? '' : [...text.replace(/[\p{Cc}\u2028\u2029\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu, ' ').replace(/(\p{M}{4})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, most).join('').trim(); }
export function clean(text, max, fallback) {
  const s = String(text ?? '').normalize('NFC').replace(/[\p{C}<>&"'`\\]/gu, '').replace(/https?:|www\.|[/@]|\.(?=[a-z]{2,})/gi, ' ').replace(/\s+/g, ' ').trim(), t = [...s].slice(0, max).join('').trim();
  return !t || BAD.test(t.replace(/[\s._-]/g, '')) || BADWORD.test(t) ? fallback : t;
}
export const CODE = /^[A-HJ-NP-Z2-9]{7}$/;
export function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(7)); return [...b].map((v) => A[v % 32]).join(''); }

// ---------------------------------------------------------------- the health of the river
// Fourteen stretches of 100 m, each from 0 (choked) to 1 (clean). New litter drifts down every real
// day, so a river stays healthy only while somebody looks after it. The amounts are invented for
// the game; they are not a survey of the real places.
export const ZONES = 14, LITTER_POINTS = 2;
export const zoneOf = (z) => Math.max(0, Math.min(ZONES - 1, Math.floor((700 - z) / 100))); // 0 is furthest upstream
export const zoneMid = (i) => 650 - i * 100;
// Water hyacinth chokes three of the stretches. It grows on what drains into the river, so it creeps back,
// slowly where the water is clean and the drain has a net. Where it grows in the game is invented too.
export const BLOOM = [4, 9, 12], WEED0 = { 4: 0.7, 9: 0.9, 12: 0.8 }, FREE_POINTS = 1;
const weeds = () => Array.from({ length: ZONES }, (_, i) => WEED0[i] || 0);
export const WORKS = {
  day: { name: 'Village clean-up day', cost: 30, tell: 'Everyone comes down with sacks. This stretch gets much cleaner today.' },
  net: { name: 'Net across the drain', cost: 60, tell: 'For 30 days, litter and water weeds return to this stretch four times more slowly.' },
  reeds: { name: 'Plant reeds', cost: 45, tell: 'Shelter for young fish. For 30 days, more fish live here.' },
  weed: { name: 'Pull out the water hyacinth', cost: 35, tell: 'Boats haul half of it out for compost. Light and air return, and the fish grow strong. In clean water it comes back slowly.' },
};
export const newRiver = (now) => ({ clean: Array.from({ length: ZONES }, (_, i) => 0.22 + (mix(i * 31 + 7) % 100) / 100 * 0.2), net: Array(ZONES).fill(0), reeds: Array(ZONES).fill(0), weed: weeds(), purse: 0, picked: 0, at: now });
export function age(r, now) { const d = Math.max(0, Math.min((now - r.at) / DAY, 60)); for (let i = 0; i < ZONES; i++) r.clean[i] = Math.max(0.12, r.clean[i] - 0.05 * d * (r.net[i] > now ? 0.25 : 1)); if (!Array.isArray(r.weed)) r.weed = weeds(); for (const i of BLOOM) r.weed[i] = Math.min(0.95, Math.max(0.04, r.weed[i]) + 0.04 * d * (1.4 - r.clean[i]) * (r.net[i] > now ? 0.25 : 1)); r.at = now; return r; }
export function putBack(r, zone, now) { age(r, now); r.clean[zone] = Math.min(1, r.clean[zone] + 0.035); r.picked++; r.purse += LITTER_POINTS; }
export function build(r, what, zone, now) { const w = Object.hasOwn(WORKS, what) && Number.isInteger(zone) ? WORKS[what] : null; age(r, now); if (!w || !(zone >= 0 && zone < ZONES) || r.purse < w.cost || (what === 'weed' && r.weed[zone] < 0.1) || ((what === 'net' || what === 'reeds') && r[what][zone] > now + 5 * DAY) || (what === 'day' && r.clean[zone] > 0.95)) return false; r.purse -= w.cost; if (what === 'day') r.clean[zone] = Math.min(1, r.clean[zone] + 0.4); else if (what === 'weed') r.weed[zone] = Math.max(0.04, r.weed[zone] - 0.45); else r[what][zone] = now + 30 * DAY; return true; }
export const health = (r) => r.clean.reduce((a, b, i) => a + b * (1 - 0.6 * ((r.weed && r.weed[i]) || 0)), 0) / ZONES;
export const fishShare = (r, zone, now) => Math.min(1, 0.28 + 0.72 * r.clean[zone] + (r.reeds[zone] > now ? 0.2 : 0) + (r.fry > now ? 0.12 : 0)); // of all the fish that could live here
