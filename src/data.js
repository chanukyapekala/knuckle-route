// Tunable game data: stages, rivals, weapons, upgrades. Start here when balancing.
const KR = (window.KR = {});

KR.STAGES = [
  { name: 'Harbour Run', road: 'Route 7', blurb: 'Early light, easy bends, sleepy traffic.',
    segs: 4200, seed: 11, curve: 2.6, hill: 900, pace: 8700, traffic: 5, moose: 0, patrol: false, grip: 1,
    props: ['cabin', 'spruce', 'birch', 'rock'], density: 0.35,
    pal: { sky: ['#3b6ea8', '#f2b48c', '#ffe3b0'], sun: '#fff3cf', sunX: .7, hills: ['#7d8fb0', '#566f86', '#3b5a55'], grass: ['#5e8a4c', '#588247'], road: ['#5b5f69', '#565a64'], shoulder: '#a39a86', line: '#f6f4ea', fog: '#e8c3a0' } },
  { name: 'Birch Mile', road: 'Route 24', blurb: 'Autumn forest. Moose do not check mirrors.',
    segs: 4800, seed: 23, curve: 3.6, hill: 1500, pace: 9300, traffic: 6, moose: 5, patrol: false, grip: 1,
    props: ['birchA', 'birchA', 'spruce', 'rock', 'cabin'], density: 0.6,
    pal: { sky: ['#6d8fae', '#cfd6cf', '#f4e2bd'], sun: '#ffffff', sunX: .25, hills: ['#a8a58f', '#a9743a', '#7a4a26'], grass: ['#a3843f', '#987a39'], road: ['#4f5058', '#4a4b53'], shoulder: '#8f7a55', line: '#f6f4ea', fog: '#dcd7c2' } },
  { name: 'Lake Causeway', road: 'Route 62', blurb: 'Midnight sun over water. The patrol is out.',
    segs: 5200, seed: 37, curve: 4.2, hill: 1100, pace: 9900, traffic: 8, moose: 2, patrol: true, grip: 1,
    props: ['rock', 'birch', 'cabin', 'reed', 'reed'], density: 0.4, water: true,
    pal: { sky: ['#5a3f7a', '#e0637a', '#ffc27a'], sun: '#ffe9a8', sunX: .5, hills: ['#8a5480', '#5f3b66', '#3c2a4e'], grass: ['#3f6f86', '#3a677d'], road: ['#4c4656', '#474151'], shoulder: '#8b7466', line: '#ffe9c9', fog: '#f0977f' } },
  { name: 'Fell Pass', road: 'Route 93', blurb: 'Snow, big crests, half the grip.',
    segs: 5600, seed: 59, curve: 4.4, hill: 2600, pace: 10300, traffic: 7, moose: 6, patrol: true, grip: .78, snow: true,
    props: ['spruceS', 'spruceS', 'rockS', 'cabinS'], density: 0.5,
    pal: { sky: ['#8fb2cf', '#c9dbe6', '#f3f3f0'], sun: '#ffffff', sunX: .8, hills: ['#c4d5e2', '#a3bccf', '#7f9bb0'], grass: ['#eef4f7', '#e2ebf0'], road: ['#6d7681', '#67707b'], shoulder: '#cfd9df', line: '#ffd23c', fog: '#dfe9ee' } },
  { name: 'Ring Road Midnight', road: 'Ring 0', blurb: 'City lights, heavy traffic, everyone angry.',
    segs: 6200, seed: 83, curve: 4.8, hill: 1300, pace: 11000, traffic: 11, moose: 0, patrol: true, grip: 1, night: true,
    props: ['tower', 'tower', 'lamp', 'lamp', 'spruce'], density: 0.6,
    pal: { sky: ['#050a1c', '#10264a', '#3a4a6e'], sun: null, sunX: .5, hills: ['#1b2c4c', '#13213b', '#0c1629'], grass: ['#1f2f33', '#1b2a2e'], road: ['#3a3f4c', '#363b47'], shoulder: '#58554f', line: '#ffe28a', fog: '#15223d' } },
];

KR.RIVALS = [
  { name: 'Magpie',        jacket: '#e9e9ee', helmet: '#16181d', bike: '#16181d', skill: 1.02, aggr: .5 },
  { name: 'Vera Volt',     jacket: '#ffd21f', helmet: '#2a2350', bike: '#5b3fd1', skill: 1.0,  aggr: .7 },
  { name: 'Countess',      jacket: '#7b1e3a', helmet: '#e8d9c0', bike: '#3a0d1c', skill: .985, aggr: .4 },
  { name: 'Needles',       jacket: '#2f7d4f', helmet: '#c9f24b', bike: '#1e4a35', skill: .97,  aggr: .9 },
  { name: 'Juno Jinx',     jacket: '#f06aa7', helmet: '#4dd0e1', bike: '#22626e', skill: .955, aggr: .6 },
  { name: 'Rusty Halme',   jacket: '#b3561f', helmet: '#d9cdb4', bike: '#6b3414', skill: .94,  aggr: .8, weapon: 'stick' },
  { name: 'Big Olli',      jacket: '#33476b', helmet: '#c2392b', bike: '#1f2b42', skill: .925, aggr: 1,  weapon: 'fish', hp: 130 },
  { name: 'Tar Pit Pete',  jacket: '#2b2b2f', helmet: '#8c8f96', bike: '#4a4b52', skill: .91,  aggr: .9 },
  { name: 'Old Kettle',    jacket: '#8a8f7a', helmet: '#b5522b', bike: '#7c7f6a', skill: .89,  aggr: .3 },
];
KR.PLAYER_LOOK = { jacket: '#d8232a', helmet: '#ffffff', bike: '#0b57b5' };
KR.PATROL_LOOK = { jacket: '#123a7a', helmet: '#ffffff', bike: '#f2f4f7' };

KR.WEAPONS = {
  stick: { name: 'Hockey stick', dmg: 24, range: .56, uses: 8 },
  fish:  { name: 'Frozen pike',  dmg: 30, range: .46, uses: 6 },
};

KR.UPGRADES = {
  engine: { name: 'Engine', desc: 'Higher top speed and pull' },
  tyres:  { name: 'Tyres',  desc: 'Holds the road in bends' },
  frame:  { name: 'Frame',  desc: 'Bike survives bigger crashes' },
  armour: { name: 'Leathers', desc: 'Punches hurt less' },
};
KR.UP_MAX = 4;
KR.upCost = l => 600 * (l + 1);
KR.PRIZES = [1200, 900, 700, 500, 250, 150, 100, 50, 0, 0];
KR.QUALIFY = 4;

KR.rng = seed => () => { // mulberry32
  seed |= 0; seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
KR.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
KR.lerp = (a, b, t) => a + (b - a) * t;
const _hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
KR.mix = (a, b, t) => { a = _hex(a); b = _hex(b); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
