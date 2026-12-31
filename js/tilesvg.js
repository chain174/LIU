window.WuxiaMJ = window.WuxiaMJ || {};

(function (ns) {
  'use strict';

  const C_RED = '#c92a2a';
  const C_BLUE = '#1850b8';
  const C_GREEN = '#0b6e4f';
  const C_INK = '#151821';
  const C_GOLD = '#c4922d';

  const NUM_CHARS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  // Authentic Pin (筒) dot positions on 64×88 viewBox
  const PIN_LAYOUTS = {
    2: [{ x: 32, y: 24, c: C_GREEN }, { x: 32, y: 64, c: C_BLUE }],
    3: [{ x: 18, y: 18, c: C_BLUE }, { x: 32, y: 44, c: C_RED }, { x: 46, y: 70, c: C_GREEN }],
    4: [
      { x: 20, y: 24, c: C_BLUE }, { x: 44, y: 24, c: C_GREEN },
      { x: 20, y: 64, c: C_GREEN }, { x: 44, y: 64, c: C_BLUE }
    ],
    5: [
      { x: 19, y: 20, c: C_BLUE }, { x: 45, y: 20, c: C_GREEN },
      { x: 32, y: 44, c: C_RED },
      { x: 19, y: 68, c: C_GREEN }, { x: 45, y: 68, c: C_BLUE }
    ],
    6: [
      { x: 21, y: 19, c: C_GREEN }, { x: 43, y: 19, c: C_GREEN },
      { x: 21, y: 48, c: C_RED }, { x: 43, y: 48, c: C_RED },
      { x: 21, y: 70, c: C_RED }, { x: 43, y: 70, c: C_RED }
    ],
    7: [
      { x: 18, y: 16, c: C_GREEN }, { x: 32, y: 21, c: C_GREEN }, { x: 46, y: 26, c: C_GREEN },
      { x: 21, y: 47, c: C_RED }, { x: 43, y: 47, c: C_RED },
      { x: 21, y: 69, c: C_RED }, { x: 43, y: 69, c: C_RED }
    ],
    8: [
      { x: 21, y: 16, c: C_BLUE }, { x: 43, y: 16, c: C_BLUE },
      { x: 21, y: 34, c: C_BLUE }, { x: 43, y: 34, c: C_BLUE },
      { x: 21, y: 54, c: C_BLUE }, { x: 43, y: 54, c: C_BLUE },
      { x: 21, y: 72, c: C_BLUE }, { x: 43, y: 72, c: C_BLUE }
    ],
    9: [
      { x: 16, y: 18, c: C_BLUE }, { x: 32, y: 18, c: C_BLUE }, { x: 48, y: 18, c: C_BLUE },
      { x: 16, y: 44, c: C_RED }, { x: 32, y: 44, c: C_RED }, { x: 48, y: 44, c: C_RED },
      { x: 16, y: 70, c: C_GREEN }, { x: 32, y: 70, c: C_GREEN }, { x: 48, y: 70, c: C_GREEN }
    ]
  };

  function pinCircle(x, y, r, color) {
    return (
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${C_INK}" stroke-width="0.9"/>` +
      `<circle cx="${x}" cy="${y}" r="${(r * 0.66).toFixed(1)}" fill="none" stroke="#fffaf0" stroke-width="1.15" stroke-dasharray="3.2 1.6"/>` +
      `<circle cx="${x}" cy="${y}" r="${(r * 0.3).toFixed(1)}" fill="#fffaf0"/>` +
      `<circle cx="${x}" cy="${y}" r="${(r * 0.14).toFixed(1)}" fill="${color}"/>`
    );
  }

  function renderPin(num) {
    if (num === 1) {
      // Grand traditional 1-Pin rosette infused with Taiji qi-palm swirl
      let petals = '';
      for (let i = 0; i < 8; i++) {
        const ang = i * 45;
        const pCol = i % 2 === 0 ? C_GREEN : C_BLUE;
        petals += `<ellipse cx="32" cy="21" rx="4.2" ry="8.5" fill="${pCol}" stroke="${C_INK}" stroke-width="0.6" transform="rotate(${ang} 32 44)"/>`;
      }
      return (
        `<circle cx="32" cy="44" r="24" fill="${C_BLUE}" stroke="${C_INK}" stroke-width="1.3"/>` +
        `<circle cx="32" cy="44" r="20.5" fill="#faf3df" stroke="${C_GOLD}" stroke-width="1.1"/>` +
        petals +
        `<circle cx="32" cy="44" r="11" fill="${C_RED}" stroke="${C_INK}" stroke-width="1"/>` +
        // Subtle Taiji qi-palm swirl motif
        `<path d="M32 35 A9 9 0 0 1 32 53 A4.5 4.5 0 0 1 32 44 A4.5 4.5 0 0 0 32 35 Z" fill="#fffaf0" opacity="0.92"/>` +
        `<circle cx="32" cy="39.5" r="1.7" fill="${C_RED}"/>` +
        `<circle cx="32" cy="48.5" r="1.7" fill="#fffaf0"/>`
      );
    }
    const r = num === 2 ? 12.5 : num === 3 ? 10.6 : num === 4 ? 11.2 : num === 5 ? 9.8 : num === 6 ? 9.2 : num === 7 ? 8.3 : num === 8 ? 8.1 : 7.8;
    return PIN_LAYOUTS[num].map(d => pinCircle(d.x, d.y, r, d.c)).join('');
  }

  // Stylized bamboo-blade stick (竹鋒節) for Sou (索)
  function bambooStick(x, y, h, color, tilt) {
    const hw = 3.2;
    const ty = y - h / 2;
    const by = y + h / 2;
    const tf = tilt ? ` transform="rotate(${tilt} ${x} ${y})"` : '';
    return (
      `<g${tf}>` +
      `<path d="M${x} ${ty - 1.5} L${x + hw} ${ty + 3.2} L${x + hw - 0.6} ${y - 1.2} L${x + hw + 0.9} ${y} L${x + hw - 0.6} ${y + 1.2} L${x + hw} ${by - 3.2} L${x} ${by + 1.5} L${x - hw} ${by - 3.2} L${x - hw + 0.6} ${y + 1.2} L${x - hw - 0.9} ${y} L${x - hw + 0.6} ${y - 1.2} L${x - hw} ${ty + 3.2} Z" fill="${color}" stroke="${C_INK}" stroke-width="0.65"/>` +
      `<line x1="${x}" y1="${ty + 3}" x2="${x}" y2="${by - 3}" stroke="#fffaf0" stroke-width="0.9" opacity="0.65"/>` +
      `<line x1="${x - hw}" y1="${y}" x2="${x + hw}" y2="${y}" stroke="#fffaf0" stroke-width="0.9" opacity="0.85"/>` +
      `</g>`
    );
  }

  function renderSou(num) {
    if (num === 1) {
      // Ink-wash Hawk/Crane Talon Emblem (一索靈雀 — subtle 指/爪武意)
      return (
        `<g>` +
        // Tail plumes
        `<path d="M29 54 C20 62 15 69 18 76 C24 72 28 65 32 58 Z" fill="${C_GREEN}" stroke="${C_INK}" stroke-width="0.8"/>` +
        `<path d="M32 54 C30 65 29 73 33 79 C37 72 37 64 35 56 Z" fill="${C_RED}" stroke="${C_INK}" stroke-width="0.8"/>` +
        `<path d="M35 54 C42 62 47 69 45 76 C39 71 36 64 33 58 Z" fill="${C_BLUE}" stroke="${C_INK}" stroke-width="0.8"/>` +
        // Spread wings
        `<path d="M26 39 C15 30 9 25 11 19 C18 22 25 27 30 34 Z" fill="${C_GREEN}" stroke="${C_INK}" stroke-width="0.9"/>` +
        `<path d="M38 39 C49 30 55 25 53 19 C46 22 39 27 34 34 Z" fill="${C_GREEN}" stroke="${C_INK}" stroke-width="0.9"/>` +
        `<path d="M25 43 C14 40 9 36 10 31 C16 32 23 36 28 40 Z" fill="${C_GOLD}" stroke="${C_INK}" stroke-width="0.7"/>` +
        `<path d="M39 43 C50 40 55 36 54 31 C48 32 41 36 36 40 Z" fill="${C_GOLD}" stroke="${C_INK}" stroke-width="0.7"/>` +
        // Body
        `<ellipse cx="32" cy="43" rx="9.5" ry="13.5" fill="${C_GREEN}" stroke="${C_INK}" stroke-width="1"/>` +
        `<ellipse cx="32" cy="46" rx="5.5" ry="8" fill="#faf3df" opacity="0.88"/>` +
        // Head & sharp crest
        `<circle cx="32" cy="24" r="6.8" fill="${C_GREEN}" stroke="${C_INK}" stroke-width="0.9"/>` +
        `<path d="M32 17 L28 11 L33 14 L36 10 L35 17 Z" fill="${C_RED}" stroke="${C_INK}" stroke-width="0.6"/>` +
        `<path d="M38 22 L45 24 L38 26 Z" fill="${C_GOLD}" stroke="${C_INK}" stroke-width="0.6"/>` +
        `<circle cx="34.5" cy="23" r="1.4" fill="#fffaf0"/>` +
        `<circle cx="34.8" cy="23" r="0.7" fill="${C_INK}"/>` +
        `</g>`
      );
    }

    const s = [];
    if (num === 2) {
      s.push(bambooStick(32, 26, 26, C_GREEN), bambooStick(32, 62, 26, C_GREEN));
    } else if (num === 3) {
      s.push(bambooStick(32, 24, 24, C_GREEN), bambooStick(20, 62, 24, C_GREEN), bambooStick(44, 62, 24, C_GREEN));
    } else if (num === 4) {
      s.push(
        bambooStick(20, 25, 25, C_GREEN), bambooStick(44, 25, 25, C_GREEN),
        bambooStick(20, 63, 25, C_GREEN), bambooStick(44, 63, 25, C_GREEN)
      );
    } else if (num === 5) {
      s.push(
        bambooStick(17, 25, 24, C_GREEN), bambooStick(47, 25, 24, C_GREEN),
        bambooStick(32, 44, 23, C_RED),
        bambooStick(17, 63, 24, C_GREEN), bambooStick(47, 63, 24, C_GREEN)
      );
    } else if (num === 6) {
      [18, 32, 46].forEach(x => {
        s.push(bambooStick(x, 26, 24, C_GREEN), bambooStick(x, 62, 24, C_GREEN));
      });
    } else if (num === 7) {
      s.push(bambooStick(32, 18, 18, C_RED));
      [18, 32, 46].forEach(x => {
        s.push(bambooStick(x, 42, 18, C_GREEN), bambooStick(x, 68, 18, C_GREEN));
      });
    } else if (num === 8) {
      // Classic authentic M/W double-chevron 8-Sou
      s.push(
        bambooStick(14, 26, 23, C_GREEN),
        bambooStick(24, 24, 21, C_GREEN, 28),
        bambooStick(40, 24, 21, C_GREEN, -28),
        bambooStick(50, 26, 23, C_GREEN),
        bambooStick(14, 62, 23, C_GREEN),
        bambooStick(24, 64, 21, C_GREEN, -28),
        bambooStick(40, 64, 21, C_GREEN, 28),
        bambooStick(50, 62, 23, C_GREEN)
      );
    } else if (num === 9) {
      [17, 32, 47].forEach((x, idx) => {
        const col = idx === 1 ? C_RED : C_GREEN;
        s.push(bambooStick(x, 18, 18, col), bambooStick(x, 44, 18, col), bambooStick(x, 70, 18, col));
      });
    }
    return s.join('');
  }

  function renderMan(num) {
    // Faint sweeping wind-kick ink watermark behind traditional Wan character
    const watermark =
      `<path d="M12 66 Q32 52 52 60 Q40 72 16 74 Z" fill="${C_RED}" opacity="0.09"/>` +
      `<path d="M10 38 Q30 14 54 30" fill="none" stroke="${C_INK}" stroke-width="2" opacity="0.06"/>`;
    return (
      watermark +
      `<text x="32" y="34" text-anchor="middle" font-family="DFKai-SB, BiauKai, KaiTi, serif" font-size="31" font-weight="900" fill="${C_INK}">${NUM_CHARS[num]}</text>` +
      `<text x="32" y="75" text-anchor="middle" font-family="DFKai-SB, BiauKai, KaiTi, serif" font-size="34" font-weight="900" fill="${C_RED}">萬</text>` +
      // Subtle dynamic brush flourish under 萬
      `<path d="M16 78 Q34 83 50 76" fill="none" stroke="${C_RED}" stroke-width="1.4" stroke-linecap="round" opacity="0.45"/>`
    );
  }

  function renderHonor(num) {
    const crackBg =
      `<path d="M12 22 L28 38 L24 52 M52 18 L38 42 L48 68" fill="none" stroke="${C_INK}" stroke-width="1" opacity="0.07"/>`;

    if (num === 7) {
      // 白板: ornate traditional azure-gold iron-fist double frame
      return (
        `<rect x="11" y="13" width="42" height="62" rx="4" fill="none" stroke="${C_BLUE}" stroke-width="3.2"/>` +
        `<rect x="16" y="18" width="32" height="52" rx="2" fill="none" stroke="${C_GOLD}" stroke-width="1.3" stroke-dasharray="6 3"/>` +
        `<rect x="11" y="13" width="5" height="5" fill="${C_BLUE}"/>` +
        `<rect x="48" y="13" width="5" height="5" fill="${C_BLUE}"/>` +
        `<rect x="11" y="70" width="5" height="5" fill="${C_BLUE}"/>` +
        `<rect x="48" y="70" width="5" height="5" fill="${C_BLUE}"/>`
      );
    }

    const map = {
      1: { ch: '東', col: C_INK },
      2: { ch: '南', col: C_INK },
      3: { ch: '西', col: C_INK },
      4: { ch: '北', col: C_INK },
      5: { ch: '中', col: C_RED },
      6: { ch: '發', col: C_GREEN }
    };
    const item = map[num];
    return (
      crackBg +
      `<text x="32" y="59" text-anchor="middle" font-family="DFKai-SB, BiauKai, KaiTi, serif" font-size="46" font-weight="900" fill="${item.col}">${item.ch}</text>`
    );
  }

  function renderSVG(code) {
    const suit = code[0];
    const num = Number(code.slice(1));
    let inner = '';
    if (suit === 'p') inner = renderPin(num);
    else if (suit === 's') inner = renderSou(num);
    else if (suit === 'w') inner = renderMan(num);
    else if (suit === 'z') inner = renderHonor(num);

    return `<svg class="tile-svg" viewBox="0 0 64 88" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  }

  ns.TileSVG = {
    renderSVG
  };
})(window.WuxiaMJ);
