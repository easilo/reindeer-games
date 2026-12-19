const SVG_FACE_OPEN = '<svg viewBox="0 0 100 133" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">';

export const ornament: string =
  '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
  '<circle cx="50" cy="7" r="4.5" fill="none" stroke="#FFD15C" stroke-width="2.6"/>' +
  '<rect x="40" y="10" width="20" height="10" rx="3" fill="#FFD15C"/>' +
  '<rect x="42" y="16" width="16" height="4" rx="1.5" fill="#F2B429"/>' +
  '<rect x="43" y="11.5" width="6" height="2" rx="1" fill="#FFF9EE" fill-opacity="0.7"/>' +
  '<circle cx="50" cy="58" r="39" fill="#B8122E" stroke="#FFD15C" stroke-width="2.5"/>' +
  '<path d="M16 74a39 39 0 0 0 68 0a44 44 0 0 1-68 0z" fill="#6E0819" fill-opacity="0.55"/>' +
  '<ellipse cx="35" cy="39" rx="11" ry="6" transform="rotate(-30 35 39)" fill="#FFF9EE" fill-opacity="0.22"/>' +
  '<path d="M15 39q35 12 70 0" stroke="#FFD15C" stroke-width="3" stroke-linecap="round" fill="none" stroke-opacity="0.9"/>' +
  '<path d="M15 77q35 12 70 0" stroke="#FFD15C" stroke-width="3" stroke-linecap="round" fill="none" stroke-opacity="0.9"/>' +
  '<circle cx="29" cy="43" r="2" fill="#FFF9EE" fill-opacity="0.85"/>' +
  '<circle cx="50" cy="46" r="2.2" fill="#FFD15C"/>' +
  '<circle cx="71" cy="43" r="2" fill="#FFF9EE" fill-opacity="0.85"/>' +
  '<circle cx="34" cy="81" r="1.8" fill="#FFF9EE" fill-opacity="0.8"/>' +
  '<circle cx="50" cy="83" r="2.2" fill="#FFD15C"/>' +
  '<circle cx="66" cy="81" r="1.8" fill="#FFF9EE" fill-opacity="0.8"/>' +
  '<circle cx="50" cy="63" r="13" fill="#930e2b" stroke="#ffcd55" stroke-width="1.5"/>' + sparkle(50, 63, 12) + '</svg>';

function sparkle(x: number, y: number, size: number): string {
  return `<path transform="translate(${x} ${y}) scale(${size})" fill="#fff6bb" d="M0-1Q.1-.1.73 0Q.1.1 0 1Q-.1.1-.73 0Q-.1-.1 0-1"/>`;
}

function mirrored(left: string): string {
  return left + `<g transform="translate(100 0) scale(-1 1)">${left}</g>`;
}

function collectible(label: string, base: string, glow: string, artwork: string): string {
  const halo = [54, 48, 43, 39, 36].map(r =>
    `<circle cx="50" cy="58" r="${r}" fill="${glow}" opacity=".32"/>`
  ).join('');
  return `${SVG_FACE_OPEN}
    <rect width="100" height="133" fill="${base}"/>
    ${halo}
    <rect x="4" y="4" width="92" height="125" rx="10" stroke="#ffd369" stroke-width="1.6" fill="none"/>
    ${mirrored(`<path d="M7 27V15Q15 15 15 7H37" fill="none" stroke="#ffdf87"/>
      <path d="M8 10l2-3 2 3-2 3zM12 78l2-3 2 3-2 3z" fill="#ffdc75"/>`)}
    ${sparkle(19, 21, 7)}${sparkle(80, 14, 5)}${sparkle(10, 49, 4)}
    ${artwork}
    ${sparkle(89, 56, 6)}${sparkle(16, 98, 5)}${sparkle(87, 99, 3)}
    <rect x="8" y="107" width="84" height="20" rx="10" fill="${base}" stroke="#ffdf83" stroke-width="2"/>
    <text x="50" y="122" text-anchor="middle" font-family="Fredoka,Arial,sans-serif" font-weight="700" font-size="14" fill="#fff8dc">${label}</text>
  </svg>`;
}

export const santa: string = collectible('SANTA', '#620922', '#ffbc39', `
  <circle cx="50" cy="58" r="41" stroke="#ffe791" fill="none" stroke-width="2"/>
  <path fill="#fff2d9" d="M22 45Q7 58 17 70Q10 87 26 90Q26 101 39 100Q50 112 61 100Q74 101 74 90Q90 87 83 70Q93 58 78 45Z"/>
  <ellipse cx="50" cy="59" rx="28" ry="25" fill="#ffbd8c"/>
  <path d="M19 44C22 16 59-5 85 30L73 36L65 28L72 43Z" fill="#a80729"/>
  <path d="M21 43Q30 6 67 19Q51 20 64 39Z" fill="#ef223b"/>
  <path d="M29 34Q39 17 56 20Q43 22 38 32Z" fill="#ff7761"/>
  <circle cx="82" cy="31" r="9" fill="#fff9ec"/>
  <circle cx="79" cy="28" r="4" fill="white"/>
  <path d="M21 51C9 49 13 34 24 35Q29 29 38 32Q49 26 59 31Q70 28 76 35C89 34 90 52 78 51Q50 43 21 51Z" fill="#fff9ed" stroke="#f2d5bb"/>
  ${mirrored(`<path d="M30 55Q36 48 44 52" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="38" cy="60" rx="3.6" ry="4.4" fill="#391129"/>
    <circle cx="37" cy="58.5" r="1.4" fill="white"/>
    <ellipse cx="31" cy="68" rx="7" ry="5" fill="#fa6864"/>
    <path d="M18 71Q18 91 36 84Q29 90 43 98Q26 95 29 89Q15 88 18 71" fill="#eacbb9"/>`)}
  <path d="M37 75Q50 79 63 75C59 96 41 96 37 75" fill="#641630"/>
  <path d="M43 86Q50 80 57 86Q50 93 43 86" fill="#fc6977"/>
  ${mirrored('<path d="M51 71C40 62 34 81 23 73Q31 91 50 76Z" fill="white" stroke="#edcfb6"/>')}
  <ellipse cx="50" cy="68" rx="7" ry="5.5" fill="#ec5151"/>
  <ellipse cx="48" cy="66" rx="2.8" ry="1.4" fill="#ffbea3"/>
`);

const parcel = `
  <rect x="18" y="48" width="64" height="50" rx="4" fill="#ac082c" stroke="#ffd666" stroke-width="2"/>
  <path d="M20 57H75L27 95H20Z" fill="#e91c40"/>
  <path d="M18 68H82V81H18Z" fill="#e89b18"/>
  <path d="M18 69H82V76H18Z" fill="#ffe58a"/>
  <rect x="14" y="40" width="72" height="16" rx="3" fill="#fa3245" stroke="#ffd366" stroke-width="2"/>
  <path d="M42 40H58V98H42Z" fill="#ffcc45"/>
  <path d="M44 40H49V97H44ZM17 42H83V44H17Z" fill="#fff1ae"/>
  ${mirrored(`<path d="M50 40C6 45 14-6 47 27L51 35Z" fill="#ffcc47" stroke="#fff1a9" stroke-width="2"/>
    <path d="M45 37Q20 19 26 32Q30 38 45 37" fill="#ae5010"/>
    <path d="M49 37L35 55L33 48L25 49L40 37Z" fill="#f4a719"/>`)}
  <rect x="42" y="29" width="16" height="13" rx="5" fill="#ffdf6b" stroke="#fff2af" stroke-width="2"/>`;

export const grinch: string = collectible('GRINCH', '#032029', '#0ba965', `
  ${mirrored(`<path fill="#74ffbf" opacity=".44" d="M40 104C-14 88 27 65 11 39C36 54 3 82 40 86Q19 72 33 54Q28 75 48 86Z"/>
    <path fill="#5bf6ae" opacity=".6" d="M18 55C32 33 6 37 18 25Q12 32 23 36Q32 43 18 55"/>`)}
  <g transform="rotate(-8 47 61)">
    <path fill="#df1233" stroke="#810d28" stroke-width="2" d="M24 43Q36-8 82 34L75 39L59 29L69 47Z"/>
    <path fill="#ff6053" d="M32 35Q42 12 61 23Q46 22 39 36Z"/>
    <circle cx="80" cy="36" r="8" fill="#fff5df"/>
    <path fill="#9bd62c" stroke="#193c13" stroke-width="2" d="M26 42H69Q66 62 81 57L76 64L85 62Q80 74 69 79L48 97L26 80Q13 75 11 63L20 65L15 58Q29 64 26 42Z"/>
    <path fill="#c4ef47" d="M20 69Q29 57 45 68Q58 60 75 64Q49 109 20 69"/>
    <rect x="20" y="36" width="54" height="12" rx="6" fill="#fff5df"/>
    <g transform="translate(-3 0)">
      ${mirrored(`<ellipse cx="39" cy="59" rx="8" ry="6" fill="#fff337" stroke="#ffd343" stroke-width="2"/>
        <circle cx="42" cy="60" r="3.5" fill="#9a300e"/>
        <circle cx="42" cy="60" r="2" fill="#14100c"/>
        <path d="M24 47Q35 50 49 59L48 62Q27 58 24 47" fill="#102819"/>`)}
    </g>
    <path d="M42 66Q47 63 52 66L47 70Z" fill="#164225"/>
    <path d="M24 70Q46 83 71 66Q47 96 24 70" fill="#224421"/>
    <path d="M30 74Q49 81 66 70Q49 86 30 74" fill="#fffad6"/>
    <path d="M21 73Q22 68 29 69M65 65Q72 62 74 68" fill="none" stroke="#31581b" stroke-width="2"/>
  </g>
  <g transform="translate(58 68) rotate(12 16 21) scale(.37)">${parcel}</g>
`);

export const gift: string = collectible('PRESENT', '#43082c', '#e81b53', `
  ${parcel}
  <circle cx="50" cy="73" r="20" fill="#ffdf51" opacity=".45"/>
  <circle cx="50" cy="73" r="16" fill="#6d1030" stroke="#fff093" stroke-width="3"/>
  <path d="M44 68C44 60 57 60 56 68C56 73 50 72 50 76M50 82v.1" fill="none" stroke="#ffdf56" stroke-width="5" stroke-linecap="round"/>
  ${sparkle(50, 15, 9)}${sparkle(28, 61, 6)}${sparkle(73, 88, 7)}
`);

export const crown: string = `<svg viewBox="0 0 64 44" xmlns="http://www.w3.org/2000/svg">
  <g fill="#ffce40" stroke="#9c510c" stroke-width="2" stroke-linejoin="round">
    <path d="M9 37L4 11L20 22L32 5L44 22L60 11L55 37Z"/>
    <circle cx="4" cy="11" r="3"/><circle cx="32" cy="5" r="4"/><circle cx="60" cy="11" r="3"/>
    <rect x="7" y="33" width="50" height="9" rx="3"/>
  </g>
  <path d="M11 31L7 16L19 25L11 24ZM21 27L32 10V15ZM10 35H54V38H10Z" fill="#fff5ae"/>
  <path d="M32 15L39 24L32 32L25 24Z" fill="#c60d38" stroke="#fff2a2" stroke-width="2"/>
  <path d="M32 18V24H28Z" fill="#ff938d"/>
  <g fill="#028558" stroke="#fff2a2" stroke-width="1.5"><circle cx="16" cy="28" r="4"/><circle cx="48" cy="28" r="4"/></g>
</svg>`;


interface FaceSpec {
  bg: string;
  skin: string;
  hairColor: string;
  hat: 'santa' | 'elf' | 'beanie' | 'antlers' | 'earmuffs' | 'crown';
  hatColor: string;
  eyes: 'bright' | 'happy' | 'wide' | 'wink' | 'glasses';
  mouth: 'smile' | 'grin' | 'ooh' | 'smirk' | 'laugh';
  extra: 'none' | 'scarf' | 'bow' | 'freckles' | 'mustache' | 'collar';
  tilt: number;
}

const FACE_SPECS: FaceSpec[] = [
  { bg: '#CBE7FF', skin: '#FFCF9E', hairColor: '#5D3A1A', hat: 'santa', hatColor: '#CC1635', eyes: 'bright', mouth: 'smile', extra: 'scarf', tilt: -6 },
  { bg: '#D8F3DC', skin: '#8D5524', hairColor: '#1E1410', hat: 'antlers', hatColor: '#8B5A2B', eyes: 'happy', mouth: 'laugh', extra: 'none', tilt: 4 },
  { bg: '#FDE2E4', skin: '#F7D1BA', hairColor: '#C86428', hat: 'beanie', hatColor: '#0F6B4E', eyes: 'glasses', mouth: 'grin', extra: 'freckles', tilt: -4 },
  { bg: '#FFF1B8', skin: '#C68642', hairColor: '#2B1B12', hat: 'elf', hatColor: '#1B7F4C', eyes: 'wide', mouth: 'ooh', extra: 'collar', tilt: 6 },
  { bg: '#D7F0EA', skin: '#FFDBAC', hairColor: '#D4A03E', hat: 'earmuffs', hatColor: '#CC1635', eyes: 'wink', mouth: 'smile', extra: 'scarf', tilt: 0 },
  { bg: '#FFE0CC', skin: '#A0522D', hairColor: '#1C120E', hat: 'crown', hatColor: '#FFD15C', eyes: 'bright', mouth: 'grin', extra: 'bow', tilt: -5 },
  { bg: '#E3DCF5', skin: '#E8A87C', hairColor: '#4A2B18', hat: 'santa', hatColor: '#1B7F4C', eyes: 'glasses', mouth: 'smirk', extra: 'mustache', tilt: 5 },
  { bg: '#D9F2D0', skin: '#F1C27D', hairColor: '#7A3E1D', hat: 'beanie', hatColor: '#CC1635', eyes: 'happy', mouth: 'smile', extra: 'scarf', tilt: -8 },
  { bg: '#FFD6D6', skin: '#D2996C', hairColor: '#231712', hat: 'antlers', hatColor: '#6D4320', eyes: 'wide', mouth: 'laugh', extra: 'bow', tilt: 3 },
  { bg: '#C9E4DE', skin: '#FFCF9E', hairColor: '#B55226', hat: 'elf', hatColor: '#CC1635', eyes: 'wink', mouth: 'grin', extra: 'freckles', tilt: -3 },
  { bg: '#FCE1B6', skin: '#8D5524', hairColor: '#1A110D', hat: 'earmuffs', hatColor: '#2980B9', eyes: 'bright', mouth: 'ooh', extra: 'collar', tilt: 7 },
  { bg: '#E6D6F5', skin: '#F7D1BA', hairColor: '#3B2314', hat: 'crown', hatColor: '#F2B429', eyes: 'happy', mouth: 'smile', extra: 'scarf', tilt: 0 },
  { bg: '#D4ECFF', skin: '#C68642', hairColor: '#1E1410', hat: 'santa', hatColor: '#8E24AA', eyes: 'wide', mouth: 'smirk', extra: 'mustache', tilt: -7 },
  { bg: '#F8D7E8', skin: '#FFDBAC', hairColor: '#C9963B', hat: 'beanie', hatColor: '#1E6091', eyes: 'glasses', mouth: 'laugh', extra: 'bow', tilt: 4 },
  { bg: '#E2F5C8', skin: '#A0522D', hairColor: '#261812', hat: 'antlers', hatColor: '#7A4B22', eyes: 'wink', mouth: 'smile', extra: 'scarf', tilt: -4 },
  { bg: '#FFE6B8', skin: '#E8A87C', hairColor: '#5C2C16', hat: 'elf', hatColor: '#0F6B4E', eyes: 'bright', mouth: 'grin', extra: 'collar', tilt: 5 },
  { bg: '#D0F0F5', skin: '#F1C27D', hairColor: '#3A2315', hat: 'earmuffs', hatColor: '#D81F3C', eyes: 'happy', mouth: 'ooh', extra: 'freckles', tilt: -5 },
  { bg: '#FADBD8', skin: '#D2996C', hairColor: '#1F130F', hat: 'crown', hatColor: '#FFD15C', eyes: 'glasses', mouth: 'smirk', extra: 'mustache', tilt: 3 },
];

function renderEyes(kind: FaceSpec['eyes']): string {
  switch (kind) {
    case 'bright':
      return (
        '<circle cx="38" cy="54" r="6" fill="#FFF9EE"/>' +
        '<circle cx="62" cy="54" r="6" fill="#FFF9EE"/>' +
        '<circle cx="39" cy="54" r="3.2" fill="#2A0A10"/>' +
        '<circle cx="63" cy="54" r="3.2" fill="#2A0A10"/>' +
        '<circle cx="40.2" cy="52.6" r="1.1" fill="#FFFFFF"/>' +
        '<circle cx="64.2" cy="52.6" r="1.1" fill="#FFFFFF"/>'
      );
    case 'happy':
      return (
        '<path d="M31 55q7-8 14 0M55 55q7-8 14 0" stroke="#2A0A10" stroke-width="3.8" stroke-linecap="round" fill="none"/>'
      );
    case 'wide':
      return (
        '<circle cx="37" cy="53" r="7.5" fill="#FFF9EE"/>' +
        '<circle cx="63" cy="53" r="7.5" fill="#FFF9EE"/>' +
        '<circle cx="38" cy="53" r="3.5" fill="#2A0A10"/>' +
        '<circle cx="62" cy="53" r="3.5" fill="#2A0A10"/>' +
        '<circle cx="39.5" cy="51.5" r="1.3" fill="#FFFFFF"/>' +
        '<circle cx="63.5" cy="51.5" r="1.3" fill="#FFFFFF"/>'
      );
    case 'wink':
      return (
        '<circle cx="38" cy="54" r="6" fill="#FFF9EE"/>' +
        '<circle cx="39" cy="54" r="3.2" fill="#2A0A10"/>' +
        '<circle cx="40.2" cy="52.6" r="1.1" fill="#FFFFFF"/>' +
        '<path d="M55 55q7-7 14 0" stroke="#2A0A10" stroke-width="3.8" stroke-linecap="round" fill="none"/>'
      );
    case 'glasses':
      return (
        '<circle cx="37" cy="54" r="8" fill="#FFF9EE" fill-opacity="0.65" stroke="#2A0A10" stroke-width="2.6"/>' +
        '<circle cx="63" cy="54" r="8" fill="#FFF9EE" fill-opacity="0.65" stroke="#2A0A10" stroke-width="2.6"/>' +
        '<path d="M45 54h10" stroke="#2A0A10" stroke-width="2.6"/>' +
        '<circle cx="37.5" cy="54" r="3" fill="#2A0A10"/>' +
        '<circle cx="62.5" cy="54" r="3" fill="#2A0A10"/>'
      );
  }
}

function renderMouth(kind: FaceSpec['mouth']): string {
  switch (kind) {
    case 'smile':
      return '<path d="M36 74q14 13 28 0" stroke="#2A0A10" stroke-width="3.8" stroke-linecap="round" fill="none"/>';
    case 'grin':
      return '<path d="M35 73q15 16 30 0z" fill="#FFF9EE" stroke="#2A0A10" stroke-width="2.8" stroke-linejoin="round"/>';
    case 'ooh':
      return '<ellipse cx="50" cy="77" rx="8" ry="6.5" fill="#7A1F3D" stroke="#2A0A10" stroke-width="2.2"/>';
    case 'smirk':
      return '<path d="M37 76q14 7 26-4" stroke="#2A0A10" stroke-width="3.8" stroke-linecap="round" fill="none"/>';
    case 'laugh':
      return '<path d="M35 72q15 18 30 0z" fill="#8A1C3A" stroke="#2A0A10" stroke-width="2.5"/><path d="M40 73h20" stroke="#FFF9EE" stroke-width="3.5" stroke-linecap="round"/>';
  }
}

function renderHat(kind: FaceSpec['hat'], color: string, tilt: number): string {
  switch (kind) {
    case 'santa':
      return (
        `<g transform="rotate(${tilt} 50 30)">` +
        `<path d="M20 36q30-46 64-20l-6 20z" fill="${color}"/>` +
        '<circle cx="85" cy="16" r="7.5" fill="#FFF9EE"/>' +
        '<rect x="17" y="28" width="66" height="12" rx="6" fill="#FFF9EE"/>' +
        '</g>'
      );
    case 'elf':
      return (
        `<g transform="rotate(${tilt} 50 30)">` +
        `<path d="M20 35l30-34l30 34z" fill="${color}"/>` +
        '<circle cx="50" cy="4" r="5.5" fill="#FFD15C"/>' +
        '<path d="M18 34l8-7l8 7l8-7l8 7l8-7l8 7l8-7l8 7v6H18z" fill="#CC1635"/>' +
        '</g>'
      );
    case 'beanie':
      return (
        `<g transform="rotate(${tilt} 50 30)">` +
        `<path d="M20 34a30 26 0 0 1 60 0z" fill="${color}"/>` +
        '<circle cx="50" cy="8" r="7.5" fill="#FFF9EE"/>' +
        '<rect x="18" y="29" width="64" height="11" rx="5.5" fill="#FFD15C"/>' +
        '</g>'
      );
    case 'antlers':
      return (
        `<g stroke="${color}" stroke-width="5" stroke-linecap="round" fill="none">` +
        '<path d="M32 30L22 8M26 18l-10-4M28 22l7-8"/>' +
        '<path d="M68 30L78 8M74 18l10-4M72 22l-7-8"/>' +
        '</g>' +
        '<path d="M22 33q28-10 56 0" stroke="#CC1635" stroke-width="6" stroke-linecap="round" fill="none"/>'
      );
    case 'earmuffs':
      return (
        `<path d="M20 52a30 34 0 0 1 60 0" stroke="${color}" stroke-width="5.5" fill="none"/>` +
        `<rect x="12" y="45" width="11" height="20" rx="5.5" fill="${color}"/>` +
        `<rect x="77" y="45" width="11" height="20" rx="5.5" fill="${color}"/>`
      );
    case 'crown':
      return (
        `<g transform="rotate(${tilt} 50 30)">` +
        `<path d="M24 34l5-20l13 10l8-14l8 14l13-10l5 20z" fill="${color}" stroke="#B87E14" stroke-width="2" stroke-linejoin="round"/>` +
        '<circle cx="50" cy="24" r="3" fill="#CC1635"/>' +
        '</g>'
      );
  }
}

function renderExtra(kind: FaceSpec['extra'], hairColor: string): string {
  switch (kind) {
    case 'none':
      return '';
    case 'scarf':
      return (
        '<rect x="22" y="92" width="56" height="14" rx="7" fill="#CC1635"/>' +
        '<path d="M32 92v14M44 92v14M56 92v14M68 92v14" stroke="#FFD15C" stroke-width="3"/>'
      );
    case 'bow':
      return (
        '<path d="M50 98l-14-7v14zM50 98l14-7v14z" fill="#CC1635"/>' +
        '<circle cx="50" cy="98" r="4" fill="#FFD15C"/>'
      );
    case 'freckles':
      return (
        '<circle cx="31" cy="65" r="1.4" fill="#8D5524" fill-opacity="0.7"/>' +
        '<circle cx="35" cy="67" r="1.4" fill="#8D5524" fill-opacity="0.7"/>' +
        '<circle cx="65" cy="67" r="1.4" fill="#8D5524" fill-opacity="0.7"/>' +
        '<circle cx="69" cy="65" r="1.4" fill="#8D5524" fill-opacity="0.7"/>'
      );
    case 'mustache':
      return `<path d="M34 71q8-6 16 0q8-6 16 0q-8 6-16 1q-8 5-16-1z" fill="${hairColor}"/>`;
    case 'collar':
      return '<path d="M20 96l10 10l10-10l10 10l10-10l10 10l10-10v14H20z" fill="#0F6B4E"/>';
  }
}

function buildSampleFace(spec: FaceSpec): string {
  return (
    SVG_FACE_OPEN +
    `<rect width="100" height="133" fill="${spec.bg}"/>` +
    '<circle cx="50" cy="68" r="44" fill="#FFFFFF" fill-opacity="0.28"/>' +
    '<g transform="translate(0,18)">' +
    `<ellipse cx="50" cy="52" rx="33" ry="34" fill="${spec.hairColor}"/>` +
    `<ellipse cx="50" cy="60" rx="29" ry="34" fill="${spec.skin}"/>` +
    renderEyes(spec.eyes) +
    '<circle cx="50" cy="63" r="3.6" fill="#000000" fill-opacity="0.18"/>' +
    '<circle cx="29" cy="67" r="5" fill="#FF6B81" fill-opacity="0.45"/>' +
    '<circle cx="71" cy="67" r="5" fill="#FF6B81" fill-opacity="0.45"/>' +
    renderMouth(spec.mouth) +
    renderExtra(spec.extra, spec.hairColor) +
    renderHat(spec.hat, spec.hatColor, spec.tilt) +
    '</g></svg>'
  );
}

export const samples: string[] = FACE_SPECS.map(buildSampleFace);
