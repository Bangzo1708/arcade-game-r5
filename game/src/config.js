// VOIDFORGE — tuning constants. One place holds every number that shapes how the game
// feels, so balancing is editing values here, never hunting through logic files.
export const VIEW = { width: 960, height: 600 };

export const SHIP = {
  radius: 14,
  thrust: 640, // acceleration while a move key is held
  drag: 0.9, // velocity lost per second when not thrusting
  maxSpeed: 360,
  fireInterval: 0.13, // seconds between shots
  bulletSpeed: 580,
  bulletLife: 0.85,
  bulletRadius: 4,
  invulnerableSeconds: 2.0, // blinking safe window after a hit
  respawnClearRadius: 130, // crystals inside this ring are vaporised on a hit
};

export const CRYSTAL = {
  // Big crystals are slow targets worth little; each one splits, so the real points
  // live in the small, fast shards of them. Risk pays: small = 4x the big one's value.
  big: { radius: 46, hp: 3, speed: 52, value: 50, sides: 7, color: '#ff5d8f' },
  medium: { radius: 28, hp: 2, speed: 88, value: 100, sides: 6, color: '#ffb020' },
  small: { radius: 16, hp: 1, speed: 126, value: 200, sides: 5, color: '#37e6ff' },
};

export const GAME = {
  startLives: 3,
  comboWindowSeconds: 2.5, // a kill inside this window after the last one raises the combo
  maxCombo: 8,
  shardChance: 0.6, // small crystals drop a bonus shard this often
  shardValue: 25,
  shardLifeSeconds: 6,
  shardMagnetRadius: 120,
  waveBonus: 250, // times the wave number, paid when a wave is cleared
  spawnIntervalSeconds: 0.55, // seconds between crystals entering at a wave's start
  surgeIntervalSeconds: 8, // a wave keeps sending pairs while it lasts
  surgeExtraPerWave: 6, // ...but only this many extra crystals per wave, so every wave can end
  maxCrystalsOnScreen: 26,
  speedGrowthPerWave: 0.12, // crystals get this much faster every wave
};

export const COLORS = {
  background: '#070a1a',
  nebulaA: 'rgba(88, 40, 180, 0.20)',
  nebulaB: 'rgba(20, 120, 160, 0.16)',
  nebulaC: 'rgba(200, 40, 90, 0.12)',
  hudText: '#f2f6ff',
  hudDim: '#9fb2d8',
  accent: '#ffd23e',
  danger: '#ff4d6d',
  ship: '#eaf6ff',
  shipGlow: '#37e6ff',
  bullet: '#ffe9a8',
};

// Chosen concept: VOIDFORGE. Three candidates were weighed — VOIDFORGE (twin-stick crystal
// shooter, picked), NEON SERPENT (light-trail snake, too generic, every arcade field has one)
// and EMBER CATCH (catch falling embers, too close to a plain dodge-and-collect). VOIDFORGE
// won because it is fun inside ten seconds (shoot, shatter, combo climbs at once), its score
// and risk are obvious (small crystals pay 4x, shards tempt you into danger), mouse-aim plus
// thrust steering feels instant, and a shattering crystal field looks nothing like a generic
// arcade clone on the screenshot sheet.
