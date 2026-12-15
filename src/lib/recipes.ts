import { newId } from './types';

export type IngredientShape =
  | 'round' | 'cube' | 'leaf' | 'slice' | 'liquid' | 'powder' | 'strand' | 'wedge' | 'bar';

export type StepAction =
  | 'prep' | 'chop' | 'pour' | 'stir' | 'whisk' | 'mix' | 'fry' | 'boil'
  | 'simmer' | 'bake' | 'spread' | 'flip' | 'sprinkle' | 'knead' | 'wait' | 'serve';

export type Vessel = 'bowl' | 'pan' | 'pot' | 'mug' | 'tray' | 'plate' | 'board';

export interface Ingredient {
  id: string;
  name: string;
  amount: string;
  color: string; // hex, drives every drawn piece
  shape: IngredientShape;
}

export interface RecipeStep {
  id: string;
  title: string;
  instruction: string;
  action: StepAction;
  vessel: Vessel;
  seconds: number; // animation playback length for this step
  ingredientIds: string[];
  temp?: string;
  heat?: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  servings: number;
  timeLabel: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  accent: string;
  custom?: boolean;
  ingredients: Ingredient[];
  steps: RecipeStep[];
}

export const ACTIONS: StepAction[] = [
  'prep', 'chop', 'pour', 'stir', 'whisk', 'mix', 'fry', 'boil',
  'simmer', 'bake', 'spread', 'flip', 'sprinkle', 'knead', 'wait', 'serve',
];
export const VESSELS: Vessel[] = ['bowl', 'pan', 'pot', 'mug', 'tray', 'plate', 'board'];
export const SHAPES: IngredientShape[] = ['round', 'cube', 'leaf', 'slice', 'liquid', 'powder', 'strand', 'wedge', 'bar'];

export const ACTION_LABELS: Record<StepAction, string> = {
  prep: 'Prep', chop: 'Chop', pour: 'Pour', stir: 'Stir', whisk: 'Whisk', mix: 'Mix',
  fry: 'Fry', boil: 'Boil', simmer: 'Simmer', bake: 'Bake', spread: 'Spread',
  flip: 'Flip', sprinkle: 'Sprinkle', knead: 'Knead', wait: 'Rest', serve: 'Serve',
};

const ing = (id: string, name: string, amount: string, color: string, shape: IngredientShape): Ingredient =>
  ({ id, name, amount, color, shape });
const step = (
  id: string, title: string, instruction: string, action: StepAction, vessel: Vessel,
  seconds: number, ingredientIds: string[], extra?: { temp?: string; heat?: boolean },
): RecipeStep => ({ id, title, instruction, action, vessel, seconds, ingredientIds, ...extra });

export const BUILTIN_RECIPES: Recipe[] = [
  {
    id: 'pancakes',
    title: 'Fluffy Pancakes',
    description: 'Golden, code-flipped pancakes with berries — whisked, poured and fried live on canvas.',
    servings: 4, timeLabel: '20 min', difficulty: 'Easy', accent: '#f2a541',
    ingredients: [
      ing('flour', 'Flour', '2 cups', '#f3e2c2', 'powder'),
      ing('egg', 'Eggs', '2', '#ffb020', 'round'),
      ing('milk', 'Milk', '1.5 cups', '#fdf6e9', 'liquid'),
      ing('sugar', 'Sugar', '2 tbsp', '#ffffff', 'powder'),
      ing('butter', 'Butter', '30 g', '#ffd94d', 'cube'),
      ing('berries', 'Berries', '1 handful', '#d93a5e', 'round'),
    ],
    steps: [
      step('p1', 'Gather everything', 'Line up the flour, eggs and milk on the counter before you start.', 'prep', 'board', 6, ['flour', 'egg', 'milk']),
      step('p2', 'Whisk the dry ingredients', 'Whisk flour and sugar together in a big bowl until combined.', 'whisk', 'bowl', 8, ['flour', 'sugar']),
      step('p3', 'Pour in the milk & eggs', 'Pour in the milk and crack in the eggs. Watch the stream fill the bowl.', 'pour', 'bowl', 8, ['milk', 'egg']),
      step('p4', 'Whisk into smooth batter', 'Whisk until the batter is smooth and glossy — no lumps left.', 'whisk', 'bowl', 8, []),
      step('p5', 'Melt the butter', 'Heat the pan and melt the butter until it sizzles.', 'fry', 'pan', 7, ['butter'], { heat: true, temp: 'Medium heat' }),
      step('p6', 'Pour the batter', 'Pour a ladle of batter into the hot pan and spread it into a circle.', 'pour', 'pan', 8, []),
      step('p7', 'Flip!', 'When bubbles appear, flip the pancake in one smooth arc.', 'flip', 'pan', 6, [], { heat: true }),
      step('p8', 'Stack & serve', 'Stack the pancakes, add a knob of butter and shower with berries.', 'serve', 'plate', 8, ['berries']),
    ],
  },
  {
    id: 'tomato-pasta',
    title: 'Tomato Basil Pasta',
    description: 'Pasta boiled, tomatoes chopped, garlic fried — then everything simmered together.',
    servings: 3, timeLabel: '25 min', difficulty: 'Easy', accent: '#d95336',
    ingredients: [
      ing('pasta', 'Pasta', '300 g', '#f2c14e', 'strand'),
      ing('tomato', 'Tomatoes', '4', '#d93a2b', 'round'),
      ing('garlic', 'Garlic', '3 cloves', '#efe3c0', 'cube'),
      ing('oil', 'Olive oil', '3 tbsp', '#a8b545', 'liquid'),
      ing('basil', 'Basil', '1 bunch', '#3e9b4f', 'leaf'),
      ing('cheese', 'Parmesan', '40 g', '#f7d774', 'wedge'),
    ],
    steps: [
      step('t1', 'Boil the pasta', 'Salted water at a rolling boil — drop the pasta in and stir.', 'boil', 'pot', 9, ['pasta'], { heat: true, temp: '100°C' }),
      step('t2', 'Chop the tomatoes', 'Roughly chop the tomatoes on the board. Diced pieces pile up as you cut.', 'chop', 'board', 8, ['tomato']),
      step('t3', 'Fry the garlic', 'Warm olive oil and fry sliced garlic until fragrant and golden.', 'fry', 'pan', 7, ['oil', 'garlic'], { heat: true, temp: 'Medium heat' }),
      step('t4', 'Simmer the sauce', 'Add the tomatoes and simmer until the sauce thickens and bubbles.', 'simmer', 'pan', 9, [], { heat: true }),
      step('t5', 'Marry pasta & sauce', 'Toss the drained pasta through the sauce until every strand shines.', 'stir', 'pot', 8, []),
      step('t6', 'Serve with basil', 'Plate it up, then sprinkle torn basil and parmesan over the top.', 'serve', 'plate', 8, ['basil', 'cheese']),
    ],
  },
  {
    id: 'stir-fry',
    title: 'Veggie Stir-Fry',
    description: 'A fast, fiery pan of chopped vegetables glazed in soy — all chopped and tossed in code.',
    servings: 2, timeLabel: '15 min', difficulty: 'Medium', accent: '#4c9e57',
    ingredients: [
      ing('carrot', 'Carrot', '2', '#f2782c', 'wedge'),
      ing('pepper', 'Bell pepper', '1', '#3fae5a', 'cube'),
      ing('onion', 'Onion', '1', '#e8b4e0', 'slice'),
      ing('soy', 'Soy sauce', '4 tbsp', '#6b3a1f', 'liquid'),
      ing('oil2', 'Oil', '2 tbsp', '#e8b84b', 'liquid'),
      ing('rice', 'Steamed rice', '2 bowls', '#ffffff', 'powder'),
    ],
    steps: [
      step('s1', 'Chop the vegetables', 'Cut carrot, pepper and onion into bite-size pieces on the board.', 'chop', 'board', 9, ['carrot', 'pepper', 'onion']),
      step('s2', 'Heat the oil', 'Get the pan ripping hot and swirl in the oil until it shimmers.', 'pour', 'pan', 6, ['oil2'], { heat: true, temp: 'High heat' }),
      step('s3', 'Fry the vegetables', 'Into the hot pan — listen for the sizzle and toss often.', 'fry', 'pan', 9, [], { heat: true, temp: 'High heat' }),
      step('s4', 'Glaze with soy', 'Dash in the soy sauce and watch the vegetables turn glossy.', 'pour', 'pan', 7, ['soy']),
      step('s5', 'Toss everything', 'Toss-stir until coated, charred at the edges and bright.', 'stir', 'pan', 8, []),
      step('s6', 'Serve over rice', 'Spoon the stir-fry over steamed rice and serve immediately.', 'serve', 'plate', 8, ['rice']),
    ],
  },
  {
    id: 'mug-cake',
    title: 'Chocolate Mug Cake',
    description: 'A single mug, a microwave’s worth of patience, and a molten chocolate cake in minutes.',
    servings: 1, timeLabel: '10 min', difficulty: 'Easy', accent: '#8a5a34',
    ingredients: [
      ing('flour3', 'Flour', '4 tbsp', '#f3e2c2', 'powder'),
      ing('cocoa', 'Cocoa powder', '2 tbsp', '#5a3220', 'powder'),
      ing('sugar3', 'Sugar', '3 tbsp', '#ffffff', 'powder'),
      ing('egg3', 'Egg', '1', '#ffb020', 'round'),
      ing('butter3', 'Butter, melted', '2 tbsp', '#ffd94d', 'liquid'),
      ing('chips', 'Chocolate chips', '1 handful', '#3b2113', 'round'),
    ],
    steps: [
      step('m1', 'Mix the dry ingredients', 'Whisk flour, cocoa and sugar straight into the mug.', 'mix', 'mug', 8, ['flour3', 'cocoa', 'sugar3']),
      step('m2', 'Add egg & butter', 'Pour in the beaten egg and melted butter.', 'pour', 'mug', 7, ['egg3', 'butter3']),
      step('m3', 'Stir to a thick batter', 'Stir until no dry pockets remain.', 'stir', 'mug', 8, []),
      step('m4', 'Microwave bake', 'Bake until risen and just set — the top stays fudgy.', 'bake', 'mug', 9, [], { temp: '900W · 90 sec' }),
      step('m5', 'Top & serve', 'Shower with chocolate chips and eat it warm, straight from the mug.', 'serve', 'mug', 7, ['chips']),
    ],
  },
  {
    id: 'omelette',
    title: 'Cheese & Tomato Omelette',
    description: 'Whisked eggs, a hot pan, melting cheese — folded and plated in one smooth animation.',
    servings: 1, timeLabel: '10 min', difficulty: 'Easy', accent: '#e8a317',
    ingredients: [
      ing('eggs4', 'Eggs', '3', '#ffb020', 'round'),
      ing('cheese4', 'Cheese', '1 slice', '#f7c948', 'slice'),
      ing('tomato4', 'Tomato', '1', '#d93a2b', 'round'),
      ing('herb', 'Soft herbs', '1 pinch', '#57a773', 'leaf'),
      ing('butter4', 'Butter', '15 g', '#ffd94d', 'cube'),
    ],
    steps: [
      step('o1', 'Whisk the eggs', 'Whisk the eggs with a pinch of salt until uniformly golden.', 'whisk', 'bowl', 8, ['eggs4']),
      step('o2', 'Chop the tomato', 'Dice the tomato and set it aside for the filling.', 'chop', 'board', 7, ['tomato4']),
      step('o3', 'Pour into the hot pan', 'Melt the butter, then pour in the eggs and tilt to coat the pan.', 'pour', 'pan', 8, ['butter4'], { heat: true, temp: 'Medium heat' }),
      step('o4', 'Add cheese & tomato', 'Scatter the cheese and tomato over one half while it sets.', 'spread', 'pan', 7, ['cheese4']),
      step('o5', 'Fold & serve', 'Fold the omelette in half, slide onto a plate and sprinkle herbs.', 'serve', 'plate', 8, ['herb']),
    ],
  },
];

const LS_KEY = 'codekitchen-custom-v1';

export function loadCustomRecipes(): Recipe[] {
  try {
    const raw = globalThis.localStorage?.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((r): r is Recipe =>
      !!r && typeof r === 'object' && typeof (r as Recipe).title === 'string'
      && Array.isArray((r as Recipe).steps) && Array.isArray((r as Recipe).ingredients));
  } catch {
    return [];
  }
}

export function saveCustomRecipes(recipes: Recipe[]): void {
  try {
    globalThis.localStorage?.setItem(LS_KEY, JSON.stringify(recipes));
  } catch { /* storage unavailable: recipes still work for this session */ }
}

export function colorForName(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${h}, 62%, 55%)`;
}

function isHex(c: string): boolean { return /^#[0-9a-f]{6}$/i.test(c); }

/** Parse the editor's line format. Returns recipe or throws with a friendly message. */
export function parseCustomRecipe(input: {
  title: string; servings: number; ingredientsText: string; stepsText: string;
}): Recipe {
  const title = input.title.trim() || 'My recipe';
  const ingredients: Ingredient[] = [];
  for (const line of input.ingredientsText.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const parts = t.split('|').map((p) => p.trim());
    const name = parts[0] || 'Ingredient';
    const amount = parts[1] || '1';
    const rawColor = parts[2] || '';
    const rawShape = (parts[3] || '').toLowerCase();
    ingredients.push({
      id: 'ing-' + ingredients.length + '-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name, amount,
      color: isHex(rawColor) ? rawColor : colorForName(name),
      shape: (SHAPES as string[]).includes(rawShape) ? (rawShape as IngredientShape) : 'round',
    });
  }
  if (ingredients.length === 0) throw new Error('Add at least one ingredient line.');

  const byName = new Map(ingredients.map((i) => [i.name.toLowerCase(), i.id]));
  const steps: RecipeStep[] = [];
  for (const line of input.stepsText.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const parts = t.split('|').map((p) => p.trim());
    const rawAction = (parts[0] || 'stir').toLowerCase();
    const action: StepAction = (ACTIONS as string[]).includes(rawAction) ? (rawAction as StepAction) : 'stir';
    const stepTitle = parts[1] || ACTION_LABELS[action];
    const instruction = parts[2] || stepTitle;
    const secs = Math.min(30, Math.max(3, Number(parts[3]) || 8));
    const rawVessel = (parts[4] || '').toLowerCase();
    const vessel: Vessel = (VESSELS as string[]).includes(rawVessel) ? (rawVessel as Vessel) : 'bowl';
    const ingsField = parts[5] || '';
    const ingredientIds = ingsField
      ? ingsField.split(',').map((n) => byName.get(n.trim().toLowerCase())).filter((x): x is string => !!x)
      : [];
    steps.push({
      id: 'step-' + steps.length, title: stepTitle, instruction, action, vessel,
      seconds: secs, ingredientIds,
      heat: action === 'fry' || action === 'boil' || action === 'simmer',
    });
  }
  if (steps.length === 0) throw new Error('Add at least one step line.');
  return {
    id: 'custom-' + newId(),
    title, description: 'Your own recipe, animated entirely by code.',
    servings: Math.max(1, Math.min(24, input.servings || 1)),
    timeLabel: steps.length * 8 + 's demo', difficulty: 'Easy', accent: '#8f7ff0', custom: true,
    ingredients, steps,
  };
}

/** Scale a leading number in an amount string, e.g. "2 cups" x2 -> "4 cups". */
export function scaledAmount(amount: string, factor: number): string {
  if (factor === 1) return amount;
  const m = amount.match(/^([\d.]+)\s*(.*)$/);
  if (!m) return amount;
  const n = Math.round(parseFloat(m[1]) * factor * 4) / 4;
  const nice = Number.isInteger(n) ? String(n) : String(n).replace(/\.25$/, '¼').replace(/\.5$/, '½').replace(/\.75$/, '¾').replace(/\.(\d+)/, '.$1');
  return (m[2] ? nice + ' ' + m[2] : nice).trim();
}

export const CUSTOM_EXAMPLE = {
  title: 'Garlic Butter Noodles',
  ingredients: [
    'Noodles | 200 g | #f2c14e | strand',
    'Garlic | 4 cloves | #efe3c0 | cube',
    'Butter | 40 g | #ffd94d | cube',
    'Parsley | 1 handful | #3e9b4f | leaf',
    'Parmesan | 30 g | #f7d774 | wedge',
  ].join('\n'),
  steps: [
    'boil | Boil the noodles | Boil salted water and cook the noodles until springy. | 9 | pot | Noodles',
    'chop | Slice the garlic | Thinly slice the garlic on the board. | 7 | board | Garlic',
    'fry | Fry in butter | Melt the butter in a hot pan and fry the garlic golden. | 8 | pan | Butter',
    'stir | Toss it all together | Add noodles with a splash of pasta water and toss glossy. | 8 | pan |',
    'serve | Serve & sprinkle | Plate up and shower with parsley and parmesan. | 7 | plate | Parsley, Parmesan',
  ].join('\n'),
};