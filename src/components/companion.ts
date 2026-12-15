import type { AvatarId } from '../lib/types';
import type { Mood } from '../lib/phrases';

// Hand-drawn inline SVG companions — no image files, no network.
function eyes(mood: Mood, cx1: number, cx2: number, cy: number, r: number): string {
  if (mood === 'happy' || mood === 'celebrate') {
    return (
      '<path d="M ' + (cx1 - 7) + ' ' + cy + ' Q ' + cx1 + ' ' + (cy - 9) + ' ' + (cx1 + 7) + ' ' + cy + '" fill="none" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M ' + (cx2 - 7) + ' ' + cy + ' Q ' + cx2 + ' ' + (cy - 9) + ' ' + (cx2 + 7) + ' ' + cy + '" fill="none" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>'
    );
  }
  if (mood === 'sleepy') {
    return (
      '<path d="M ' + (cx1 - 7) + ' ' + cy + ' Q ' + cx1 + ' ' + (cy + 6) + ' ' + (cx1 + 7) + ' ' + cy + '" fill="none" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M ' + (cx2 - 7) + ' ' + cy + ' Q ' + cx2 + ' ' + (cy + 6) + ' ' + (cx2 + 7) + ' ' + cy + '" fill="none" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>'
    );
  }
  if (mood === 'love') {
    const heart = (cx: number) =>
      '<path d="M ' + cx + ' ' + (cy + 6) + ' C ' + (cx - 10) + ' ' + (cy - 4) + ' ' + (cx - 4) + ' ' + (cy - 12) + ' ' + cx + ' ' + (cy - 5) + ' C ' + (cx + 4) + ' ' + (cy - 12) + ' ' + (cx + 10) + ' ' + (cy - 4) + ' ' + cx + ' ' + (cy + 6) + ' Z" fill="#e5484d"/>';
    return heart(cx1) + heart(cx2);
  }
  if (mood === 'focus' || mood === 'cook') {
    return (
      '<circle cx="' + cx1 + '" cy="' + cy + '" r="' + r + '" fill="#26222e"/><circle cx="' + cx2 + '" cy="' + cy + '" r="' + r + '" fill="#26222e"/>' +
      '<path d="M ' + (cx1 - 8) + ' ' + (cy - 11) + ' L ' + (cx1 + 8) + ' ' + (cy - 8) + '" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M ' + (cx2 + 8) + ' ' + (cy - 11) + ' L ' + (cx2 - 8) + ' ' + (cy - 8) + '" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>'
    );
  }
  return (
    '<circle cx="' + cx1 + '" cy="' + cy + '" r="' + r + '" fill="#26222e"/><circle cx="' + cx2 + '" cy="' + cy + '" r="' + r + '" fill="#26222e"/>' +
    '<circle cx="' + (cx1 + 2) + '" cy="' + (cy - 2) + '" r="1.8" fill="#fff"/><circle cx="' + (cx2 + 2) + '" cy="' + (cy - 2) + '" r="1.8" fill="#fff"/>'
  );
}

function mouth(mood: Mood, cx: number, cy: number): string {
  if (mood === 'happy' || mood === 'celebrate' || mood === 'love' || mood === 'cook') {
    return '<path d="M ' + (cx - 10) + ' ' + cy + ' Q ' + cx + ' ' + (cy + 12) + ' ' + (cx + 10) + ' ' + cy + '" fill="none" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>';
  }
  if (mood === 'sleepy') {
    return '<ellipse cx="' + cx + '" cy="' + (cy + 4) + '" rx="4" ry="5" fill="#26222e"/>';
  }
  if (mood === 'focus') {
    return '<path d="M ' + (cx - 7) + ' ' + (cy + 5) + ' L ' + (cx + 7) + ' ' + (cy + 5) + '" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>';
  }
  return '<path d="M ' + (cx - 7) + ' ' + cy + ' Q ' + cx + ' ' + (cy + 8) + ' ' + (cx + 7) + ' ' + cy + '" fill="none" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>';
}

function cheeks(cx1: number, cx2: number, cy: number): string {
  return (
    '<ellipse cx="' + cx1 + '" cy="' + cy + '" rx="9" ry="5.5" fill="#f29bb4" opacity="0.75"/>' +
    '<ellipse cx="' + cx2 + '" cy="' + cy + '" rx="9" ry="5.5" fill="#f29bb4" opacity="0.75"/>'
  );
}

function sleepZ(mood: Mood): string {
  if (mood !== 'sleepy') return '';
  return '<text x="92" y="30" font-size="20" font-weight="700" fill="#8f96c9" class="zzz">z</text><text x="104" y="16" font-size="14" font-weight="700" fill="#8f96c9" class="zzz zzz2">z</text>';
}

export function avatarSvg(id: AvatarId, mood: Mood): string {
  const open = '<svg viewBox="0 0 120 120" class="avatar-svg avatar-' + id + ' mood-' + mood + '" role="img" aria-label="Companion avatar">';
  const close = '</svg>';
  switch (id) {
    case 'cat':
      return (
        open +
        '<path d="M28 42 L22 14 L50 26 Z" fill="#f2a65a" stroke="#26222e" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M92 42 L98 14 L70 26 Z" fill="#f2a65a" stroke="#26222e" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M33 36 L30 22 L44 29 Z" fill="#ffd3e0"/><path d="M87 36 L90 22 L76 29 Z" fill="#ffd3e0"/>' +
        '<circle cx="60" cy="68" r="40" fill="#f7b36b" stroke="#26222e" stroke-width="3"/>' +
        eyes(mood, 45, 75, 62, 4) + cheeks(33, 87, 76) +
        '<path d="M56 72 Q60 76 64 72" fill="none" stroke="#26222e" stroke-width="2.5" stroke-linecap="round"/>' +
        mouth(mood, 60, 79) +
        '<path d="M14 66 L34 70 M16 80 L35 78 M106 66 L86 70 M104 80 L85 78" stroke="#26222e" stroke-width="2" stroke-linecap="round" opacity="0.55"/>' +
        sleepZ(mood) + close
      );
    case 'robot':
      return (
        open +
        '<line x1="60" y1="18" x2="60" y2="30" stroke="#26222e" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="60" cy="14" r="6" fill="#5ad1e6" stroke="#26222e" stroke-width="3"/>' +
        '<rect x="22" y="30" width="76" height="66" rx="16" fill="#9fb4c7" stroke="#26222e" stroke-width="3"/>' +
        '<rect x="30" y="38" width="60" height="50" rx="12" fill="#dcecf5"/>' +
        '<rect x="14" y="52" width="10" height="22" rx="5" fill="#5ad1e6" stroke="#26222e" stroke-width="3"/>' +
        '<rect x="96" y="52" width="10" height="22" rx="5" fill="#5ad1e6" stroke="#26222e" stroke-width="3"/>' +
        eyes(mood, 47, 73, 58, 4) + mouth(mood, 60, 74) +
        '<circle cx="38" cy="104" r="4" fill="#5ad1e6"/><circle cx="60" cy="104" r="4" fill="#ffd166"/><circle cx="82" cy="104" r="4" fill="#f29bb4"/>' +
        sleepZ(mood) + close
      );
    case 'fox':
      return (
        open +
        '<path d="M26 46 L16 12 L52 30 Z" fill="#e8763a" stroke="#26222e" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M94 46 L104 12 L68 30 Z" fill="#e8763a" stroke="#26222e" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M31 38 L26 22 L44 31 Z" fill="#26222e"/><path d="M89 38 L94 22 L76 31 Z" fill="#26222e"/>' +
        '<path d="M60 108 C34 100 22 78 24 52 C26 28 44 22 60 22 C76 22 94 28 96 52 C98 78 86 100 60 108 Z" fill="#f08a4b" stroke="#26222e" stroke-width="3"/>' +
        '<path d="M60 108 C46 103 36 92 33 80 C44 84 76 84 87 80 C84 92 74 103 60 108 Z" fill="#fff3e8"/>' +
        eyes(mood, 44, 76, 56, 4) + cheeks(32, 88, 68) +
        '<path d="M54 76 Q60 72 66 76 Q60 84 54 76 Z" fill="#26222e"/>' +
        mouth(mood, 60, 86) + sleepZ(mood) + close
      );
    case 'panda':
      return (
        open +
        '<circle cx="28" cy="32" r="14" fill="#33313d"/><circle cx="92" cy="32" r="14" fill="#33313d"/>' +
        '<circle cx="60" cy="66" r="42" fill="#fdfdff" stroke="#26222e" stroke-width="3"/>' +
        '<ellipse cx="43" cy="58" rx="11" ry="13" fill="#33313d" transform="rotate(-18 43 58)"/>' +
        '<ellipse cx="77" cy="58" rx="11" ry="13" fill="#33313d" transform="rotate(18 77 58)"/>' +
        eyes(mood, 43, 77, 58, 3.4) + cheeks(34, 86, 76) +
        '<ellipse cx="60" cy="74" rx="5" ry="3.6" fill="#26222e"/>' +
        mouth(mood, 60, 82) + sleepZ(mood) + close
      );
    case 'blob':
    default:
      return (
        open +
        '<path d="M60 14 C86 14 102 38 102 64 C102 92 84 106 60 106 C36 106 18 92 18 64 C18 38 34 14 60 14 Z" fill="#8f7ff0" stroke="#26222e" stroke-width="3"/>' +
        '<path d="M34 34 Q44 24 58 22" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.5"/>' +
        eyes(mood, 45, 75, 58, 4.2) + cheeks(32, 88, 72) +
        mouth(mood, 60, 76) +
        '<path d="M52 106 Q60 98 68 106" fill="none" stroke="#26222e" stroke-width="3" stroke-linecap="round"/>' +
        sleepZ(mood) + close
      );
  }
}