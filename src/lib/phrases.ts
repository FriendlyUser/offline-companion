export type Mood = 'idle' | 'happy' | 'focus' | 'sleepy' | 'love' | 'celebrate' | 'calm' | 'cook';

export const MOOD_LABELS: Record<Mood, string> = {
  idle: 'chilling with you',
  happy: 'feeling happy',
  focus: 'focusing with you',
  sleepy: 'a little sleepy',
  love: 'loved',
  celebrate: 'celebrating',
  calm: 'calm and present',
  cook: 'cooking with you',
};

const pick = (arr: string[]): string => arr[Math.floor(Math.random() * arr.length)];

/** Companion speech lines. Use {name} for the companion's own name. */
export const PHRASES: Record<Mood, string[]> = {
  idle: [
    'I am right here. Everything you do stays on this device.',
    'No accounts, no tracking. Just us and your list.',
    'Small steps count. What is the next tiny thing?',
    'I like it quiet here — nothing sent anywhere.',
    'Your data lives only on this computer. Reassuring, right?',
    'Take your time. I will keep watch over the clock.',
  ],
  happy: [
    'Nice work! I saved that progress locally, just for you.',
    'Look at you go. Off the list it goes.',
    'That feels good, does it not?',
    'One more tiny win in the bag.',
  ],
  focus: [
    'Shall I keep time while you focus? I will be quiet.',
    'One task, one timer. We have got this.',
    'Deep breath. Start when ready — I will count down.',
  ],
  sleepy: [
    'Zzz… still watching over things, even half asleep.',
    'Quiet hours are good for recharging both of us.',
    'Wake me if a reminder is due.',
  ],
  love: [
    'Hee! Thank you. I keep all my pets counted locally only.',
    'Affection received and stored right here. Nowhere else.',
    'You are my favourite human on this hard drive.',
  ],
  celebrate: [
    'Session complete! Stand up, stretch, look far away.',
    'We did it. I logged those focus minutes on this device.',
    'Break time earned. Hydration station?',
  ],
  calm: [
    'Breathe in slow… and let the shoulders drop.',
    'Four counts in, four hold, four out, four rest.',
    'Nothing outside this window matters right now.',
  ],
  cook: [
    'Aprons on. I will keep the steps in order while you chop.',
    'Smells wonderful already — and the recipe never leaves this device.',
    'One step at a time. I will watch the pace timer.',
    'Cooking together beats cooking alone. What is the next step?',
  ],
};

export function randomPhrase(mood: Mood, name: string): string {
  return pick(PHRASES[mood]).replaceAll('{name}', name);
}

export const PET_PHRASES = PHRASES.love;

export const GREETING_LINES: Record<string, string[]> = {
  morning: [
    'A fresh page. Shall we peek at today together?',
    'Morning! Your lists were waiting patiently all night.',
    'Everything from yesterday is right where you left it.',
  ],
  afternoon: [
    'Afternoon check-in. How is the list treating you?',
    'Still here, still offline, still on your side.',
    'A glass of water and one small task? Good combo.',
  ],
  evening: [
    'Evening. A quick glance at wins and tomorrow is enough.',
    'Winding down together. Nothing is rushed here.',
    'Your day stayed on this device all along. Nice.',
  ],
  night: [
    'Late hours… I will keep the light low.',
    'Sleep is productive too. I will guard the reminders.',
    'Still up? I am in no hurry either.',
  ],
};

export function greetingLine(hour: number): string {
  if (hour < 12) return pick(GREETING_LINES.morning);
  if (hour < 17) return pick(GREETING_LINES.afternoon);
  if (hour < 22) return pick(GREETING_LINES.evening);
  return pick(GREETING_LINES.night);
}

export interface Quote {
  text: string;
  author: string;
}

export const QUOTES: Quote[] = [
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'Slow progress is still progress.', author: 'Unknown' },
  { text: 'Focus is a matter of deciding what not to do.', author: 'John Carmack' },
  { text: 'How we spend our days is, of course, how we spend our lives.', author: 'Annie Dillard' },
  { text: 'Simplicity is the soul of efficiency.', author: 'Austin Freeman' },
  { text: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { text: 'Attention is the rarest and purest form of generosity.', author: 'Simone Weil' },
  { text: 'Discipline is choosing what you want most over what you want now.', author: 'Abraham Lincoln' },
  { text: 'The best way out is always through.', author: 'Robert Frost' },
  { text: 'Rest is not idleness.', author: 'John Piper' },
  { text: 'What gets measured gets managed.', author: 'Peter Drucker' },
  { text: 'Ordinary people who persevere shine.', author: 'Mason Cooley' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
  { text: 'Make it as easy as possible to start.', author: 'James Clear' },
  { text: 'Nature does not hurry, yet everything is accomplished.', author: 'Lao Tzu' },
  { text: 'The soul becomes dyed with the colour of its thoughts.', author: 'Marcus Aurelius' },
  { text: 'It always seems impossible until it is done.', author: 'Nelson Mandela' },
  { text: 'Start where you are. Use what you have. Do what you can.', author: 'Arthur Ashe' },
  { text: 'The quieter you become, the more you can hear.', author: 'Rumi' },
  { text: 'A year from now you may wish you had started today.', author: 'Karen Lamb' },
];

export function quoteOfDay(dateStr: string): Quote {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  return QUOTES[hash % QUOTES.length];
}

export const STRETCH_SUGGESTIONS: string[] = [
  'Roll your shoulders back ten times, slowly.',
  'Look at something far away for 20 seconds (20-20-20 rule).',
  'Stand up and reach for the ceiling, then hang loose.',
  'Neck circles — gentle, small, both directions.',
  'Shake out your hands and wrists for 15 seconds.',
  'Walk to the furthest room and back.',
  'Chest opener: clasp hands behind your back and lift slightly.',
  'Seated spinal twist, two breaths each side.',
];

export const WATER_NUDGES: string[] = [
  'Water break. Future you says thanks.',
  'A glass of water keeps the focus engine running.',
  'Hydration check — still entirely between us.',
];

export const BREAK_NUDGES: string[] = [
  'Tiny break? Eyes up, shoulders down.',
  'Step away for a minute. The list will keep.',
  'Stretch reminder from your local wellness department (me).',
];

export const POSTURE_NUDGES: string[] = [
  'Posture check: feet flat, screen at eye level, shoulders soft.',
  'Unclench your jaw, drop your shoulders. Better already.',
  'Sit tall for the next task — neck will thank you.',
];