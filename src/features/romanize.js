// Devanagari to the casual Roman spelling people use when typing Hinglish.
const VOWELS = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e' };
const SIGNS = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
const CONSONANTS = { 'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h' };
const NUKTA = { 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'फ': 'f', 'ड': 'r', 'ढ': 'rh' };
// Frequent words the letter rules would spell unnaturally.
const COMMON = { 'में': 'mein', 'मैं': 'main', 'नहीं': 'nahi', 'हाँ': 'haan', 'हां': 'haan', 'है': 'hai', 'हैं': 'hain', 'यह': 'ye', 'वह': 'wo', 'वो': 'wo', 'क्या': 'kya', 'और': 'aur', 'हूँ': 'hoon', 'हूं': 'hoon', 'ठीक': 'theek', 'अच्छा': 'accha', 'मीटिंग': 'meeting', 'ओके': 'okay', 'प्लीज': 'please', 'थैंक': 'thank', 'यू': 'you', 'हेलो': 'hello', 'सर': 'sir', 'टाइम': 'time', 'कॉल': 'call', 'स्क्रीन': 'screen', 'शेयर': 'share', 'वीडियो': 'video', 'ऑडियो': 'audio', 'प्रोजेक्ट': 'project' };

function word(input) {
  if (COMMON[input]) return COMMON[input];
  const chars = [...input.normalize('NFD')], units = [];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (CONSONANTS[c]) {
      let sound = CONSONANTS[c];
      if (chars[i + 1] === '़') { sound = NUKTA[c] || sound; i++; }
      let vowel = 'a', inherent = true;
      if (chars[i + 1] === '्') { vowel = ''; inherent = false; i++; }
      else if (SIGNS[chars[i + 1]]) { vowel = SIGNS[chars[++i]]; inherent = false; }
      units.push({ sound, vowel, inherent });
    } else if (VOWELS[c]) units.push({ sound: '', vowel: VOWELS[c] });
    else if ((c === 'ं' || c === 'ँ') && units.length) units.at(-1).tail = 'n';
    else if (c !== 'ः' && c !== '़') units.push({ sound: c, vowel: '' });
  }
  // Hindi drops the inherent "a" at the end of a word and often in the middle (करना → karna).
  for (let i = units.length - 1; i > 0; i--) {
    const u = units[i], next = units[i + 1], prev = units[i - 1];
    if (!u.inherent || u.tail) continue;
    if (!next || (next.sound && next.vowel && prev.vowel && !prev.tail)) u.vowel = '';
  }
  return units.map(u => u.sound + u.vowel + (u.tail || '')).join('');
}

export const romanize = text => text.replace(/[\u0900-\u0963\u0970-\u097F]+/g, word).replace(/।/g, '.');
