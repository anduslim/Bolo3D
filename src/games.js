/* every game, keyed by the name the adventure map and the care dock use */
import { Bath, Dress, Pizza, Teeth } from './games_care.js';
import { Count, Feed, More, Shapes, Letters, Safari, Rocket, Breathe, Stars } from './games_learn.js';
import { Check } from './challenge.js';
import { Spot, Hunt, Steps, Pattern, Add, Sub, Tens, Size, Train, Bigger } from './games_math.js';
import { Puzzle } from './games_verb.js';
import { Zhpics, Lanterns, Brush } from './games_zh.js';
import { Bank, Shop } from './games_street.js';
export const GAMES = {
  bath: Bath, dress: Dress, pizza: Pizza, teeth: Teeth,
  count: Count, feed: Feed, more: More, shapes: Shapes,
  letters: Letters, safari: Safari, rocket: Rocket,
  breathe: Breathe, stars: Stars, check: Check,
  zhpics: Zhpics, lanterns: Lanterns, brush: Brush,
  spot: Spot, hunt: Hunt, steps: Steps, pattern: Pattern, add: Add, sub: Sub, tens: Tens, size: Size, train: Train, bigger: Bigger, puzzle: Puzzle,
  bank: Bank, shop: Shop
};
