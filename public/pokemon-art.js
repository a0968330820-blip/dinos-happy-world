/**
 * DINOWORLD 7.0 - Unified 3D Painterly Cartoon Art & Interactive Scene Engine
 * Zero pixel/8-bit outlines, zero plain emoji items — consistent soft-lit 3D cartoon style
 * across all 30 dinosaurs, 15 foods, 11 toys, 20 furniture items, 5 care props, 5 eggs,
 * the 3D Island Diorama, and 5 full interactive indoor scenes.
 */
(() => {
  let idSeq = 0;
  const uid = (p) => `${p}_${++idSeq}`;

  // ---------------------------------------------------------------------------
  // 1. Unified 3D PNG Dinosaur Portrait Resolver (Zero legacy SVG dino fallback)
  // ---------------------------------------------------------------------------

  function resolveDinoAssetSrc(dino, isSleepPose = false) {
    if (!dino) return null;
    if (dino.assets) {
      return isSleepPose
        ? (dino.assets.sleeping || dino.assets.standing || dino.assets.front || null)
        : (dino.assets.standing || dino.assets.front || dino.assets.sleeping || null);
    }
    if (dino.id && /^D\d{2}$/i.test(String(dino.id))) {
      return `/assets/dinos/${dino.id}_${isSleepPose ? "sleeping" : "standing"}.png`;
    }
    return null;
  }

  function renderDinoSVG(dino, options = {}) {
    const {
      mood = null,
      silhouette = false,
      animClass = "dino-anim-idle",
      size = 210,
      dinoLevel = null,
      view = "standing",
    } = options;
    const isSleepPose = view === "sleeping" || view === "side" || mood === "sleeping" || mood === "sleep";
    const assetSrc = resolveDinoAssetSrc(dino, isSleepPose);
    const effectiveLevel = dinoLevel ?? dino?.dino_level ?? 1;
    const h = Math.round(size * 0.96);

    if (!assetSrc) {
      return `<div class="dino-3d-wrap" style="display:inline-flex; align-items:center; justify-content:center; width:${size}px; height:${h}px; color:#64748b; font-weight:800;">🥚 尚未選擇恐龍</div>`;
    }

    const lvlBadge = !silhouette && effectiveLevel >= 4
      ? `<span style="position:absolute; top:2px; right:4px; font-size:${Math.max(13, Math.round(size * 0.11))}px; filter:drop-shadow(0 2px 2px rgba(0,0,0,0.35));">👑</span>`
      : !silhouette && effectiveLevel >= 2
        ? `<span style="position:absolute; top:2px; right:4px; font-size:${Math.max(12, Math.round(size * 0.1))}px; filter:drop-shadow(0 2px 2px rgba(0,0,0,0.35));">⭐</span>`
        : "";
    const moodEmojiMap = {
      happy: "😊", warm_smile: "✨", heart_eyes: "💖", cheering: "🎉",
      fierce_brow: "💢", blush_glare: "😳", shy_worry: "🥺",
      smug_smile: "😏", cool_calm: "😎", sleeping: "💤", yawning: "🥱",
    };
    const moodGlyph = !silhouette && mood && moodEmojiMap[mood] ? moodEmojiMap[mood] : "";
    const moodBadge = moodGlyph
      ? `<span style="position:absolute; top:2px; left:4px; font-size:${Math.max(14, Math.round(size * 0.12))}px; filter:drop-shadow(0 2px 3px rgba(0,0,0,0.28));">${moodGlyph}</span>`
      : "";
    const imgFilter = silhouette
      ? "brightness(0) contrast(1.2) drop-shadow(0 4px 6px rgba(15,23,42,0.28))"
      : "drop-shadow(0 10px 14px rgba(15,23,42,0.22))";
    return `
      <div class="dino-3d-wrap ${animClass}" style="position:relative; display:inline-flex; align-items:center; justify-content:center; width:${size}px; height:${h}px; margin:0 auto;">
        <img src="${assetSrc}" alt="${dino?.name || "恐龍夥伴"}" style="width:${size}px; height:${h}px; object-fit:contain; filter:${imgFilter}; pointer-events:none; user-select:none;" />
        ${moodBadge}${lvlBadge}
      </div>
    `;
  }

  // ---------------------------------------------------------------------------
  // 2. Sculpted 3D Egg & Storyboard SVG Renderers
  // ---------------------------------------------------------------------------
  function renderEggSVG(eggType = "common", opts = {}) {
    const { cracked = false, size = 140 } = opts;
    const themes = {
      common: { top: "#ecfdf5", mid: "#6ee7b7", bot: "#15803d", band: "#16a34a" },
      rare: { top: "#eff6ff", mid: "#7dd3fc", bot: "#0369a1", band: "#0284c7" },
      epic: { top: "#faf5ff", mid: "#d8b4fe", bot: "#6b21a8", band: "#9333ea" },
      legendary: { top: "#fffbeb", mid: "#fcd34d", bot: "#c2410c", band: "#ea580c" },
      mythic: { top: "#fdf4ff", mid: "#f0abfc", bot: "#0f766e", band: "#14b8a6" },
    };
    const t = themes[eggType] || themes.common;
    const gid = uid("pe");
    const nest = uid("pn");
    const crack = cracked
      ? `<path d="M76,26 L84,54 L68,78 L88,100 L72,126" fill="none" stroke="#fef08a" stroke-width="5.5" stroke-linecap="round"/>
         <path d="M84,54 L100,64 M68,78 L54,84" fill="none" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/>`
      : "";
    return `
      <svg class="${cracked ? "egg-cracking" : "dino-anim-idle"}" width="${size}" height="${size}" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="${gid}" cx="36%" cy="28%" r="72%">
            <stop offset="0%" stop-color="${t.top}"/>
            <stop offset="52%" stop-color="${t.mid}"/>
            <stop offset="100%" stop-color="${t.bot}"/>
          </radialGradient>
          <linearGradient id="${nest}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#fde68a"/><stop offset="100%" stop-color="#b45309"/>
          </linearGradient>
        </defs>
        <ellipse cx="80" cy="138" rx="54" ry="13" fill="rgba(15,23,42,0.18)"/>
        <ellipse cx="80" cy="132" rx="50" ry="14" fill="url(#${nest})"/>
        <path d="M80,18 C48,18 32,66 32,96 C32,122 54,134 80,134 C106,134 128,122 128,96 C128,66 112,18 80,18 Z" fill="url(#${gid})"/>
        <circle cx="58" cy="68" r="10.5" fill="${t.band}" opacity="0.65"/>
        <circle cx="100" cy="92" r="12.5" fill="${t.band}" opacity="0.65"/>
        <circle cx="66" cy="110" r="7.5" fill="${t.band}" opacity="0.65"/>
        <ellipse cx="60" cy="46" rx="9" ry="16" transform="rotate(-18 60 46)" fill="#ffffff" opacity="0.72"/>
        ${crack}
      </svg>
    `;
  }

  function renderMysterySceneSVG(scene = "ruins") {
    const palettes = {
      ruins: { sky1: "#fb923c", sky2: "#fef08a", hill: "#d97706", fg: "#92400e" },
      nest: { sky1: "#f9a8d4", sky2: "#fef3c7", hill: "#4ade80", fg: "#16a34a" },
      clinic: { sky1: "#6ee7b7", sky2: "#bae6fd", hill: "#22c55e", fg: "#15803d" },
      treasure: { sky1: "#38bdf8", sky2: "#fde047", hill: "#2dd4bf", fg: "#0f766e" },
      forest: { sky1: "#86efac", sky2: "#fef9c3", hill: "#16a34a", fg: "#14532d" },
      garden: { sky1: "#d8b4fe", sky2: "#fbcfe8", hill: "#34d399", fg: "#059669" },
      fossil: { sky1: "#fcd34d", sky2: "#fed7aa", hill: "#b45309", fg: "#78350f" },
    };
    const p = palettes[scene] || palettes.ruins;
    const gid = uid("pm");
    let centerpiece = "";
    if (scene === "ruins") {
      centerpiece = `<rect x="166" y="42" width="16" height="68" rx="3" fill="#fef3c7"/><rect x="238" y="42" width="16" height="68" rx="3" fill="#fef3c7"/><rect x="156" y="34" width="108" height="16" rx="4" fill="#fde68a"/><circle cx="210" cy="78" r="14" fill="#fbbf24" opacity="0.85"/>`;
    } else if (scene === "nest") {
      centerpiece = `<ellipse cx="210" cy="102" rx="44" ry="14" fill="#d97706"/><path d="M210,48 C192,48 184,74 184,88 C184,102 195,108 210,108 C225,108 236,102 236,88 C236,74 228,48 210,48 Z" fill="#fef08a"/><circle cx="200" cy="80" r="6" fill="#fb7185"/>`;
    } else if (scene === "treasure") {
      centerpiece = `<rect x="170" y="66" width="80" height="42" rx="8" fill="#b45309"/><rect x="170" y="66" width="80" height="14" rx="5" fill="#fbbf24"/><polygon points="210,42 224,58 210,74 196,58" fill="#38bdf8"/>`;
    } else {
      centerpiece = `<circle cx="210" cy="74" r="30" fill="#fffbeb" opacity="0.85"/><path d="M210,56 C200,44 184,54 194,72 C202,84 210,92 210,92 C210,92 218,84 226,72 C236,54 220,44 210,56 Z" fill="#f43f5e"/>`;
    }
    return `
      <svg width="100%" height="150" viewBox="0 0 420 150" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" style="border-radius:16px; box-shadow:0 6px 18px rgba(15,23,42,0.12); display:block;">
        <defs>
          <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${p.sky1}"/><stop offset="100%" stop-color="${p.sky2}"/>
          </linearGradient>
        </defs>
        <rect width="420" height="150" fill="url(#${gid})"/>
        <circle cx="348" cy="40" r="24" fill="#fffbeb" opacity="0.9"/>
        <path d="M0,116 Q115,82 220,108 T420,96 L420,150 L0,150 Z" fill="${p.hill}"/>
        ${centerpiece}
      </svg>
    `;
  }

  // ---------------------------------------------------------------------------
  // 3. Unified 3D Painterly Canvas + SVG Renderers for 15 Foods, 11 Toys, 5 Care, 20 Furniture
  // ---------------------------------------------------------------------------
  function drawFoodCanvas(ctx, foodId, x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.shadowColor = "rgba(15, 23, 42, 0.2)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;

    if (foodId === "food_apple") {
      const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
      g.addColorStop(0, "#fca5a5"); g.addColorStop(0.55, "#ef4444"); g.addColorStop(1, "#991b1b");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 2, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.ellipse(4, -12, 6, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(-5, -4, 3, 5, -0.3, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_strawberry" || foodId === "food_berry") {
      const g = ctx.createRadialGradient(-3, -4, 2, 0, 2, 14);
      g.addColorStop(0, "#fda4af"); g.addColorStop(0.5, "#f43f5e"); g.addColorStop(1, "#be123c");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(14, -8, 12, 10, 0, 14); ctx.bezierCurveTo(-12, 10, -14, -8, 0, -10); ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(0, -14); ctx.lineTo(8, -9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fef08a";
      [[-4, -2], [3, 0], [0, 5], [-3, 7]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.arc(sx, sy, 1.1, 0, Math.PI * 2); ctx.fill(); });
    } else if (foodId === "food_banana") {
      ctx.fillStyle = "#facc15";
      ctx.beginPath(); ctx.moveTo(-12, 6); ctx.quadraticCurveTo(0, 15, 13, -7); ctx.quadraticCurveTo(4, 3, -12, 6); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.ellipse(0, 2, 6, 2, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_watermelon") {
      ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.arc(0, 2, 14, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f43f5e"; ctx.beginPath(); ctx.arc(0, 2, 11, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#1e293b"; ctx.beginPath(); ctx.arc(-4, 6, 1.2, 0, Math.PI * 2); ctx.arc(4, 6, 1.2, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_blueberry") {
      [[-5, 2], [5, 2], [0, -5]].forEach(([bx, by]) => {
        const g = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 7);
        g.addColorStop(0, "#93c5fd"); g.addColorStop(1, "#1e3a8a");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 6.5, 0, Math.PI * 2); ctx.fill();
      });
    } else if (foodId === "food_cookie") {
      ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.arc(0, 1, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#78350f";
      [[-5, -3], [5, 2], [-2, 6], [4, -6]].forEach(([cx, cy]) => { ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill(); });
    } else if (foodId === "food_honeycake" || foodId === "food_honey") {
      ctx.fillStyle = "#fcd34d"; ctx.beginPath(); ctx.roundRect(-12, -4, 24, 15, 4); ctx.fill();
      ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.roundRect(-12, -8, 24, 6, 3); ctx.fill();
    } else if (foodId === "food_yogurt") {
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, 1, 12, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fbcfe8"; ctx.beginPath(); ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(0, -3, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_carrot" || foodId === "food_fern") {
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(10, 12); ctx.lineTo(-2, -10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.arc(-9, -9, 4, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_fruitcake") {
      ctx.fillStyle = "#fff1f2"; ctx.beginPath(); ctx.roundRect(-13, -3, 26, 14, 4); ctx.fill();
      ctx.fillStyle = "#fda4af"; ctx.beginPath(); ctx.roundRect(-10, -10, 20, 8, 3); ctx.fill();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(0, -12, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_grape") {
      [[0, -7], [-5, -1], [5, -1], [-3, 5], [3, 5], [0, 10]].forEach(([gx, gy]) => {
        ctx.fillStyle = "#9333ea"; ctx.beginPath(); ctx.arc(gx, gy, 4.5, 0, Math.PI * 2); ctx.fill();
      });
    } else if (foodId === "food_corn") {
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.ellipse(0, 0, 7, 13, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.ellipse(-5, 6, 4, 8, -0.3, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_cherry") {
      ctx.strokeStyle = "#16a34a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-5, 6); ctx.lineTo(0, -11); ctx.lineTo(6, 7); ctx.stroke();
      ctx.fillStyle = "#e11d48";
      ctx.beginPath(); ctx.arc(-5, 6, 5.5, 0, Math.PI * 2); ctx.arc(6, 7, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (foodId === "food_pumpkinpie" || foodId === "food_steak") {
      ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(13, 6); ctx.lineTo(6, -9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fffbeb"; ctx.beginPath(); ctx.arc(2, -1, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      // food_smoothie
      ctx.fillStyle = "#f472b6"; ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(9, -6); ctx.lineTo(6, 12); ctx.lineTo(-6, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, -7, 8, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(6, -16); ctx.stroke();
    }
    ctx.restore();
  }

  function renderFoodSVG(foodId, size = 48) {
    const id = foodId || "food_apple";
    const s = Math.max(24, size);
    const gid = uid("fd");
    const icons = {
      food_apple: `<circle cx="32" cy="34" r="18" fill="url(#${gid})"/><ellipse cx="38" cy="14" rx="8" ry="4" transform="rotate(-25 38 14)" fill="#22c55e"/><ellipse cx="24" cy="26" rx="4" ry="7" fill="#ffffff" opacity="0.65"/>`,
      food_strawberry: `<path d="M32,14 C50,16 46,44 32,54 C18,44 14,16 32,14 Z" fill="url(#${gid})"/><path d="M22,16 L32,8 L42,16 Z" fill="#22c55e"/><circle cx="26" cy="30" r="1.8" fill="#fef08a"/><circle cx="36" cy="34" r="1.8" fill="#fef08a"/><circle cx="30" cy="42" r="1.8" fill="#fef08a"/>`,
      food_banana: `<path d="M14,38 Q30,54 50,18 Q36,36 14,38 Z" fill="url(#${gid})"/>`,
      food_watermelon: `<path d="M12,26 A20,20 0 0,0 52,26 Z" fill="#16a34a"/><path d="M16,26 A16,16 0 0,0 48,26 Z" fill="url(#${gid})"/><circle cx="26" cy="33" r="1.8" fill="#1e293b"/><circle cx="38" cy="33" r="1.8" fill="#1e293b"/>`,
      food_blueberry: `<circle cx="24" cy="38" r="11" fill="url(#${gid})"/><circle cx="40" cy="38" r="11" fill="url(#${gid})"/><circle cx="32" cy="24" r="11" fill="url(#${gid})"/><circle cx="28" cy="20" r="3" fill="#ffffff" opacity="0.6"/>`,
      food_cookie: `<circle cx="32" cy="34" r="20" fill="url(#${gid})"/><circle cx="24" cy="28" r="3" fill="#78350f"/><circle cx="38" cy="36" r="3.2" fill="#78350f"/><circle cx="28" cy="42" r="2.6" fill="#78350f"/>`,
      food_honeycake: `<rect x="14" y="24" width="36" height="24" rx="6" fill="url(#${gid})"/><rect x="14" y="18" width="36" height="10" rx="5" fill="#d97706"/>`,
      food_yogurt: `<path d="M14,28 A18,18 0 0,0 50,28 Z" fill="#ffffff"/><ellipse cx="32" cy="28" rx="18" ry="7" fill="url(#${gid})"/><circle cx="32" cy="23" r="5" fill="#f43f5e"/>`,
      food_carrot: `<path d="M18,22 L46,50 L28,14 Z" fill="url(#${gid})"/><circle cx="19" cy="15" r="6" fill="#22c55e"/><circle cx="26" cy="12" r="5" fill="#16a34a"/>`,
      food_fruitcake: `<rect x="12" y="30" width="40" height="20" rx="6" fill="#fff1f2"/><rect x="18" y="18" width="28" height="14" rx="5" fill="url(#${gid})"/><circle cx="32" cy="14" r="5" fill="#ef4444"/>`,
      food_grape: `<circle cx="32" cy="20" r="7" fill="url(#${gid})"/><circle cx="24" cy="30" r="7" fill="url(#${gid})"/><circle cx="40" cy="30" r="7" fill="url(#${gid})"/><circle cx="32" cy="40" r="7" fill="url(#${gid})"/>`,
      food_corn: `<ellipse cx="32" cy="32" rx="11" ry="20" transform="rotate(20 32 32)" fill="url(#${gid})"/><ellipse cx="22" cy="42" rx="7" ry="12" transform="rotate(-25 22 42)" fill="#22c55e"/>`,
      food_cherry: `<path d="M22,38 L32,14 L42,40" fill="none" stroke="#16a34a" stroke-width="3"/><circle cx="22" cy="40" r="9" fill="url(#${gid})"/><circle cx="42" cy="42" r="9" fill="url(#${gid})"/><circle cx="19" cy="36" r="2.5" fill="#ffffff" opacity="0.7"/>`,
      food_pumpkinpie: `<polygon points="12,42 52,42 34,16" fill="url(#${gid})"/><circle cx="34" cy="30" r="6" fill="#fffbeb"/>`,
      food_smoothie: `<polygon points="18,22 46,22 40,52 24,52" fill="url(#${gid})"/><path d="M18,22 A14,12 0 0,1 46,22 Z" fill="#ffffff"/><line x1="34" y1="20" x2="42" y2="8" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>`,
    };
    const colors = {
      food_apple: ["#fca5a5", "#dc2626"],
      food_strawberry: ["#fda4af", "#e11d48"],
      food_banana: ["#fef08a", "#eab308"],
      food_watermelon: ["#fda4af", "#ef4444"],
      food_blueberry: ["#93c5fd", "#1d4ed8"],
      food_cookie: ["#fcd34d", "#b45309"],
      food_honeycake: ["#fef08a", "#f59e0b"],
      food_yogurt: ["#fbcfe8", "#f472b6"],
      food_carrot: ["#fdba74", "#ea580c"],
      food_fruitcake: ["#fbcfe8", "#f43f5e"],
      food_grape: ["#d8b4fe", "#7e22ce"],
      food_corn: ["#fef08a", "#eab308"],
      food_cherry: ["#fda4af", "#be123c"],
      food_pumpkinpie: ["#fb923c", "#b45309"],
      food_smoothie: ["#f9a8d4", "#ec4899"],
    }[id] || ["#fca5a5", "#ef4444"];
    return `
      <svg width="${s}" height="${s}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 6px rgba(15,23,42,0.16));">
        <defs><radialGradient id="${gid}" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="${colors[0]}"/><stop offset="100%" stop-color="${colors[1]}"/></radialGradient></defs>
        ${icons[id] || icons.food_apple}
      </svg>`;
  }

  function renderToySVG(toyId, size = 48) {
    const s = Math.max(24, size);
    const gid = uid("ty");
    const icons = {
      toy_ball: `<circle cx="32" cy="32" r="20" fill="#ef4444"/><path d="M32,12 A20,20 0 0,1 50,40 L32,32 Z" fill="#facc15"/><path d="M12,32 A20,20 0 0,0 32,52 L32,32 Z" fill="#3b82f6"/><circle cx="25" cy="24" r="5" fill="#ffffff" opacity="0.7"/>`,
      toy_bubbles: `<rect x="26" y="34" width="12" height="20" rx="5" fill="#ec4899"/><circle cx="32" cy="26" r="10" fill="url(#${gid})"/><circle cx="46" cy="18" r="7" fill="url(#${gid})"/><circle cx="18" cy="16" r="6" fill="url(#${gid})"/><circle cx="29" cy="22" r="2.5" fill="#ffffff"/>`,
      toy_plush: `<ellipse cx="32" cy="38" rx="14" ry="13" fill="#fb923c"/><ellipse cx="32" cy="40" rx="8" ry="8" fill="#fef3c7"/><circle cx="32" cy="22" r="12" fill="#fb923c"/><circle cx="28" cy="21" r="2" fill="#1e293b"/><circle cx="36" cy="21" r="2" fill="#1e293b"/>`,
      toy_trampoline: `<rect x="14" y="34" width="5" height="14" rx="2" fill="#facc15"/><rect x="45" y="34" width="5" height="14" rx="2" fill="#facc15"/><ellipse cx="32" cy="32" rx="22" ry="9" fill="#ef4444"/><ellipse cx="32" cy="32" rx="15" ry="5.5" fill="#3b82f6"/>`,
      toy_frisbee: `<ellipse cx="32" cy="34" rx="22" ry="9" fill="#0284c7"/><ellipse cx="32" cy="30" rx="22" ry="9" fill="#38bdf8"/><ellipse cx="32" cy="29" rx="9" ry="4" fill="#fde047"/>`,
    };
    return `
      <svg width="${s}" height="${s}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 6px rgba(15,23,42,0.16));">
        <defs><radialGradient id="${gid}" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#ffffff"/><stop offset="60%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#ec4899"/></radialGradient></defs>
        ${icons[toyId] || icons.toy_ball}
      </svg>`;
  }

  function renderCareSVG(careId, size = 48) {
    const s = Math.max(24, size);
    const map = {
      care_juice: `<rect x="20" y="18" width="24" height="34" rx="6" fill="#fb923c"/><rect x="24" y="12" width="16" height="8" rx="3" fill="#facc15"/><circle cx="32" cy="34" r="7" fill="#fffbeb" opacity="0.8"/>`,
      care_potion: `<circle cx="32" cy="38" r="16" fill="#a855f7"/><rect x="27" y="12" width="10" height="12" rx="3" fill="#d8b4fe"/><circle cx="27" cy="33" r="4" fill="#ffffff" opacity="0.65"/>`,
      care_pack: `<rect x="14" y="18" width="36" height="32" rx="8" fill="#ef4444"/><rect x="28" y="26" width="8" height="16" rx="2" fill="#ffffff"/><rect x="24" y="30" width="16" height="8" rx="2" fill="#ffffff"/>`,
      care_vitamin: `<ellipse cx="32" cy="34" rx="18" ry="12" transform="rotate(-30 32 34)" fill="#facc15"/><path d="M22,42 A12,12 0 0,0 42,26 Z" fill="#f43f5e"/>`,
      care_deluxe: `<rect x="12" y="20" width="40" height="30" rx="8" fill="#0ea5e9"/><path d="M26,20 L26,12 L38,12 L38,20" fill="none" stroke="#0369a1" stroke-width="4"/><polygon points="32,26 35,33 42,34 36,39 38,46 32,42 26,46 28,39 22,34 29,33" fill="#fde047"/>`,
    };
    return `<svg width="${s}" height="${s}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 6px rgba(15,23,42,0.16));">${map[careId] || map.care_juice}</svg>`;
  }

  function renderFurnitureSVG(furn, size = 48) {
    const s = Math.max(24, size);
    const tc = furn?.theme_color || "#fde68a";
    const ac = furn?.accent_color || "#d97706";
    const slot = furn?.slot || "bed";
    const art = {
      bed: `<rect x="10" y="30" width="44" height="18" rx="6" fill="${ac}"/><ellipse cx="32" cy="28" rx="20" ry="10" fill="${tc}"/><ellipse cx="20" cy="24" rx="8" ry="5" fill="#ffffff"/>`,
      rug: `<ellipse cx="32" cy="34" rx="24" ry="13" fill="${tc}"/><ellipse cx="32" cy="34" rx="14" ry="7" fill="${ac}" opacity="0.55"/>`,
      wall: `<rect x="12" y="14" width="40" height="36" rx="6" fill="${tc}"/><rect x="12" y="40" width="40" height="10" rx="3" fill="${ac}"/>`,
      curtain: `<rect x="14" y="14" width="36" height="36" rx="5" fill="#bae6fd"/><rect x="12" y="12" width="14" height="40" rx="5" fill="${tc}"/><rect x="38" y="12" width="14" height="40" rx="5" fill="${tc}"/>`,
      decor: `<rect x="20" y="34" width="24" height="16" rx="4" fill="${ac}"/><circle cx="32" cy="24" r="10" fill="${tc}"/>`,
    }[slot];
    return `<svg width="${s}" height="${s}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 6px rgba(15,23,42,0.14));">${art}</svg>`;
  }

  // Soft Painterly 3D Canvas Toys (All 11 toys, zero thick black comic outline!)
  function drawSolidToy(ctx, toyId, x, y, rot = 0, scale = 1) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.shadowColor = "rgba(15, 23, 42, 0.2)";
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 2;

    if (toyId === "toy_frisbee") {
      ctx.fillStyle = "#0284c7"; ctx.beginPath(); ctx.ellipse(0, 3, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.ellipse(0, 0, 18, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.ellipse(0, -1, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (toyId === "toy_bubbles") {
      ctx.fillStyle = "#ec4899"; ctx.beginPath(); ctx.roundRect(-4, -2, 8, 18, 3); ctx.fill();
      ctx.fillStyle = "#2dd4bf"; ctx.beginPath(); ctx.arc(0, -8, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f472b6"; ctx.beginPath(); ctx.arc(13, -15, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#60a5fa"; ctx.beginPath(); ctx.arc(-11, -18, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(11, -17, 2, 0, Math.PI * 2); ctx.arc(-13, -20, 1.5, 0, Math.PI * 2); ctx.fill();
    } else if (toyId === "toy_plush") {
      ctx.fillStyle = "#fb923c"; ctx.beginPath(); ctx.ellipse(0, 3, 12, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.ellipse(-1, 5, 6, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fb923c"; ctx.beginPath(); ctx.arc(-2, -10, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1e293b"; ctx.beginPath(); ctx.arc(-6, -11, 1.8, 0, Math.PI * 2); ctx.arc(1, -11, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fb7185"; ctx.beginPath(); ctx.arc(-8, -8, 2.2, 0, Math.PI * 2); ctx.arc(3, -8, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (toyId === "toy_trampoline") {
      ctx.fillStyle = "#facc15"; ctx.fillRect(-15, 2, 4, 10); ctx.fillRect(11, 2, 4, 10);
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.ellipse(0, 0, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3b82f6"; ctx.beginPath(); ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 15, -0.8, 0.8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#3b82f6"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 15, 0.8, 2.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 15, 2.4, 3.9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-4, -5, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  const spriteImgCache = new Map();

  function drawSpriteContain(ctx, img, cx, bottomY, maxW, maxH) {
    if (!img || !img.complete || img.naturalWidth <= 0) return;
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    let dw = maxW;
    let dh = dw / aspect;
    if (dh > maxH) {
      dh = maxH;
      dw = dh * aspect;
    }
    ctx.drawImage(img, cx - dw / 2, bottomY - dh, dw, dh);
  }

  function getDinoSpriteImg(dino, mood = "idle", dinoLevel = null, view = "standing") {
    const isSleep = view === "sleeping" || mood === "sleeping" || mood === "sleep";
    const assetSrc = resolveDinoAssetSrc(dino, isSleep);
    if (assetSrc) {
      const akey = `ASSET_${dino?.id || "anon"}_${isSleep ? "sleep" : "stand"}`;
      const acached = spriteImgCache.get(akey);
      if (acached) return acached;
      const aimg = new Image();
      aimg.src = assetSrc;
      spriteImgCache.set(akey, aimg);
      return aimg;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // 4. Unified 3D Stylized Island Diorama Renderer (With All Enterable Buildings!)
  // ---------------------------------------------------------------------------
  class PokemonIslandRenderer {
    constructor(canvas, onDinoClick, onBuildingClick = null) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.onDinoClick = onDinoClick;
      this.onBuildingClick = onBuildingClick;
      this.w = 720;
      this.h = 420;
      this.canvas.width = this.w;
      this.canvas.height = this.h;
      this.frame = 0;
      this.timeMode = "day";
      this.partnerDino = null;
      this.companionDinos = [];
      this.showAllOwned = true;
      this.unlockedItems = [];
      this.bubbleText = "";
      this.bubbleTimer = 0;
      this.particles = [];
      this.islandBubbles = [];
      this.eatingAnim = null;
      this.toyAnim = null;

      this.islandBgImg = new Image();
      this.islandBgImg.src = "/assets/island/island_world_3d.jpg";

      this.buildingImgs = {};
      ["restaurant", "bedroom", "playroom", "shop", "health", "eggs", "center"].forEach((bid) => {
        const bImg = new Image();
        bImg.src = `/assets/buildings/${bid}.png?v=3`;
        this.buildingImgs[bid] = bImg;
      });

      this.propImgs = {};
      [
        "tree_palm", "tree_pine", "flower_patch", "house_wood",
        "pond_lily", "rest_camp", "play_swing",
        "native_coconut", "native_round_tree", "native_pink_tree", "native_banana",
        "patch_monarch", "patch_morpho",
        "butterfly_monarch", "butterfly_morpho",
      ].forEach((pid) => {
        const pImg = new Image();
        pImg.src = `/assets/island/props/${pid}.png?v=3`;
        this.propImgs[pid] = pImg;
      });
      this.islandLayout = {};
      this.placingItemId = null;
      this.onPlacePick = null;

      this.buildings = [
        { id: "restaurant", x: 180, y: 202, r: 48, destX: 214, destY: 238 },
        { id: "bedroom", x: 410, y: 124, r: 46, destX: 398, destY: 164 },
        { id: "playroom", x: 572, y: 216, r: 48, destX: 526, destY: 244 },
        { id: "shop", x: 276, y: 322, r: 46, destX: 306, destY: 294 },
        { id: "health", x: 500, y: 324, r: 46, destX: 468, destY: 296 },
        { id: "eggs", x: 126, y: 276, r: 42, destX: 164, destY: 260 },
        { id: "center", x: 366, y: 246, r: 44, destX: 366, destY: 290, requires: "house_wood" },
      ];

      this.dinoX = 398;
      this.dinoY = 286;
      this.targetX = 432;
      this.targetY = 306;
      this.flipX = false;
      this.curFlipFactor = -1;
      this.jumpOffset = 0;
      this.rafId = null;

      // Camera Pan & Zoom state for the official tropical island diorama
      this.zoomScale = 1.0;
      this.panX = 0;
      this.panY = 0;
      this._dragging = false;
      this._dragDist = 0;
      this._suppressNextClick = false;
      this._dragStartClientX = 0;
      this._dragStartClientY = 0;
      this._dragStartPanX = 0;
      this._dragStartPanY = 0;

      this.birds = [
        { x: 110, y: 44, speed: 0.52, phase: 0.2 },
        { x: 460, y: 58, speed: 0.44, phase: 2.4 },
      ];

      this.petals = Array.from({ length: 8 }, (_, i) => ({
        x: 280 + (i % 4) * 95,
        y: 125 + Math.floor(i / 4) * 165,
        speed: 0.18 + (i % 3) * 0.07,
        phase: i * 0.9,
      }));

      this.waypoints = [
        { x: 214, y: 238 },
        { x: 318, y: 266 },
        { x: 374, y: 294 },
        { x: 444, y: 314 },
        { x: 526, y: 246 },
        { x: 472, y: 292 },
        { x: 396, y: 186 },
      ];

      this.roamers = [
        { x: 224, y: 244, tx: 256, ty: 240, flip: false, phase: 0 },
        { x: 454, y: 308, tx: 418, ty: 296, flip: true, phase: 2 },
        { x: 520, y: 250, tx: 554, ty: 242, flip: false, phase: 4 },
        { x: 334, y: 256, tx: 376, ty: 274, flip: true, phase: 1 },
        { x: 486, y: 286, tx: 446, ty: 310, flip: false, phase: 3 },
      ];

      this.butterflies = [
        { bx: 218, by: 314, kind: "butterfly_monarch", speed: 0.036, phase: 0.0 },
        { bx: 456, by: 182, kind: "butterfly_morpho", speed: 0.042, phase: 1.9 },
        { bx: 342, by: 192, kind: "butterfly_morpho", speed: 0.034, phase: 3.7 },
        { bx: 256, by: 254, kind: "butterfly_monarch", speed: 0.040, phase: 5.1 },
      ];

      this.canvas.addEventListener("pointerdown", (e) => {
        this._dragging = true;
        this._dragDist = 0;
        this._dragStartClientX = e.clientX;
        this._dragStartClientY = e.clientY;
        this._dragStartPanX = this.panX;
        this._dragStartPanY = this.panY;
        if (this.canvas.setPointerCapture) {
          try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (!this._dragging) return;
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.w / Math.max(1, rect.width);
        const scaleY = this.h / Math.max(1, rect.height);
        const dx = (e.clientX - this._dragStartClientX) * scaleX;
        const dy = (e.clientY - this._dragStartClientY) * scaleY;
        this._dragDist = Math.hypot(e.clientX - this._dragStartClientX, e.clientY - this._dragStartClientY);
        if (this._dragDist >= 6) {
          this._suppressNextClick = true;
          this.canvas.classList.add("dragging");
          const rawX = this._dragStartPanX + dx;
          const rawY = this._dragStartPanY + dy;
          this.panX = rawX;
          this.panY = rawY;
          this.clampPan();
          // Re-anchor pointer origin against walls so dragging past edges never creates dead slack or jumps
          if (Math.abs(this.panX - rawX) > 0.5) {
            this._dragStartPanX = this.panX;
            this._dragStartClientX = e.clientX;
          }
          if (Math.abs(this.panY - rawY) > 0.5) {
            this._dragStartPanY = this.panY;
            this._dragStartClientY = e.clientY;
          }
        }
      });

      const endDrag = () => {
        this._dragging = false;
        this.canvas.classList.remove("dragging");
        if (this._suppressNextClick) {
          setTimeout(() => { this._suppressNextClick = false; }, 120);
        }
      };
      this.canvas.addEventListener("pointerup", endDrag);
      this.canvas.addEventListener("pointercancel", endDrag);

      // Zoom is strictly controlled via the magnifying glass buttons (+/-) and Reset View button.
      this.canvas.addEventListener("wheel", (e) => {
        if (e.ctrlKey || e.metaKey) e.preventDefault();
      }, { passive: false });
      ["gesturestart", "gesturechange", "gestureend"].forEach((evt) => {
        this.canvas.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
      });

      this.canvas.addEventListener("click", (e) => {
        if (this._suppressNextClick) {
          this._suppressNextClick = false;
          return;
        }
        const { x: cx, y: cy } = this.clientToWorld(e.clientX, e.clientY);

        if (this.placingItemId && this.onPlacePick) {
          const px = Math.max(80, Math.min(640, cx));
          const py = Math.max(110, Math.min(360, cy));
          this.spawnParticles(px, py - 18, "✨", 6);
          this.onPlacePick(this.placingItemId, px, py);
          return;
        }

        if (Math.hypot(cx - this.dinoX, cy - (this.dinoY - 24)) < 54) {
          this.jumpOffset = 22;
          this.spawnParticles(this.dinoX, this.dinoY - 38, "💖", 6);
          if (this.onDinoClick) this.onDinoClick();
          return;
        }

        const unlocked = new Set(this.unlockedItems);
        for (const b of this.buildings) {
          if (b.requires && !unlocked.has(b.requires)) continue;
          let bx = b.x, by = b.y;
          if (b.id === "center") {
            const cLayout = this.islandLayout?.house_wood;
            if (cLayout?.hidden) continue;
            if (cLayout?.x != null && cLayout?.y != null) { bx = cLayout.x; by = cLayout.y; }
          }
          if (Math.hypot(cx - bx, cy - by) <= b.r) {
            this.targetX = bx;
            this.targetY = Math.min(340, by + 28);
            this.jumpOffset = 14;
            this.spawnParticles(bx, by - 20, "✨", 5);
            if (this.onBuildingClick) this.onBuildingClick(b.id);
            return;
          }
        }
        this.targetX = Math.max(120, Math.min(600, cx));
        this.targetY = Math.max(135, Math.min(340, cy));
      });
    }

    clampPan() {
      if (this.zoomScale <= 1.005) {
        this.zoomScale = 1.0;
        this.panX = 0;
        this.panY = 0;
        return;
      }
      const maxX = Math.max(0, (this.w * (this.zoomScale - 1)) / 2);
      const maxY = Math.max(0, (this.h * (this.zoomScale - 1)) / 2);
      this.panX = Math.max(-maxX, Math.min(maxX, this.panX));
      this.panY = Math.max(-maxY, Math.min(maxY, this.panY));
    }

    setZoom(nextZoom, pivotX = this.w / 2, pivotY = this.h / 2) {
      const clamped = nextZoom <= 1.03 ? 1.0 : Math.min(2.4, nextZoom);
      if (Math.abs(clamped - this.zoomScale) < 0.001) {
        this.clampPan();
        return this.zoomScale;
      }
      if (clamped <= 1.005) {
        this.zoomScale = 1.0;
        this.panX = 0;
        this.panY = 0;
        return 1.0;
      }
      const worldX = (pivotX - this.w / 2 - this.panX) / this.zoomScale + this.w / 2;
      const worldY = (pivotY - this.h / 2 - this.panY) / this.zoomScale + this.h / 2;
      this.zoomScale = clamped;
      this.panX = pivotX - this.w / 2 - (worldX - this.w / 2) * this.zoomScale;
      this.panY = pivotY - this.h / 2 - (worldY - this.h / 2) * this.zoomScale;
      this.clampPan();
      return this.zoomScale;
    }

    resetView() {
      this.zoomScale = 1.0;
      this.panX = 0;
      this.panY = 0;
    }

    clientToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * this.w;
      const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * this.h;
      return {
        x: (sx - this.w / 2 - this.panX) / this.zoomScale + this.w / 2,
        y: (sy - this.h / 2 - this.panY) / this.zoomScale + this.h / 2,
      };
    }

    setTimeMode(mode) { this.timeMode = mode || "day"; }

    walkToBuilding(buildingId) {
      const b = this.buildings.find((x) => x.id === buildingId);
      if (b) {
        this.targetX = b.destX;
        this.targetY = b.destY;
      }
    }

    triggerEating(foodId = "food_apple", bubbleText = "") {
      this.walkToBuilding("restaurant");
      this.eatingAnim = { foodId, timer: 95, maxTimer: 95 };
      this.jumpOffset = 14;
      this.spawnParticles(this.dinoX, this.dinoY - 34, "💖", 6);
      if (bubbleText) { this.bubbleText = bubbleText; this.bubbleTimer = 175; }
    }

    triggerToyPlay(emoji = "⚽", toyId = "toy_ball", bubbleText = "") {
      const originX = this.dinoX;
      const originY = this.dinoY;
      if (toyId === "toy_bubbles") {
        this.toyAnim = { emoji, toyId, phase: "bubbles", timer: 185, originX, originY, reply: bubbleText };
        const dirs = [
          { x: -135, y: -32, t: "rainbow" }, { x: 138, y: -28, t: "golden" },
          { x: -85, y: -76, t: "giant" }, { x: 92, y: -72, t: "fast" },
          { x: 18, y: -92, t: "slow" }, { x: -145, y: 12, t: "rainbow" },
          { x: 146, y: 8, t: "golden" }, { x: 42, y: -36, t: "giant" },
        ];
        this.islandBubbles = dirs.map((d, idx) => ({
          x: Math.max(95, Math.min(625, originX + d.x * 0.25)),
          y: Math.max(70, Math.min(340, originY + d.y * 0.25)),
          tx: Math.max(95, Math.min(625, originX + d.x)),
          ty: Math.max(68, Math.min(335, originY + d.y)),
          vx: (d.x) * 0.028,
          vy: (d.y) * 0.022 - 0.15,
          r: d.t === "giant" ? 15 : d.t === "golden" ? 12 : 10 + (idx % 3),
          hue: idx * 45,
          btype: d.t,
          wobble: idx * 1.1,
        }));
        this.jumpOffset = 18;
        this.spawnParticles(originX, originY - 34, "✨", 5);
        if (bubbleText) { this.bubbleText = bubbleText; this.bubbleTimer = 170; }
        return;
      }
      if (toyId === "toy_plush" || toyId === "toy_trampoline") {
        this.toyAnim = { emoji, toyId, phase: toyId === "toy_plush" ? "plush" : "trampoline", timer: 130, originX, originY, reply: bubbleText };
        this.jumpOffset = 20;
        this.spawnParticles(originX, originY - 34, "💖", 6);
        if (bubbleText) { this.bubbleText = bubbleText; this.bubbleTimer = 170; }
        return;
      }
      const landX = originX < 360 ? 485 : 220;
      const landY = 278;
      this.toyAnim = { emoji, toyId, phase: "throw", timer: 32, maxThrow: 32, originX, originY, landX, landY, reply: bubbleText };
      this.flipX = landX > originX;
      this.jumpOffset = 14;
      this.spawnParticles(originX, originY - 30, "✨", 4);
    }

    setShowAllOwned(flag) { this.showAllOwned = Boolean(flag); }

    updateState(partnerDino, unlockedItems, ownedCompanions = [], islandLayout = null) {
      this.partnerDino = partnerDino;
      this.unlockedItems = unlockedItems || [];
      if (islandLayout !== null) this.islandLayout = islandLayout || {};
      this.companionDinos = (ownedCompanions || []).filter((d) => d && d.id !== partnerDino?.id);
      while (this.roamers.length < this.companionDinos.length) {
        const idx = this.roamers.length;
        const wp = this.waypoints[idx % this.waypoints.length];
        this.roamers.push({ x: wp.x, y: wp.y, tx: wp.x + 25, ty: wp.y - 10, flip: idx % 2 === 0, phase: idx * 1.3 });
      }
      if (partnerDino) {
        getDinoSpriteImg(partnerDino, "idle");
        getDinoSpriteImg(partnerDino, "eating");
        getDinoSpriteImg(partnerDino, "cheering");
      }
      this.companionDinos.forEach((d) => getDinoSpriteImg(d, "idle"));
    }

    spawnParticles(x, y, symbol = "❤️", count = 5) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 34,
          y: y + (Math.random() - 0.5) * 14,
          vy: -0.9 - Math.random() * 0.8,
          vx: (Math.random() - 0.5) * 0.6,
          life: 65 + Math.random() * 25,
          maxLife: 90,
          symbol,
        });
      }
    }

    triggerReaction(bubbleText, durationFrames = 170) {
      this.jumpOffset = 22;
      this.spawnParticles(this.dinoX, this.dinoY - 40, "✨", 6);
      if (bubbleText) { this.bubbleText = bubbleText; this.bubbleTimer = durationFrames; }
    }

    start() {
      if (this.rafId) return;
      const tick = () => {
        this.frame++;
        this.step();
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    step() {
      if (this.bubbleTimer > 0) {
        this.bubbleTimer--;
        if (this.bubbleTimer === 0) this.bubbleText = "";
      }
      if (this.eatingAnim) {
        this.eatingAnim.timer--;
        if (this.eatingAnim.timer % 20 === 0) this.spawnParticles(this.dinoX, this.dinoY - 30, "💖", 2);
        if (this.eatingAnim.timer <= 0) this.eatingAnim = null;
      }
      if (this.toyAnim) {
        const ta = this.toyAnim;
        if (ta.phase === "bubbles" || ta.phase === "plush" || ta.phase === "trampoline") {
          ta.timer--;
          if (ta.phase === "trampoline") {
            this.jumpOffset = Math.abs(Math.sin((130 - ta.timer) * 0.19)) * 28;
          } else if (ta.phase === "bubbles") {
            this.islandBubbles.forEach((b) => {
              b.x += b.vx * 0.65 + Math.sin(this.frame * 0.08 + (b.wobble || 0)) * 0.45;
              b.y += b.vy * 0.55 + Math.cos(this.frame * 0.06 + (b.wobble || 0)) * 0.3;
              b.vx *= 0.985; b.vy *= 0.985;
              b.x = Math.max(85, Math.min(635, b.x));
              b.y = Math.max(60, Math.min(340, b.y));
            });
            if (this.islandBubbles.length > 0) {
              let best = this.islandBubbles[0], bestD = Infinity;
              this.islandBubbles.forEach((b) => {
                const d = Math.hypot(b.x - this.dinoX, b.y - (this.dinoY - 24));
                if (d < bestD) { bestD = d; best = b; }
              });
              this.targetX = best.x;
              this.targetY = Math.max(155, Math.min(340, best.y + 18));
              if (bestD < 34) {
                this.islandBubbles = this.islandBubbles.filter((b) => b !== best);
                this.jumpOffset = 22;
                const popSym = best.btype === "golden" ? "🪙" : best.btype === "rainbow" ? "🌈" : "✨";
                this.spawnParticles(best.x, best.y, popSym, 6);
              }
            }
          }
          if (ta.timer <= 0) { this.toyAnim = null; this.islandBubbles = []; }
        } else if (ta.phase === "throw") {
          ta.timer--;
          if (ta.timer <= 0) { ta.phase = "chase"; this.targetX = ta.landX; this.targetY = ta.landY; }
        } else if (ta.phase === "chase") {
          if (Math.hypot(ta.landX - this.dinoX, ta.landY - this.dinoY) <= 18) {
            ta.phase = "fetch"; this.jumpOffset = 22;
            this.spawnParticles(this.dinoX, this.dinoY - 28, "⭐", 6);
            this.targetX = ta.originX; this.targetY = ta.originY;
          }
        } else if (ta.phase === "fetch") {
          if (Math.hypot(ta.originX - this.dinoX, ta.originY - this.dinoY) <= 18) {
            ta.phase = "done"; ta.timer = 75; this.jumpOffset = 20;
            this.spawnParticles(this.dinoX, this.dinoY - 34, "💖", 6);
            if (ta.reply) { this.bubbleText = ta.reply; this.bubbleTimer = 175; }
          }
        } else if (ta.phase === "done") {
          ta.timer--;
          if (ta.timer <= 0) this.toyAnim = null;
        }
      }
      if (this.jumpOffset > 0) this.jumpOffset = Math.max(0, this.jumpOffset - 0.85);

      const dx = this.targetX - this.dinoX;
      const dy = this.targetY - this.dinoY;
      const dist = Math.hypot(dx, dy);
      const pid = this.partnerDino?.personality_id || "";
      const isBubbling = this.toyAnim && this.toyAnim.phase === "bubbles";
      const baseSpeed = isBubbling ? (pid === "lazy" || pid === "sleepyhead" ? 1.8 : 3.1) : (this.toyAnim && (this.toyAnim.phase === "chase" || this.toyAnim.phase === "fetch") ? 3.2 : 1.35);
      if (dist > 2) {
        this.dinoX += (dx / dist) * baseSpeed;
        this.dinoY += (dy / dist) * baseSpeed;
        this.flipX = dx > 0.3;
      } else if (this.frame % 190 === 0 && !this.eatingAnim && !this.toyAnim) {
        const next = this.waypoints[Math.floor(Math.random() * this.waypoints.length)];
        this.targetX = next.x;
        this.targetY = next.y;
      }
      const targetFactor = this.flipX ? -1 : 1;
      this.curFlipFactor += (targetFactor - this.curFlipFactor) * 0.22;

      this.roamers.forEach((r, idx) => {
        if (!this.companionDinos[idx]) return;
        const rdx = r.tx - r.x;
        const rdy = r.ty - r.y;
        const rdist = Math.hypot(rdx, rdy);
        if (rdist > 2) {
          r.x += (rdx / rdist) * 0.55; r.y += (rdy / rdist) * 0.55; r.flip = rdx > 0.2;
        } else if ((this.frame + idx * 70) % 240 === 0) {
          const wp = this.waypoints[(idx + Math.floor(Math.random() * this.waypoints.length)) % this.waypoints.length];
          r.tx = wp.x + (idx - 1) * 24; r.ty = wp.y;
        }
      });

      this.particles = this.particles.filter((pt) => {
        pt.x += pt.vx; pt.y += pt.vy; pt.life -= 1; return pt.life > 0;
      });
    }

    render() {
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Base ocean fill behind panned/zoomed diorama
      const baseSea = ctx.createLinearGradient(0, 0, 0, h);
      baseSea.addColorStop(0, "#7dd3fc");
      baseSea.addColorStop(1, "#0284c7");
      ctx.fillStyle = baseSea;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.translate(w / 2 + this.panX, h / 2 + this.panY);
      ctx.scale(this.zoomScale, this.zoomScale);
      ctx.translate(-w / 2, -h / 2);

      if (this.islandBgImg && this.islandBgImg.complete && this.islandBgImg.naturalWidth > 0) {
        ctx.drawImage(this.islandBgImg, 0, 0, w, h);
      }

      this.drawTerrainDepthAndLighting(ctx);
      this.drawAnimatedWaterEffects(ctx);
      this.drawCloud(ctx, ((this.frame * 0.14) % (w + 160)) - 80, 22, 0.85);
      this.drawCloud(ctx, ((this.frame * 0.1 + 360) % (w + 160)) - 80, 34, 0.68);

      const unlocked = new Set(this.unlockedItems);
      const drawables = [
        { y: 202, draw: () => this.drawRestaurant(ctx, 180, 202) },
        { y: 124, draw: () => this.drawBedroom(ctx, 410, 124) },
        { y: 216, draw: () => this.drawPlayroom(ctx, 572, 216) },
        { y: 276, draw: () => this.drawEggHatchery(ctx, 126, 276) },
        { y: 322, draw: () => this.drawShop(ctx, 276, 322) },
        { y: 324, draw: () => this.drawHealthCenter(ctx, 500, 324) },
      ];

      // Official Native Trees (4 species from reference sheet1, cleanly grounded on soil/grass)
      const nativeTrees = [
        { id: "native_round_tree", x: 114, y: 142, w: 66, h: 64 },
        { id: "native_pink_tree",  x: 312, y: 142, w: 68, h: 62 },
        { id: "native_round_tree", x: 556, y: 146, w: 66, h: 64 },
        { id: "native_banana",     x: 82,  y: 218, w: 64, h: 62 },
        { id: "native_banana",     x: 636, y: 174, w: 64, h: 62 },
        { id: "native_coconut",    x: 94,  y: 326, w: 68, h: 66 },
        { id: "native_pink_tree",  x: 594, y: 334, w: 64, h: 60 },
        { id: "native_coconut",    x: 638, y: 272, w: 66, h: 64 },
      ];
      nativeTrees.forEach((nt, idx) => {
        drawables.push({ y: nt.y, draw: () => this.drawIslandProp(ctx, nt.id, nt.x, nt.y, nt.w, nt.h, true, idx) });
      });
      drawables.push({ y: 342, draw: () => this.drawIslandProp(ctx, "patch_monarch", 216, 342, 56, 36, false, 9) });
      drawables.push({ y: 198, draw: () => this.drawIslandProp(ctx, "patch_morpho", 456, 198, 56, 36, false, 10) });

      // Purchasable Island Decorations & Facilities (Matched 1:1 to Shop Sprites + Custom Placement)
      const propSpecs = {
        pond_lily:    { defX: 498, defY: 146, w: 86, h: 60 },
        tree_pine:    { defX: 114, defY: 186, w: 70, h: 66, sway: true },
        house_wood:   { defX: 366, defY: 246, w: 92, h: 76, label: "🏥 訓練屋", labelBg: "rgba(255, 228, 230, 0.94)" },
        tree_palm:    { defX: 620, defY: 314, w: 72, h: 62, sway: true },
        flower_patch: { defX: 218, defY: 270, w: 74, h: 52 },
        rest_camp:    { defX: 404, defY: 336, w: 84, h: 54 },
        play_swing:   { defX: 564, defY: 284, w: 82, h: 62 },
      };
      Object.entries(propSpecs).forEach(([pid, sp], idx) => {
        if (!unlocked.has(pid)) return;
        const cfg = this.islandLayout?.[pid];
        if (cfg?.hidden) return;
        const px = cfg?.x != null ? cfg.x : sp.defX;
        const py = cfg?.y != null ? cfg.y : sp.defY;
        drawables.push({
          y: py,
          draw: () => {
            this.drawIslandProp(ctx, pid, px, py, sp.w, sp.h, Boolean(sp.sway), idx + 20);
            if (sp.label) this.drawBuildingLabel(ctx, px, py - sp.h + 2, sp.label, sp.labelBg);
          },
        });
      });

      // Draw all terrain props, trees & buildings BEFORE dinosaurs so dinosaurs are ALWAYS on top!
      drawables.sort((a, b) => a.y - b.y);
      drawables.forEach((d) => d.draw());

      const dinoDrawables = [];
      if (this.showAllOwned) {
        this.companionDinos.forEach((cd, idx) => {
          const r = this.roamers[idx];
          if (r) dinoDrawables.push({ y: r.y, draw: () => this.drawOverworldPartner(ctx, r.x, r.y, cd, r.flip, 0.56, r.phase, false) });
        });
      }
      if (this.partnerDino) {
        dinoDrawables.push({
          y: this.dinoY,
          draw: () => this.drawOverworldPartner(ctx, this.dinoX, this.dinoY - this.jumpOffset, this.partnerDino, this.flipX, 0.74, 0, true),
        });
      }
      dinoDrawables.sort((a, b) => a.y - b.y);
      dinoDrawables.forEach((d) => d.draw());

      if (this.eatingAnim) {
        const prog = 1 - this.eatingAnim.timer / this.eatingAnim.maxTimer;
        const arcY = Math.sin(prog * Math.PI * 3) * 14;
        const fx = this.dinoX + (this.flipX ? 28 : -28) * (1 - Math.min(1, prog * 1.4));
        const fy = this.dinoY - 26 - Math.abs(arcY);
        drawFoodCanvas(ctx, this.eatingAnim.foodId || "food_apple", fx, fy, 1.0);
      }

      if (this.toyAnim) {
        const ta = this.toyAnim;
        if (ta.phase === "bubbles") {
          this.islandBubbles.forEach((b) => this.drawGlossyBubble(ctx, b.x, b.y, b.r, b.hue));
        } else if (ta.phase === "plush") {
          drawSolidToy(ctx, "toy_plush", this.dinoX + (this.flipX ? 22 : -22), this.dinoY - 22 - this.jumpOffset, Math.sin(this.frame * 0.2) * 0.14, 0.92);
        } else if (ta.phase === "trampoline") {
          drawSolidToy(ctx, "toy_trampoline", this.dinoX, this.dinoY + 2, 0, 1.15);
        } else {
          let tx = ta.landX, ty = ta.landY - 10, rot = 0;
          const isBall = (ta.toyId || "toy_ball") === "toy_ball";
          if (ta.phase === "throw") {
            const p = 1 - ta.timer / ta.maxThrow;
            tx = ta.originX + (ta.landX - ta.originX) * p;
            ty = ta.originY - 26 + (ta.landY - ta.originY) * p - Math.sin(p * Math.PI) * (isBall ? 46 : 58);
            rot = isBall ? p * Math.PI * 3 : p * Math.PI * 8;
          } else if (ta.phase === "chase") {
            tx = ta.landX;
            ty = ta.landY - 8 - (isBall ? Math.abs(Math.sin(this.frame * 0.28)) * 10 : 2);
          } else if (ta.phase === "fetch") {
            tx = this.dinoX + (this.flipX ? 26 : -26); ty = this.dinoY - 26 - this.jumpOffset;
          } else {
            tx = this.dinoX + (this.flipX ? 28 : -28); ty = this.dinoY - 10;
          }
          drawSolidToy(ctx, ta.toyId || "toy_ball", tx, ty, rot, 0.85);
        }
      }

      this.butterflies.forEach((b) => {
        const bx = b.bx + Math.sin(this.frame * b.speed + b.phase) * 26;
        const by = b.by + Math.cos(this.frame * b.speed * 1.4 + b.phase) * 12;
        const dx = Math.cos(this.frame * b.speed + b.phase);
        const flap = 0.34 + Math.abs(Math.sin(this.frame * 0.28 + b.phase)) * 0.66;
        const bImg = this.propImgs?.[b.kind];
        if (bImg && bImg.complete && bImg.naturalWidth > 0) {
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate((dx >= 0 ? 0.12 : -0.12) + Math.sin(this.frame * 0.15 + b.phase) * 0.08);
          ctx.scale((dx < 0 ? -1 : 1) * flap, 1);
          ctx.shadowColor = "rgba(15, 23, 42, 0.22)";
          ctx.shadowBlur = 4;
          ctx.shadowOffsetY = 3;
          ctx.drawImage(bImg, -10.5, -10.5, 21, 21);
          ctx.restore();
        }
      });

      this.birds.forEach((bird) => {
        const bx = ((bird.x + this.frame * bird.speed) % (w + 60)) - 30;
        const by = bird.y + Math.sin(this.frame * 0.05 + bird.phase) * 7;
        const wing = Math.sin(this.frame * 0.22 + bird.phase) * 5;
        ctx.strokeStyle = this.timeMode === "night" ? "rgba(226,232,240,0.65)" : "rgba(255,255,255,0.92)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(bx - 8, by + wing); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 4, bx + 8, by + wing); ctx.stroke();
      });

      this.petals.forEach((pt, idx) => {
        const px = pt.x + Math.sin(this.frame * 0.02 + pt.phase) * 18;
        const py = pt.y + ((this.frame * pt.speed + idx * 11) % 34) - 16;
        ctx.save();
        if (this.timeMode === "night") {
          const glow = 0.35 + Math.abs(Math.sin(this.frame * 0.06 + pt.phase)) * 0.6;
          ctx.fillStyle = `rgba(253, 224, 71, ${glow.toFixed(2)})`;
          ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.translate(px, py);
          ctx.rotate(this.frame * 0.04 + pt.phase);
          ctx.fillStyle = idx % 2 === 0 ? "rgba(249, 168, 212, 0.72)" : "rgba(187, 247, 208, 0.68)";
          ctx.beginPath(); ctx.ellipse(0, 0, 3.2, 1.8, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      this.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.font = "16px sans-serif";
        ctx.fillText(pt.symbol, pt.x, pt.y);
      });
      ctx.globalAlpha = 1;

      if (this.bubbleText) {
        ctx.save();
        ctx.font = "700 13px 'Noto Sans TC', sans-serif";
        const text = this.bubbleText.length > 26 ? this.bubbleText.slice(0, 25) + "…" : this.bubbleText;
        const tw = Math.min(380, ctx.measureText(text).width + 38);
        const bx = Math.max(16, Math.min(w - tw - 16, this.dinoX - tw / 2));
        const by = Math.max(12, this.dinoY - 106 - this.jumpOffset);
        ctx.shadowColor = "rgba(15, 23, 42, 0.25)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
        ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
        ctx.beginPath(); ctx.roundRect(bx, by, tw, 34, 12); ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = "#ef4444"; ctx.fillRect(bx + 7, by + 7, 4, 20);
        ctx.fillStyle = "#0f172a"; ctx.textAlign = "center";
        ctx.fillText(text, bx + tw / 2 + 4, by + 21);
        ctx.restore();
      }

      ctx.restore(); // end pan/zoom camera transform

      if (this.timeMode === "sunset") {
        ctx.fillStyle = "rgba(251, 146, 60, 0.14)";
        ctx.fillRect(0, 0, w, h);
      } else if (this.timeMode === "night") {
        ctx.fillStyle = "rgba(15, 23, 42, 0.24)";
        ctx.fillRect(0, 0, w, h);
      }

      if (this.zoomScale > 1.02) {
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
        ctx.beginPath();
        ctx.roundRect(w - 92, 10, 80, 24, 12);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 11px 'Noto Sans TC', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`🔍 ${this.zoomScale.toFixed(1)}x`, w - 52, 26);
        ctx.restore();
      }
    }

    drawTerrainDepthAndLighting(ctx) {
      ctx.save();
      // Highland forest emerald depth glaze (NW)
      const nwG = ctx.createRadialGradient(175, 160, 18, 175, 160, 165);
      nwG.addColorStop(0, "rgba(167, 243, 208, 0.16)"); nwG.addColorStop(1, "rgba(167, 243, 208, 0)");
      ctx.fillStyle = nwG; ctx.beginPath(); ctx.arc(175, 160, 165, 0, Math.PI * 2); ctx.fill();

      // Sunlit lake & meadow glow (NE / Center)
      const neG = ctx.createRadialGradient(475, 165, 16, 475, 165, 150);
      neG.addColorStop(0, "rgba(186, 230, 253, 0.18)"); neG.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = neG; ctx.beginPath(); ctx.arc(475, 165, 150, 0, Math.PI * 2); ctx.fill();

      // Golden sandy beach sunlight (South)
      const sG = ctx.createRadialGradient(375, 345, 25, 375, 345, 240);
      sG.addColorStop(0, this.timeMode === "night" ? "rgba(251, 146, 60, 0.12)" : "rgba(254, 240, 138, 0.22)");
      sG.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = sG; ctx.beginPath(); ctx.ellipse(375, 345, 240, 75, 0, 0, Math.PI * 2); ctx.fill();

      // Subtle drifting sunlight shaft from top-left across central plaza
      if (this.timeMode !== "night") {
        const sunG = ctx.createLinearGradient(90, 20, 560, 320);
        sunG.addColorStop(0, "rgba(255, 251, 235, 0.13)");
        sunG.addColorStop(0.55, "rgba(254, 240, 138, 0.05)");
        sunG.addColorStop(1, "rgba(255, 251, 235, 0)");
        ctx.fillStyle = sunG; ctx.fillRect(0, 0, this.w, this.h);
      }
      ctx.restore();
    }

    drawAnimatedWaterEffects(ctx) {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const offset = ((this.frame * 1.4 + i * 18) % 68);
        const yPos = 96 + offset;
        const alpha = Math.sin((offset / 68) * Math.PI) * 0.42;
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(234 + i * 5.5, yPos); ctx.lineTo(236 + i * 5.5, yPos + 14); ctx.stroke();
      }
      const mistR = 16 + Math.sin(this.frame * 0.14) * 3.5;
      const mistG = ctx.createRadialGradient(246, 168, 2, 246, 168, mistR);
      mistG.addColorStop(0, "rgba(255, 255, 255, 0.62)"); mistG.addColorStop(1, "rgba(224, 242, 254, 0)");
      ctx.fillStyle = mistG; ctx.beginPath(); ctx.ellipse(246, 168, mistR * 1.6, mistR * 0.7, 0, 0, Math.PI * 2); ctx.fill();

      // Gentle river shimmer along central channel
      for (let i = 0; i < 4; i++) {
        const t = ((this.frame * 0.45 + i * 24) % 90) / 90;
        const rx = 252 + t * 56;
        const ry = 188 + t * 72;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(Math.sin(t * Math.PI) * 0.34).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(rx - 6, ry); ctx.quadraticCurveTo(rx, ry + 2, rx + 7, ry - 1); ctx.stroke();
      }

      ctx.beginPath(); ctx.ellipse(484, 134, 58, 23, -0.08, 0, Math.PI * 2); ctx.clip();
      const skyTint = this.timeMode === "night" ? "rgba(191, 219, 254, 0.18)" : this.timeMode === "sunset" ? "rgba(253, 186, 116, 0.24)" : "rgba(255, 255, 255, 0.24)";
      for (let i = 0; i < 4; i++) {
        const rx = 446 + ((this.frame * 0.35 + i * 28) % 82);
        const ry = 122 + (i % 3) * 9 + Math.sin(this.frame * 0.08 + i) * 1.5;
        ctx.strokeStyle = skyTint; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(rx - 10, ry); ctx.quadraticCurveTo(rx, ry - 2, rx + 10, ry); ctx.stroke();
      }
      ctx.restore();

      // Shoreline surf foam waves & subtle beach footprints on lower sandy shore
      ctx.save();
      const surfShift = Math.sin(this.frame * 0.05) * 4;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(75, 392 + surfShift * 0.4);
      ctx.quadraticCurveTo(360, 412 + surfShift, 645, 388 + surfShift * 0.4);
      ctx.stroke();
      [[312, 368], [326, 372], [340, 367], [354, 371]].forEach(([fx, fy]) => {
        ctx.fillStyle = "rgba(180, 83, 9, 0.18)";
        ctx.beginPath(); ctx.ellipse(fx, fy, 4, 2.2, 0.2, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }

    drawGlossyBubble(ctx, x, y, r, hue = 195) {
      ctx.save();
      const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.1, x, y, r);
      g.addColorStop(0, "rgba(255, 255, 255, 0.92)");
      g.addColorStop(0.55, `hsla(${hue}, 90%, 72%, 0.78)`);
      g.addColorStop(1, `hsla(${(hue + 60) % 360}, 95%, 64%, 0.9)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, Math.max(1.5, r * 0.24), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawCloud(ctx, x, y, s) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.fillStyle = this.timeMode === "night" ? "rgba(148,163,184,0.35)" : "rgba(255,255,255,0.88)";
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.arc(18, -5, 20, 0, Math.PI * 2); ctx.arc(38, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawOverworldPartner(ctx, x, y, dino, flip, scale = 0.72, phase = 0, isPartner = false) {
      const mood = isPartner && this.eatingAnim ? "eating" : isPartner && this.toyAnim ? "cheering" : dino?.care_status === "yawning" ? "yawning" : dino?.care_status === "deep_sleep" ? "sleeping" : "idle";
      const chewSquash = isPartner && this.eatingAnim ? Math.sin(this.frame * 0.42) * 0.08 : 0;
      const bob = Math.sin(this.frame * 0.1 + phase) * 2.8;
      const depthScale = 0.84 + (Math.max(100, Math.min(this.h, y)) / this.h) * 0.28;
      const effScale = scale * depthScale;
      const img = getDinoSpriteImg(dino, mood, dino?.dino_level || 1);
      const drawW = 86 * effScale;
      const drawH = 74 * effScale;

      ctx.save();
      const groundY = y + (isPartner ? this.jumpOffset * 0.72 : 0) + 2;
      const airShrink = Math.max(0.55, 1 - (isPartner ? this.jumpOffset : 0) * 0.012);
      const aoGrad = ctx.createRadialGradient(x, groundY, 2, x, groundY, 34 * effScale * airShrink);
      aoGrad.addColorStop(0, "rgba(18, 42, 22, 0.40)"); aoGrad.addColorStop(1, "rgba(18, 42, 22, 0)");
      ctx.fillStyle = aoGrad; ctx.beginPath(); ctx.ellipse(x, groundY, 34 * effScale * airShrink, 11 * effScale * airShrink, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.save();
      const stretchY = isPartner && this.jumpOffset > 6 ? 1 + Math.min(0.14, this.jumpOffset * 0.004) : 1;
      const flipScale = isPartner ? this.curFlipFactor : (flip ? -1 : 1);
      ctx.translate(x, y + bob);
      ctx.scale(flipScale * (1 + chewSquash) / Math.sqrt(stretchY), (1 - chewSquash) * stretchY);
      ctx.shadowColor = "rgba(15, 23, 42, 0.24)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
      drawSpriteContain(ctx, img, 0, 4, drawW, drawH);
      ctx.restore();

      if (isPartner) {
        ctx.save(); ctx.shadowColor = "rgba(250, 204, 21, 0.65)"; ctx.shadowBlur = 8; ctx.fillStyle = "#fde047";
        ctx.beginPath(); ctx.moveTo(x - 6, y - drawH * 0.84 - 8); ctx.lineTo(x + 6, y - drawH * 0.84 - 8); ctx.lineTo(x, y - drawH * 0.84); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      if (dino?.name) {
        const baseName = dino.name.includes("・") ? dino.name.split("・")[1] : dino.name;
        const shortName = `Lv.${dino.dino_level || 1} ${baseName}`;
        ctx.save(); ctx.font = "700 10px 'Noto Sans TC', sans-serif";
        const nw = ctx.measureText(shortName).width + 14;
        ctx.shadowColor = "rgba(15, 23, 42, 0.28)"; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
        ctx.fillStyle = isPartner ? "rgba(254, 240, 138, 0.94)" : "rgba(15, 23, 42, 0.72)";
        ctx.beginPath(); ctx.roundRect(x - nw / 2, y + 6, nw, 17, 8.5); ctx.fill();
        ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = isPartner ? "#422006" : "#f8fafc"; ctx.textAlign = "center";
        ctx.fillText(shortName, x, y + 18); ctx.restore();
      }
    }

    drawIslandProp(ctx, id, x, y, maxW, maxH, sway = false, seed = 0) {
      const img = this.propImgs?.[id];
      if (!img || !img.complete || img.naturalWidth <= 0) return false;
      ctx.save();
      this.drawSoftGroundShadow(ctx, x, y + 4, maxW * 0.36, 8);
      ctx.translate(x, y + 5);
      if (sway) ctx.rotate(Math.sin(this.frame * 0.032 + seed) * 0.015);
      drawSpriteContain(ctx, img, 0, 0, maxW, maxH);
      ctx.restore();
      return true;
    }

    drawBuildingAsset(ctx, id, x, y, maxW, maxH, yOffset = 28) {
      const img = this.buildingImgs?.[id];
      if (!img || !img.complete || img.naturalWidth <= 0) return false;
      ctx.save();
      this.drawSoftGroundShadow(ctx, x, y + yOffset - 3, maxW * 0.42, 13);
      drawSpriteContain(ctx, img, x, y + yOffset, maxW, maxH);
      if (this.timeMode === "night" || this.timeMode === "sunset") {
        const wg = ctx.createRadialGradient(x, y + yOffset - maxH * 0.36, 2, x, y + yOffset - maxH * 0.36, maxW * 0.36);
        wg.addColorStop(0, "rgba(253, 224, 71, 0.24)");
        wg.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.arc(x, y + yOffset - maxH * 0.36, maxW * 0.36, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      return true;
    }

    drawBuildingLabel(ctx, x, y, label, bg = "rgba(255,255,255,0.94)") {
      ctx.save();
      ctx.font = "700 11px 'Noto Sans TC', sans-serif";
      const tw = ctx.measureText(label).width + 16;
      ctx.shadowColor = "rgba(15, 23, 42, 0.28)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x - tw / 2, y, tw, 21, 10.5); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = "#1e293b"; ctx.textAlign = "center"; ctx.fillText(label, x, y + 14);
      ctx.restore();
    }

    drawSoftGroundShadow(ctx, x, y, rx, ry) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
      g.addColorStop(0, "rgba(18, 42, 22, 0.36)"); g.addColorStop(1, "rgba(18, 42, 22, 0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    }

    drawMiniBuildingBase(ctx, x, y, wallFront, wallSide, roofLight, roofDark, doorCol, emblemCol, label, labelBg) {
      ctx.save();
      this.drawSoftGroundShadow(ctx, x, y + 25, 46, 12);
      // Stone Masonry Foundation Plinth
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath(); ctx.moveTo(x - 35, y + 16); ctx.lineTo(x + 9, y + 20); ctx.lineTo(x + 35, y + 10); ctx.lineTo(x + 35, y + 17); ctx.lineTo(x + 9, y + 27); ctx.lineTo(x - 35, y + 23); ctx.closePath(); ctx.fill();
      // Left Front Wall + Wood Timber Trim
      ctx.fillStyle = wallFront;
      ctx.beginPath(); ctx.moveTo(x - 33, y - 9); ctx.lineTo(x + 9, y - 5); ctx.lineTo(x + 9, y + 22); ctx.lineTo(x - 33, y + 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = wallSide;
      ctx.beginPath(); ctx.moveTo(x + 9, y - 5); ctx.lineTo(x + 33, y - 14); ctx.lineTo(x + 33, y + 13); ctx.lineTo(x + 9, y + 22); ctx.closePath(); ctx.fill();
      // Timber Corner Posts + Stone Trim
      ctx.fillStyle = "#92400e"; ctx.fillRect(x - 34, y - 9, 3, 27); ctx.fillRect(x + 7, y - 5, 3, 27);
      // Gabled Shingled Roof with Eaves Overhang
      const rg = ctx.createLinearGradient(x - 38, y - 32, x + 14, y - 3);
      rg.addColorStop(0, roofLight); rg.addColorStop(1, roofDark);
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.moveTo(x - 39, y - 7); ctx.lineTo(x - 11, y - 31); ctx.lineTo(x + 15, y - 28); ctx.lineTo(x + 11, y - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = roofDark;
      ctx.beginPath(); ctx.moveTo(x + 15, y - 28); ctx.lineTo(x + 38, y - 13); ctx.lineTo(x + 11, y - 3); ctx.closePath(); ctx.fill();
      // Cute Roof Ridge & Chimney Accent
      ctx.fillStyle = "#78350f"; ctx.fillRect(x + 16, y - 30, 6, 10);
      ctx.fillStyle = emblemCol;
      ctx.beginPath(); ctx.arc(x - 10, y - 21, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 1.6; ctx.stroke();
      // Arched Timber Door + Awning Step
      ctx.fillStyle = doorCol;
      ctx.beginPath(); ctx.roundRect(x - 18, y + 4, 13, 17, [5, 5, 1, 1]); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(x - 9, y + 13, 1.5, 0, Math.PI * 2); ctx.fill();
      // Multipane Glowing Window + Flower Planter Box
      ctx.fillStyle = this.timeMode === "day" ? "#bae6fd" : "#fde047";
      ctx.beginPath(); ctx.roundRect(x + 14, y - 2, 13, 11, 2.5); ctx.fill();
      ctx.strokeStyle = "#78350f"; ctx.lineWidth = 1.2; ctx.strokeRect(x + 14, y - 2, 13, 11);
      ctx.fillStyle = "#b45309"; ctx.fillRect(x + 13, y + 8, 15, 4);
      ctx.fillStyle = "#fb7185"; ctx.beginPath(); ctx.arc(x + 17, y + 7, 2.2, 0, Math.PI * 2); ctx.arc(x + 23, y + 7, 2.2, 0, Math.PI * 2); ctx.fill();
      this.drawBuildingLabel(ctx, x, y - 50, label, labelBg);
      ctx.restore();
    }

    drawRestaurant(ctx, x, y) {
      if (!this.drawBuildingAsset(ctx, "restaurant", x, y, 118, 112, 34)) {
        this.drawMiniBuildingBase(ctx, x, y, "#fffdf5", "#fdba74", "#fb923c", "#ea580c", "#9a3412", "#facc15", "🍽️ 餐廳", "rgba(254, 243, 199, 0.94)");
      }
    }
    drawPlayroom(ctx, x, y) {
      if (!this.drawBuildingAsset(ctx, "playroom", x, y, 116, 86, 30)) {
        this.drawMiniBuildingBase(ctx, x, y, "#dbeafe", "#93c5fd", "#7dd3fc", "#0284c7", "#f43f5e", "#facc15", "🎮 遊戲室", "rgba(219, 234, 254, 0.94)");
      }
    }
    drawBedroom(ctx, x, y) {
      if (!this.drawBuildingAsset(ctx, "bedroom", x, y, 114, 84, 28)) {
        this.drawMiniBuildingBase(ctx, x, y, "#f5f3ff", "#ddd6fe", "#a78bfa", "#6d28d9", "#4c1d95", "#fde047", "🛏️ 臥室", "rgba(237, 233, 254, 0.94)");
      }
    }
    drawShop(ctx, x, y) {
      if (!this.drawBuildingAsset(ctx, "shop", x, y, 116, 86, 32)) {
        this.drawMiniBuildingBase(ctx, x, y, "#fff1f2", "#fbcfe8", "#f472b6", "#db2777", "#be185d", "#fde047", "🛍️ 恐龍商店", "rgba(252, 231, 243, 0.94)");
      }
    }
    drawHealthCenter(ctx, x, y) {
      if (!this.drawBuildingAsset(ctx, "health", x, y, 118, 112, 34)) {
        this.drawMiniBuildingBase(ctx, x, y, "#ffffff", "#e2e8f0", "#4ade80", "#16a34a", "#0ea5e9", "#ef4444", "🏥 健康中心", "rgba(220, 252, 231, 0.94)");
      }
    }
    drawPokeCenter(ctx, x, y) {
      if (!this.drawBuildingAsset(ctx, "center", x, y, 114, 86, 30)) {
        this.drawMiniBuildingBase(ctx, x, y, "#ffffff", "#cbd5e1", "#fb7185", "#be123c", "#38bdf8", "#ffffff", "🏥 訓練屋", "rgba(255, 228, 230, 0.94)");
      }
    }

    drawEggHatchery(ctx, x, y) {
      if (this.drawBuildingAsset(ctx, "eggs", x, y, 114, 112, 32)) return;
      ctx.save();
      this.drawSoftGroundShadow(ctx, x, y + 20, 32, 10);
      // Stone Conservatory Base
      ctx.fillStyle = "#cbd5e1"; ctx.beginPath(); ctx.ellipse(x, y + 14, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.ellipse(x, y + 11, 23, 8, 0, 0, Math.PI * 2); ctx.fill();
      // Glass Incubator Dome with Warm Golden Core
      const eg = ctx.createRadialGradient(x - 5, y - 10, 3, x, y - 2, 22);
      eg.addColorStop(0, "rgba(255, 255, 255, 0.96)");
      eg.addColorStop(0.55, "rgba(186, 230, 253, 0.85)");
      eg.addColorStop(1, "rgba(13, 148, 136, 0.88)");
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.ellipse(x, y - 2, 19, 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 18, y + 2); ctx.quadraticCurveTo(x, y + 8, x + 18, y + 2); ctx.stroke();
      // Glowing Egg inside Dome
      ctx.fillStyle = "#fbcfe8"; ctx.beginPath(); ctx.ellipse(x, y + 2, 7.5, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(x, y - 25, 4.5, 0, Math.PI * 2); ctx.fill();
      this.drawBuildingLabel(ctx, x, y - 40, "🥚 孵化室", "rgba(250, 232, 255, 0.94)");
      ctx.restore();
    }

    drawBerryTree(ctx, x, y) {
      ctx.save(); const sway = Math.sin(this.frame * 0.04) * 1.4;
      this.drawSoftGroundShadow(ctx, x, y + 17, 18, 6);
      ctx.fillStyle = "#92400e"; ctx.beginPath(); ctx.roundRect(x - 4.5, y - 1, 9, 17, 3); ctx.fill();
      const leafG = ctx.createRadialGradient(x - 6 + sway, y - 18, 3, x + sway, y - 11, 21);
      leafG.addColorStop(0, "#86efac"); leafG.addColorStop(1, "#15803d");
      ctx.fillStyle = leafG; ctx.beginPath(); ctx.arc(x + sway, y - 11, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f43f5e"; ctx.beginPath(); ctx.arc(x - 7 + sway, y - 11, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawPalm(ctx, x, y) {
      ctx.save(); const sway = Math.sin(this.frame * 0.05) * 2.2;
      this.drawSoftGroundShadow(ctx, x, y + 8, 16, 5.5);
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.roundRect(x - 4, y - 25, 8, 31, 4); ctx.fill();
      ctx.fillStyle = "#22c55e";
      [[-17, -27], [17, -27], [0, -34]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(x + dx + sway, y + dy, 15, 6, 0, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
    }

    drawPond(ctx, x, y) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)"; ctx.lineWidth = 1.6;
      const rPulse = 10 + (this.frame % 26) * 0.5;
      ctx.beginPath(); ctx.ellipse(x + 12, y - 2, rPulse, rPulse * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      [[-18, 4], [18, -5]].forEach(([lx, ly], idx) => {
        ctx.fillStyle = "#22c55e"; ctx.beginPath(); ctx.ellipse(x + lx, y + ly, 10, 6.5, idx * 0.4, 0.25, Math.PI * 1.9); ctx.lineTo(x + lx, y + ly); ctx.closePath(); ctx.fill();
        ctx.fillStyle = idx === 0 ? "#f472b6" : "#fde047"; ctx.beginPath(); ctx.arc(x + lx, y + ly - 2, 4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }

    drawFlowers(ctx, x, y) {
      ctx.save();
      ["#fb7185", "#facc15", "#38bdf8", "#c084fc"].forEach((c, idx) => {
        const fx = x + idx * 11, fy = y + (idx % 2) * 7;
        ctx.fillStyle = "#16a34a"; ctx.beginPath(); ctx.ellipse(fx, fy + 3, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(fx, fy, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fef9c3"; ctx.beginPath(); ctx.arc(fx, fy, 1.8, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }

    drawCampfire(ctx, x, y) {
      ctx.save();
      const glowR = this.timeMode === "day" ? 26 : 42;
      const glowG = ctx.createRadialGradient(x, y - 4, 3, x, y - 4, glowR);
      glowG.addColorStop(0, "rgba(251, 146, 60, 0.45)"); glowG.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = glowG; ctx.beginPath(); ctx.arc(x, y - 4, glowR, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#78350f"; ctx.beginPath(); ctx.roundRect(x - 16, y + 3, 32, 8, 4); ctx.fill();
      const s = 1 + Math.sin(this.frame * 0.22) * 0.14;
      ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.arc(x, y - 2, 10 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(x, y, 5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawSwing(ctx, x, y) {
      ctx.save(); this.drawSoftGroundShadow(ctx, x + 4, y + 18, 22, 6);
      const sw = Math.sin(this.frame * 0.08) * 5;
      ctx.strokeStyle = "#92400e"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x - 18, y + 16); ctx.lineTo(x - 9, y - 22); ctx.lineTo(x + 19, y - 22); ctx.lineTo(x + 28, y + 16); ctx.stroke();
      ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - 1, y - 22); ctx.lineTo(x - 1 + sw, y + 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 11, y - 22); ctx.lineTo(x + 11 + sw, y + 2); ctx.stroke();
      ctx.fillStyle = "#f59e0b"; ctx.beginPath(); ctx.roundRect(x - 6 + sw, y + 1, 22, 7, 3); ctx.fill();
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // 5. Warm 3D Cartoon Restaurant Scene (15 Foods + Multi-Dino Personality Dining!)
  // ---------------------------------------------------------------------------
  class RestaurantSceneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 480;
      this.h = 276;
      canvas.width = this.w;
      canvas.height = this.h;
      this.dino = null;
      this.companion = null;
      this.frame = 0;
      this.rafId = null;
      this.anim = null;
      this.particles = [];
    }

    setRehabMode(mode) { this.rehabMode = mode || "free"; }

    setDino(dino) {
      this.dino = dino;
      this.companion = null;
      if (dino) {
        getDinoSpriteImg(dino, "idle", dino.dino_level || 1);
      }
    }

    spawnParticles(x, y, symbol, count = 6) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 44, y: y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 1.1, vy: -1.1 - Math.random() * 0.9,
          life: 50 + Math.random() * 20, maxLife: 70, symbol,
        });
      }
    }

    triggerServe(foodId = "food_apple", isFav = false, isDisliked = false) {
      this.anim = { phase: "serve", timer: 30, maxServe: 30, foodId, isFav, isDisliked };
      this.spawnParticles(300, 185, "✨", 5);
    }

    start() {
      if (this.rafId) return;
      const tick = () => { this.frame++; this.step(); this.render(); this.rafId = requestAnimationFrame(tick); };
      this.rafId = requestAnimationFrame(tick);
    }
    stop() { if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    step() {
      if (this.anim) {
        const a = this.anim; a.timer--;
        if (a.phase === "serve" && a.timer <= 0) { a.phase = "eat"; a.timer = 64; a.maxEat = 64; }
        else if (a.phase === "eat") {
          if (a.timer % 16 === 0) this.spawnParticles(288, 174, a.isDisliked ? "💧" : "✨", 2);
          if (a.timer <= 0) {
            a.phase = "react"; a.timer = 78;
            this.spawnParticles(192, 132, a.isFav ? "💖" : a.isDisliked ? "😅" : "🎵", a.isFav ? 8 : 5);
          }
        } else if (a.phase === "react" && a.timer <= 0) { this.anim = null; }
      }
      this.particles = this.particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.life--; return p.life > 0; });
    }

    render() {
      const ctx = this.ctx, w = this.w, h = this.h;
      ctx.imageSmoothingEnabled = true;

      // Soft 3D gradient walls & wainscoting
      const wallG = ctx.createLinearGradient(0, 0, 0, 194);
      wallG.addColorStop(0, "#fffbeb"); wallG.addColorStop(1, "#ffedd5");
      ctx.fillStyle = wallG; ctx.fillRect(0, 0, w, 194);
      ctx.fillStyle = "#fdba74"; ctx.fillRect(0, 150, w, 44);

      // Arched Garden Window
      ctx.save();
      ctx.fillStyle = "#bae6fd"; ctx.beginPath(); ctx.roundRect(36, 26, 110, 96, [48, 48, 8, 8]); ctx.fill();
      ctx.fillStyle = "#4ade80"; ctx.beginPath(); ctx.arc(70, 108, 26, Math.PI, 0); ctx.arc(116, 110, 22, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(120, 54, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#b45309"; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(36, 26, 110, 96, [48, 48, 8, 8]); ctx.stroke();
      ctx.restore();

      // Bistro Display Shelf & Fruit Platter Counter + Kitchen Stove
      ctx.fillStyle = "#78350f"; ctx.fillRect(0, 0, w, 14);
      ctx.fillStyle = "#92400e"; ctx.beginPath(); ctx.roundRect(172, 28, 128, 66, 8); ctx.fill();
      ctx.fillStyle = "#1e293b"; ctx.beginPath(); ctx.roundRect(178, 34, 116, 54, 6); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.font = "700 11px 'Noto Sans TC', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("✨ 元氣點心吧", 236, 54);
      drawFoodCanvas(ctx, "food_apple", 206, 70, 0.52);
      drawFoodCanvas(ctx, "food_strawberry", 236, 70, 0.52);
      drawFoodCanvas(ctx, "food_honeycake", 266, 70, 0.52);
      ctx.textAlign = "left";

      // Kitchen Counter + Steaming Pot + Pastry Display Case + Fruit Platter on Right
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.roundRect(334, 116, 136, 78, 6); ctx.fill();
      ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.roundRect(330, 108, 144, 12, 4); ctx.fill();
      ctx.fillStyle = "#475569"; ctx.beginPath(); ctx.roundRect(338, 86, 22, 22, 4); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.beginPath(); ctx.arc(348, 76 - (this.frame % 16) * 0.6, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(186, 230, 253, 0.72)"; ctx.beginPath(); ctx.arc(386, 108, 19, Math.PI, 0); ctx.fill();
      drawFoodCanvas(ctx, "food_fruitcake", 386, 99, 0.55);
      drawFoodCanvas(ctx, "food_smoothie", 430, 96, 0.65);

      // Warm Hanging Pendant Lamps
      [152, 344].forEach((lx) => {
        const coneG = ctx.createLinearGradient(lx, 30, lx, 180);
        coneG.addColorStop(0, "rgba(254, 240, 138, 0.25)"); coneG.addColorStop(1, "rgba(254, 240, 138, 0)");
        ctx.fillStyle = coneG; ctx.beginPath(); ctx.moveTo(lx - 14, 34); ctx.lineTo(lx + 14, 34); ctx.lineTo(lx + 46, 180); ctx.lineTo(lx - 46, 180); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ea580c"; ctx.beginPath(); ctx.arc(lx, 30, 15, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(lx, 31, 6, 0, Math.PI); ctx.fill();
      });

      // Warm Checkered Tile Floor
      const tileW = 40, tileH = 22;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 13; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? "#fef3c7" : "#fed7aa";
          ctx.fillRect(c * tileW, 194 + r * tileH, tileW, tileH);
        }
      }

      // Main Partner Dino (only the player's currently selected partner appears!)
      const isEating = this.anim && this.anim.phase === "eat";
      const isReact = this.anim && this.anim.phase === "react";
      const mood = isEating ? "eating" : isReact && !this.anim.isDisliked ? "cheering" : "idle";
      const chewSq = isEating ? Math.sin(this.frame * 0.45) * 0.08 : 0;
      const jump = isReact && !this.anim.isDisliked ? Math.abs(Math.sin(this.frame * 0.25)) * 16 : 0;
      const leanX = isEating ? 16 : (this.dino?.personality_id === "foodie" ? 12 : 0);
      const bob = Math.sin(this.frame * 0.08) * 2.5;

      // Dino Chair & Soft Drop Shadow
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.roundRect(142, 206, 40, 34, 6); ctx.fill();
      ctx.fillStyle = "rgba(15,23,42,0.16)"; ctx.beginPath(); ctx.ellipse(182 + leanX, 246, 46, 11, 0, 0, Math.PI * 2); ctx.fill();

      if (this.dino) {
        const img = getDinoSpriteImg(this.dino, mood, this.dino?.dino_level || 1);
        ctx.save();
        ctx.translate(182 + leanX, 240 - jump + bob);
        ctx.scale(-(1 + chewSq), 1 - chewSq);
        drawSpriteContain(ctx, img, 0, 10, 120, 102);
        ctx.restore();
      }

      // Cozy 3D Dining Table + Porcelain Plate
      const tblX = 304, tblY = 212;
      ctx.fillStyle = "rgba(15,23,42,0.18)"; ctx.beginPath(); ctx.ellipse(tblX, 258, 66, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#92400e"; ctx.fillRect(tblX - 10, tblY + 12, 20, 44);
      ctx.beginPath(); ctx.ellipse(tblX, 254, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(tblX, tblY, 70, 23, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f43f5e";
      for (let rx = -50; rx <= 42; rx += 20) ctx.fillRect(tblX + rx, tblY + 10, 10, 8);
      ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.ellipse(tblX - 12, tblY - 2, 28, 10, 0, 0, Math.PI * 2); ctx.fill();

      if (this.anim) {
        const a = this.anim;
        if (a.phase === "serve") {
          const p = 1 - a.timer / a.maxServe;
          const fx = 435 + (tblX - 12 - 435) * p;
          const fy = 152 + (tblY - 6 - 152) * p - Math.sin(p * Math.PI) * 34;
          drawFoodCanvas(ctx, a.foodId, fx, fy, 1.1);
        } else if (a.phase === "eat") {
          const sc = Math.max(0.25, a.timer / a.maxEat) * 1.1;
          drawFoodCanvas(ctx, a.foodId, tblX - 12, tblY - 6 - Math.abs(Math.sin(this.frame * 0.4)) * 5, sc);
        }
      }

      this.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.font = "17px sans-serif"; ctx.fillText(p.symbol, p.x, p.y);
      });
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------------------
  // 6. Real 3D Playroom Scene (All 11 Toys + Multi-Dino Personality Play!)
  // ---------------------------------------------------------------------------
  class PlayroomSceneRenderer {
    constructor(canvas, onFloorThrow = null) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 480;
      this.h = 276;
      canvas.width = this.w;
      canvas.height = this.h;
      this.dino = null;
      this.companion = null;
      this.frame = 0;
      this.rafId = null;
      this.homeX = 148;
      this.homeY = 230;
      this.dinoX = this.homeX;
      this.dinoY = this.homeY;
      this.dinoFlip = true;
      this.dinoFlipFactor = -1;
      this.jumpOffset = 0;
      this.anim = null;
      this.bubbles = [];
      this.trampolineSag = 0;
      this.particles = [];
      this.hoverSpot = null;
      this.equippedEmoji = "⚽";
      this.equippedToyId = "toy_ball";
      this.rehabMode = "free";
      this.aiCooldown = 0;
      this.aiTargetBubble = null;
      this.goldenPopCount = 0;
      this.poppedTotal = 0;
      this.onFloorThrow = onFloorThrow;
      this.onBubbleFinish = null;

      canvas.addEventListener("mousemove", (e) => {
        const rect = canvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / rect.width) * this.w;
        const cy = ((e.clientY - rect.top) / rect.height) * this.h;
        this.hoverSpot = cy >= 168 ? { x: Math.max(44, Math.min(444, cx)), y: Math.max(190, Math.min(258, cy)) } : null;
      });
      canvas.addEventListener("mouseleave", () => { this.hoverSpot = null; });
      canvas.addEventListener("click", (e) => {
        if (!this.onFloorThrow) return;
        const rect = canvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / rect.width) * this.w;
        const cy = ((e.clientY - rect.top) / rect.height) * this.h;
        this.onFloorThrow(Math.max(44, Math.min(444, cx)), Math.max(190, Math.min(258, cy)));
      });
    }

    setEquippedEmoji(emoji, toyId = null) {
      this.equippedEmoji = emoji || "⚽";
      if (toyId) this.equippedToyId = toyId;
    }

    setRehabMode(mode) { this.rehabMode = mode || "free"; }

    setDino(dino) {
      this.dino = dino;
      this.companion = null;
      if (dino) getDinoSpriteImg(dino, "idle", dino.dino_level || 1);
    }

    spawnParticles(x, y, symbol, count = 6) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 38, y: y + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 1.2, vy: -1.1 - Math.random() * 0.9,
          life: 48 + Math.random() * 20, maxLife: 68, symbol,
        });
      }
    }

    triggerPet() { this.jumpOffset = 18; this.spawnParticles(this.dinoX, this.dinoY - 64, "💖", 8); }

    triggerThrowAndFetch(toyEmoji = "⚽", toyId = "toy_ball", customX = null, customY = null) {
      this.dinoX = this.homeX; this.dinoY = this.homeY; this.dinoFlip = true;
      this.bubbles = []; this.trampolineSag = 0;

      if (toyId === "toy_bubbles") {
        this.goldenPopCount = 0;
        this.poppedTotal = 0;
        this.aiCooldown = 0;
        this.aiTargetBubble = null;
        this.anim = { mode: "bubbles", phase: "play", toyEmoji, toyId, timer: 255, machineX: 84, machineY: 226 };
        for (let i = 0; i < 8; i++) this.spawnPlayroomBubble(98, 198, i);
        this.spawnParticles(98, 195, "✨", 6);
        return;
      }
      if (toyId === "toy_plush") {
        // Walk to plush -> pick up -> hug chest & sway -> sit hugging -> put down emotion
        this.anim = { mode: "plush", phase: "walk_to", toyEmoji, toyId, timer: 205, plushX: 292, plushY: 228 };
        return;
      }
      if (toyId === "toy_trampoline") {
        this.anim = { mode: "trampoline", phase: "approach", toyEmoji, toyId, timer: 195, trampX: 282, trampY: 226, bounceProg: 0, lastSparkBounce: -1 };
        this.spawnParticles(282, 200, "✨", 5);
        return;
      }

      const landX = customX ?? (372 + (Math.random() - 0.5) * 44);
      const landY = customY ?? (228 + (Math.random() - 0.5) * 14);
      this.anim = { mode: "throw", phase: "throw", toyEmoji, toyId, timer: 32, maxThrow: 32, originX: 62, originY: 184, landX, landY };
      this.spawnParticles(62, 178, "✨", 4);
    }

    spawnPlayroomBubble(ox = 98, oy = 198, slotIndex = -1) {
      const mode = this.rehabMode || "free";
      const sector = slotIndex >= 0 ? (slotIndex % 5) : Math.floor(Math.random() * 5);
      let tx = 240, ty = 140;
      for (let attempt = 0; attempt < 9; attempt++) {
        if (mode === "left") {
          tx = 64 + Math.random() * 135; ty = 84 + Math.random() * 145;
        } else if (mode === "right") {
          tx = 285 + Math.random() * 155; ty = 84 + Math.random() * 145;
        } else if (mode === "high") {
          tx = 95 + Math.random() * 320; ty = 52 + Math.random() * 70;
        } else if (mode === "low") {
          tx = 95 + Math.random() * 320; ty = 176 + Math.random() * 68;
        } else if (mode === "forward") {
          tx = 250 + Math.random() * 175; ty = 132 + Math.random() * 96;
        } else {
          const zones = [
            [70, 165, 62, 130],
            [185, 295, 56, 128],
            [325, 438, 66, 145],
            [110, 240, 148, 224],
            [270, 425, 146, 226],
          ];
          const z = zones[(sector + attempt) % zones.length];
          tx = z[0] + Math.random() * (z[1] - z[0]);
          ty = z[2] + Math.random() * (z[3] - z[2]);
        }
        const ok = this.bubbles.every((b) => Math.hypot((b.targetX || b.x) - tx, (b.targetY || b.y) - ty) >= 38);
        if (ok) break;
      }

      const roll = Math.random();
      const btype = roll < 0.25 ? "rainbow" : roll < 0.42 ? "golden" : roll < 0.60 ? "giant" : roll < 0.78 ? "fast" : "slow";
      const r = btype === "giant" ? 17 + Math.random() * 5 : btype === "golden" ? 12 + Math.random() * 3 : btype === "fast" ? 9 + Math.random() * 3 : 11 + Math.random() * 4;
      const launchFrames = btype === "fast" ? 18 : btype === "slow" ? 34 : 26;
      this.bubbles.push({
        x: ox + (Math.random() - 0.5) * 8,
        y: oy + (Math.random() - 0.5) * 8,
        targetX: tx,
        targetY: ty,
        vx: (tx - ox) / launchFrames,
        vy: (ty - oy) / launchFrames,
        launchTimer: launchFrames,
        btype,
        r,
        hue: btype === "golden" ? 45 : Math.floor(Math.random() * 360),
        wobble: Math.random() * Math.PI * 2,
      });
    }

    start() {
      if (this.rafId) return;
      const tick = () => { this.frame++; this.step(); this.render(); this.rafId = requestAnimationFrame(tick); };
      this.rafId = requestAnimationFrame(tick);
    }
    stop() { if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    step() {
      if (this.jumpOffset > 0 && !(this.anim && this.anim.mode === "trampoline" && this.anim.phase === "bounce")) {
        this.jumpOffset = Math.max(0, this.jumpOffset - 0.9);
      }
      if (this.trampolineSag > 0) this.trampolineSag = Math.max(0, this.trampolineSag - 0.8);
      this.particles = this.particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.life--; return p.life > 0; });

      const a = this.anim;
      if (!a) return;

      if (a.mode === "bubbles") {
        a.timer--;
        const pid = this.dino?.personality_id || "";
        if (a.timer > 72 && this.frame % 14 === 0 && this.bubbles.length < 11) {
          this.spawnPlayroomBubble(a.machineX + 16, a.machineY - 26, this.frame);
        }
        const windDrift = 0;
        this.bubbles.forEach((b) => {
          if (b.launchTimer > 0) {
            b.x += b.vx;
            b.y += b.vy;
            b.launchTimer--;
          } else {
            const amp = b.btype === "fast" ? 0.75 : b.btype === "slow" ? 0.25 : 0.42;
            b.x += windDrift + Math.sin(this.frame * 0.06 + b.wobble) * amp;
            b.y += -0.14 + Math.cos(this.frame * 0.05 + b.wobble) * (amp * 0.7);
          }
          b.x = Math.max(52, Math.min(448, b.x));
          b.y = Math.max(48, Math.min(248, b.y));
        });

        if (this.aiCooldown > 0) {
          this.aiCooldown--;
        } else if (this.bubbles.length > 0 && a.timer > 24) {
          let chosen = this.aiTargetBubble && this.bubbles.includes(this.aiTargetBubble) ? this.aiTargetBubble : null;
          if (!chosen) {
            let bestScore = Infinity;
            this.bubbles.forEach((b) => {
              let d = Math.hypot(b.x - this.dinoX, b.y - (this.dinoY - 34));
              if (b.btype === "golden" || b.btype === "giant") d *= 0.75;
              if (d < bestScore) { bestScore = d; chosen = b; }
            });
            this.aiTargetBubble = chosen;
            if (chosen && (pid === "curious" || pid === "airhead" || pid === "smart")) {
              this.aiCooldown = 12;
              this.spawnParticles(this.dinoX, this.dinoY - 78, "❓", 1);
            } else if (chosen && (pid === "shy" || pid === "shy_blush" || pid === "timid")) {
              this.aiCooldown = 8;
            }
          }
          if (chosen) {
            const dx = chosen.x - this.dinoX;
            const dy = Math.min(254, Math.max(182, chosen.y + 38)) - this.dinoY;
            const dist = Math.hypot(dx, dy);
            this.dinoFlip = dx >= 0;
            const chaseSpd = (pid === "lazy" || pid === "sleepyhead") ? 2.4 : (pid === "shy" || pid === "shy_blush" || pid === "timid") ? 3.2 : (pid === "grumpy" || pid === "playful" || pid === "optimist" || pid === "competitive") ? 5.1 : 4.2;
            if (dist > 6) {
              this.dinoX += (dx / dist) * chaseSpd;
              this.dinoY += (dy / dist) * chaseSpd;
            }
            if (Math.hypot(chosen.x - this.dinoX, chosen.y - (this.dinoY - 40)) < 40) {
              this.bubbles = this.bubbles.filter((b) => b !== chosen);
              this.aiTargetBubble = null;
              this.poppedTotal++;
              this.jumpOffset = chosen.y < 130 ? 28 : 20;
              if (chosen.btype === "golden") this.goldenPopCount++;
              const sym = chosen.btype === "golden" ? "🪙" : chosen.btype === "rainbow" ? "🌈" : "✨";
              this.spawnParticles(chosen.x, chosen.y, sym, chosen.btype === "giant" ? 8 : 5);
              if ((pid === "needy" || pid === "clingy") && this.poppedTotal % 3 === 0) {
                this.spawnParticles(this.dinoX, this.dinoY - 78, "💖", 2);
                this.aiCooldown = 10;
              }
            }
          }
        } else {
          const dx = this.homeX - this.dinoX, dy = this.homeY - this.dinoY, dist = Math.hypot(dx, dy);
          if (dist > 4) { this.dinoFlip = dx >= 0; this.dinoX += (dx / dist) * 3.8; this.dinoY += (dy / dist) * 3.8; }
        }
        const targetFactor = this.dinoFlip ? -1 : 1;
        this.dinoFlipFactor += (targetFactor - this.dinoFlipFactor) * 0.25;
        if (a.timer <= 0) {
          const gCount = this.goldenPopCount, totalCount = this.poppedTotal;
          this.anim = null; this.bubbles = []; this.aiTargetBubble = null;
          this.dinoX = this.homeX; this.dinoY = this.homeY; this.dinoFlip = true; this.dinoFlipFactor = -1;
          this.spawnParticles(this.dinoX, this.dinoY - 58, "💖", 6);
          if (this.onBubbleFinish) this.onBubbleFinish(gCount, totalCount);
        }
        return;
      }

      if (a.mode === "plush") {
        a.timer--;
        if (a.phase === "walk_to") {
          const dx = (a.plushX - 24) - this.dinoX, dy = a.plushY - this.dinoY, dist = Math.hypot(dx, dy);
          this.dinoFlip = dx >= 0;
          if (dist > 5) { this.dinoX += (dx / dist) * 3.6; this.dinoY += (dy / dist) * 3.6; }
          else { a.phase = "hug_sway"; this.spawnParticles(this.dinoX + 12, this.dinoY - 56, "💖", 5); }
        } else if (a.phase === "hug_sway") {
          if (a.timer % 26 === 0) this.spawnParticles(this.dinoX + 10, this.dinoY - 60, "💖", 3);
          if (a.timer <= 95) { a.phase = "sit_cuddle"; this.spawnParticles(this.dinoX + 10, this.dinoY - 48, "🥰", 4); }
        } else if (a.phase === "sit_cuddle") {
          if (a.timer <= 45) { a.phase = "put_down"; this.jumpOffset = 14; this.spawnParticles(this.dinoX, this.dinoY - 60, "✨", 6); }
        } else if (a.phase === "put_down" && a.timer <= 0) {
          this.anim = null; this.dinoX = this.homeX; this.dinoY = this.homeY; this.dinoFlip = true;
        }
        return;
      }

      if (a.mode === "trampoline") {
        a.timer--;
        if (a.phase === "approach") {
          const dx = a.trampX - this.dinoX, dy = (a.trampY - 8) - this.dinoY, dist = Math.hypot(dx, dy);
          this.dinoFlip = dx >= 0;
          if (dist > 5) { this.dinoX += (dx / dist) * 4.2; this.dinoY += (dy / dist) * 4.2; }
          else { a.phase = "bounce"; a.bounceProg = 0; }
        } else if (a.phase === "bounce") {
          a.bounceProg += 0.14;
          const s = Math.abs(Math.sin(a.bounceProg));
          this.jumpOffset = 12 + s * 64;
          if (s < 0.16) {
            this.trampolineSag = 7;
            if (Math.floor(a.bounceProg) !== a.lastSparkBounce) {
              a.lastSparkBounce = Math.floor(a.bounceProg);
              this.spawnParticles(a.trampX, a.trampY - 38, "⭐", 5);
            }
          }
          if (a.timer <= 34) { a.phase = "return"; this.jumpOffset = 14; }
        } else if (a.phase === "return") {
          const dx = this.homeX - this.dinoX, dy = this.homeY - this.dinoY, dist = Math.hypot(dx, dy);
          this.dinoFlip = dx >= 0;
          if (dist > 5) { this.dinoX += (dx / dist) * 4.2; this.dinoY += (dy / dist) * 4.2; }
          if (a.timer <= 0) { this.anim = null; this.dinoX = this.homeX; this.dinoY = this.homeY; this.dinoFlip = true; this.spawnParticles(this.dinoX, this.dinoY - 58, "💖", 6); }
        }
        return;
      }

      if (a.mode === "throw") {
        if (a.phase === "throw") {
          a.timer--; this.dinoFlip = a.landX >= this.dinoX;
          if (a.timer <= 0) { a.phase = "chase"; this.spawnParticles(a.landX, a.landY - 12, "💨", 3); }
        } else if (a.phase === "chase") {
          const tx = a.landX >= this.homeX ? a.landX - 24 : a.landX + 24, ty = a.landY;
          const dx = tx - this.dinoX, dy = ty - this.dinoY, dist = Math.hypot(dx, dy);
          this.dinoFlip = dx >= 0;
          if (dist > 6) { this.dinoX += (dx / dist) * 5.2; this.dinoY += (dy / dist) * 5.2; }
          else { a.phase = "catch"; a.timer = 16; this.jumpOffset = a.toyId === "toy_frisbee" ? 30 : 20; this.spawnParticles(a.landX, a.landY - 30, "⭐", 7); }
        } else if (a.phase === "catch") {
          a.timer--; if (a.timer <= 0) a.phase = "fetch";
        } else if (a.phase === "fetch") {
          const dx = this.homeX - this.dinoX, dy = this.homeY - this.dinoY, dist = Math.hypot(dx, dy);
          this.dinoFlip = dx >= 0;
          if (dist > 6) { this.dinoX += (dx / dist) * 4.5; this.dinoY += (dy / dist) * 4.5; }
          else { a.phase = "done"; a.timer = 76; this.dinoFlip = false; this.jumpOffset = 22; this.spawnParticles(this.dinoX - 10, this.dinoY - 62, "💖", 8); }
        } else if (a.phase === "done") {
          a.timer--; if (a.timer <= 0) { this.anim = null; this.dinoFlip = true; }
        }
      }
    }

    render() {
      const ctx = this.ctx, w = this.w, h = this.h;
      ctx.imageSmoothingEnabled = true;

      const wallG = ctx.createLinearGradient(0, 0, 0, 186);
      wallG.addColorStop(0, "#eff6ff"); wallG.addColorStop(1, "#dbeafe");
      ctx.fillStyle = wallG; ctx.fillRect(0, 0, w, 186);
      ctx.fillStyle = "#bae6fd"; ctx.fillRect(0, 152, w, 34);

      // Soft Pennants + Garden Window
      const flagColors = ["#fb7185", "#facc15", "#4ade80", "#38bdf8", "#a855f7"];
      for (let i = 0; i < 12; i++) {
        const fx = 22 + i * 40, fy = 14 + Math.sin((i / 11) * Math.PI) * 14;
        ctx.fillStyle = flagColors[i % flagColors.length];
        ctx.beginPath(); ctx.moveTo(fx - 12, fy); ctx.lineTo(fx + 12, fy); ctx.lineTo(fx, fy + 22); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#7dd3fc"; ctx.beginPath(); ctx.roundRect(178, 42, 134, 86, 10); ctx.fill();
      ctx.fillStyle = "#4ade80"; ctx.beginPath(); ctx.arc(215, 118, 24, Math.PI, 0); ctx.arc(272, 116, 28, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#b45309"; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(178, 42, 134, 86, 10); ctx.stroke();

      // Toy Display Showcase on Left (Only the 5 Official Toys!)
      ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.roundRect(22, 66, 112, 118, 8); ctx.fill();
      ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.roundRect(30, 74, 96, 44, 4); ctx.roundRect(30, 126, 96, 48, 4); ctx.fill();
      drawSolidToy(ctx, "toy_frisbee", 54, 98, 0, 0.7);
      drawSolidToy(ctx, "toy_ball", 102, 98, 0, 0.66);
      drawSolidToy(ctx, "toy_plush", 50, 152, 0, 0.72);
      drawSolidToy(ctx, "toy_bubbles", 82, 154, 0, 0.68);
      drawSolidToy(ctx, "toy_trampoline", 110, 154, 0, 0.62);

      // Warm Oak Floor + Soft Cushioned Playmat Rug
      ctx.fillStyle = "#fde68a"; ctx.fillRect(0, 186, w, h - 186);
      ctx.fillStyle = "#fed7aa"; ctx.beginPath(); ctx.ellipse(264, 232, 178, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.ellipse(264, 232, 134, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#bfdbfe"; ctx.beginPath(); ctx.ellipse(264, 232, 86, 15, 0, 0, Math.PI * 2); ctx.fill();

      const isThrowable = this.equippedToyId === "toy_ball" || this.equippedToyId === "toy_frisbee";
      if (this.hoverSpot && !this.anim && isThrowable) {
        ctx.fillStyle = "rgba(254, 240, 138, 0.7)";
        ctx.beginPath(); ctx.ellipse(this.hoverSpot.x, this.hoverSpot.y, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
        drawSolidToy(ctx, this.equippedToyId, this.hoverSpot.x, this.hoverSpot.y - 12, 0, 0.92);
      } else if (!this.anim) {
        const restX = this.equippedToyId === "toy_trampoline" || this.equippedToyId === "toy_plush" ? 286 : this.homeX - 52;
        const restY = this.equippedToyId === "toy_trampoline" || this.equippedToyId === "toy_plush" ? 228 : this.homeY - 4;
        drawSolidToy(ctx, this.equippedToyId, restX, restY, 0, this.equippedToyId === "toy_trampoline" ? 1.8 : 1.0);
      }

      if (this.anim && this.anim.mode === "trampoline") this.drawPlayroomTrampoline(ctx, this.anim.trampX, this.anim.trampY, this.trampolineSag);
      if (this.anim && this.anim.mode === "bubbles") this.drawBubbleMachine(ctx, this.anim.machineX, this.anim.machineY);
      if (this.anim && this.anim.mode === "plush" && (this.anim.phase === "walk_to" || this.anim.phase === "put_down")) {
        drawSolidToy(ctx, "toy_plush", this.anim.plushX, this.anim.plushY, 0, 1.2);
      }

      const isRun = this.anim && (this.anim.phase === "chase" || this.anim.phase === "fetch" || this.anim.mode === "bubbles" || this.anim.phase === "approach" || this.anim.phase === "walk_to");
      const isHappy = this.anim && (this.anim.phase === "catch" || this.anim.phase === "done" || this.anim.mode === "plush" || this.anim.mode === "trampoline");
      const mood = isHappy ? "cheering" : "idle";
      const runBob = isRun ? Math.abs(Math.sin(this.frame * 0.45)) * 7 : Math.sin(this.frame * 0.09) * 2.5;
      const sitDrop = this.anim && this.anim.phase === "sit_cuddle" ? 10 : 0;
      const hugTilt = this.anim && (this.anim.phase === "hug_sway" || this.anim.phase === "sit_cuddle") ? Math.sin(this.frame * 0.22) * 0.09 : 0;

      ctx.fillStyle = "rgba(15,23,42,0.16)"; ctx.beginPath(); ctx.ellipse(this.dinoX, this.dinoY + 6, 40, 10, 0, 0, Math.PI * 2); ctx.fill();

      if (this.dino) {
        const img = getDinoSpriteImg(this.dino, mood, this.dino?.dino_level || 1);
        const turnFactor = this.anim?.mode === "bubbles" ? this.dinoFlipFactor : (this.dinoFlip ? -1 : 1);
        ctx.save();
        ctx.translate(this.dinoX, this.dinoY - this.jumpOffset - runBob + sitDrop);
        ctx.rotate(hugTilt);
        ctx.scale(turnFactor, this.anim?.phase === "sit_cuddle" ? 0.9 : 1);
        drawSpriteContain(ctx, img, 0, 10, 114, 96);
        ctx.restore();
      }

      if (this.anim) {
        const a = this.anim;
        if (a.mode === "plush" && (a.phase === "hug_sway" || a.phase === "sit_cuddle")) {
          drawSolidToy(ctx, "toy_plush", this.dinoX + 20, this.dinoY - 32 - this.jumpOffset + sitDrop, Math.sin(this.frame * 0.22) * 0.16, 1.15);
        } else if (a.mode === "bubbles") {
          this.bubbles.forEach((b) => {
            ctx.save();
            const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, 1, b.x, b.y, b.r);
            if (b.btype === "golden") {
              g.addColorStop(0, "rgba(255, 255, 255, 0.98)"); g.addColorStop(0.55, "rgba(253, 224, 71, 0.85)"); g.addColorStop(1, "rgba(245, 158, 11, 0.95)");
            } else if (b.btype === "rainbow") {
              g.addColorStop(0, "rgba(255, 255, 255, 0.98)"); g.addColorStop(0.5, `hsla(${(b.hue + this.frame * 2) % 360}, 92%, 74%, 0.82)`); g.addColorStop(1, `hsla(${(b.hue + 140 + this.frame * 2) % 360}, 95%, 64%, 0.92)`);
            } else {
              g.addColorStop(0, "rgba(255, 255, 255, 0.96)"); g.addColorStop(0.55, `hsla(${b.hue}, 88%, 74%, 0.72)`); g.addColorStop(1, `hsla(${(b.hue + 55) % 360}, 92%, 64%, 0.88)`);
            }
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
            if (b.btype === "golden") {
              ctx.strokeStyle = "rgba(254, 240, 138, 0.9)";
              ctx.lineWidth = 1.4; ctx.stroke();
            }
            ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(b.x - b.r * 0.34, b.y - b.r * 0.34, Math.max(1.8, b.r * 0.24), 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          });
        } else if (a.mode === "throw") {
          let tx = a.landX, ty = a.landY, rot = 0;
          const isBall = (a.toyId || "toy_ball") === "toy_ball";
          if (a.phase === "throw") {
            const p = 1 - a.timer / a.maxThrow;
            tx = a.originX + (a.landX - a.originX) * p;
            ty = a.originY + (a.landY - a.originY) * p - Math.sin(p * Math.PI) * (isBall ? 76 : 58);
            rot = isBall ? p * Math.PI * 3 : p * Math.PI * 8;
          } else if (a.phase === "chase") {
            ty = a.landY - (isBall ? Math.abs(Math.sin(this.frame * 0.28)) * 14 : 4);
            if (!isBall) rot = Math.sin(this.frame * 0.2) * 0.15;
          } else if (a.phase === "catch") {
            tx = this.dinoX + (this.dinoFlip ? 28 : -28); ty = this.dinoY - 34 - this.jumpOffset;
          } else if (a.phase === "fetch") {
            tx = this.dinoX + (this.dinoFlip ? 38 : -38); ty = this.dinoY - 34 - runBob;
          } else if (a.phase === "done") {
            tx = this.dinoX - 48; ty = this.dinoY - 6;
          }
          drawSolidToy(ctx, a.toyId || "toy_ball", tx, ty, rot, 1.05);
        }
      }

      this.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.font = "17px sans-serif"; ctx.fillText(p.symbol, p.x, p.y);
      });
      ctx.globalAlpha = 1;
    }

    drawPlayroomTrampoline(ctx, x, y, sag = 0) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.20)"; ctx.beginPath(); ctx.ellipse(x, y + 18, 58, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#facc15";
      [[-42, 2], [-18, 11], [18, 11], [42, 2]].forEach(([lx, ly]) => { ctx.beginPath(); ctx.roundRect(x + lx - 3, y + ly, 6, 14, 2); ctx.fill(); });
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.ellipse(x, y + sag * 0.35, 56, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3b82f6"; ctx.beginPath(); ctx.ellipse(x, y + sag * 0.7, 42, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawBubbleMachine(ctx, x, y) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)"; ctx.beginPath(); ctx.ellipse(x, y + 14, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ec4899"; ctx.beginPath(); ctx.roundRect(x - 18, y - 28, 36, 40, 10); ctx.fill();
      ctx.fillStyle = "#2dd4bf"; ctx.beginPath(); ctx.roundRect(x + 12, y - 22, 14, 14, 5); ctx.fill();
      ctx.fillStyle = "#fef08a"; ctx.beginPath(); ctx.arc(x - 2, y - 8, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // 7. Customizable 3D Bedroom Scene (Time Light + Sleep/Roll/Yawn/Stretch/Cuddle + Decor!)
  // ---------------------------------------------------------------------------
  class BedroomSceneRenderer {
    constructor(canvas, onBedClick = null) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 480;
      this.h = 276;
      canvas.width = this.w;
      canvas.height = this.h;
      this.sleepingDinos = [];
      this.activeLayout = {
        bed_id: "bed_classic", rug_id: "rug_pastel", wall_id: "wall_warm", curtain_id: "curtain_cream", decor_id: "decor_lamp", placed_toys: ["toy_ball"],
      };
      this.furnitureMap = {};
      this.bedAction = null; // { action, timer }
      this.timeMode = "day";
      this.frame = 0;
      this.rafId = null;
      this.particles = [];
      this.onBedClick = onBedClick;

      canvas.addEventListener("click", (e) => {
        if (!this.onBedClick || this.sleepingDinos.length === 0) return;
        const rect = canvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / rect.width) * this.w;
        const cy = ((e.clientY - rect.top) / rect.height) * this.h;
        const slots = this.getBedSlots(this.sleepingDinos.length);
        for (let i = 0; i < Math.min(slots.length, this.sleepingDinos.length); i++) {
          const s = slots[i];
          if (Math.hypot(cx - s.x, cy - (s.y - 12)) <= 64) {
            this.spawnParticles(s.x, s.y - 44, "⏰", 4);
            this.spawnParticles(s.x, s.y - 54, "💖", 4);
            this.onBedClick(this.sleepingDinos[i]);
            return;
          }
        }
      });
    }

    getBedSlots(count) {
      if (count <= 1) return [{ x: 240, y: 214 }];
      if (count === 2) return [{ x: 155, y: 214 }, { x: 325, y: 214 }];
      if (count === 3) return [{ x: 112, y: 218 }, { x: 240, y: 204 }, { x: 368, y: 218 }];
      return [{ x: 90, y: 218 }, { x: 190, y: 204 }, { x: 292, y: 204 }, { x: 392, y: 218 }];
    }

    setState(sleepingDinos = [], timeMode = "day", roomLayout = null, furnitureList = []) {
      this.sleepingDinos = (sleepingDinos || []).slice(0, 4);
      this.timeMode = timeMode || "day";
      if (roomLayout) this.activeLayout = roomLayout;
      if (furnitureList?.length) {
        this.furnitureMap = {};
        furnitureList.forEach((f) => { this.furnitureMap[f.id] = f; });
      }
      this.sleepingDinos.forEach((d) => getDinoSpriteImg(d, "sleeping"));
    }

    triggerBedAction(action = "roll") {
      this.bedAction = { action, timer: 110 };
      const sym = action === "yawn" ? "💤" : action === "stretch" ? "✨" : action === "cuddle" ? "🧸" : "💖";
      this.spawnParticles(240, 175, sym, 6);
    }

    spawnParticles(x, y, symbol, count = 5) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 34, y: y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 0.9, vy: -1.1 - Math.random() * 0.8,
          life: 45 + Math.random() * 20, maxLife: 65, symbol,
        });
      }
    }

    start() {
      if (this.rafId) return;
      const tick = () => {
        this.frame++;
        if (this.bedAction) { this.bedAction.timer--; if (this.bedAction.timer <= 0) this.bedAction = null; }
        this.particles = this.particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.life--; return p.life > 0; });
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    stop() { if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    render() {
      const ctx = this.ctx, w = this.w, h = this.h;
      ctx.imageSmoothingEnabled = true;

      const lay = this.activeLayout || {};
      const wallF = this.furnitureMap[lay.wall_id] || { theme_color: "#fef3c7", accent_color: "#f59e0b" };
      const curtainF = this.furnitureMap[lay.curtain_id] || { theme_color: "#fffbeb" };
      const rugF = this.furnitureMap[lay.rug_id] || { theme_color: "#fed7aa", accent_color: "#fb7185" };
      const decorF = this.furnitureMap[lay.decor_id] || { theme_color: "#fde68a", accent_color: "#f97316" };

      // 1. Custom Wall + Time-of-Day Lighting Wash
      ctx.fillStyle = this.timeMode === "night" ? "#312e81" : wallF.theme_color;
      ctx.fillRect(0, 0, w, 178);
      ctx.fillStyle = this.timeMode === "night" ? "#3730a3" : wallF.accent_color;
      ctx.globalAlpha = 0.28; ctx.fillRect(0, 144, w, 34); ctx.globalAlpha = 1;

      // 2. Bedroom Window + Customizable Curtains
      ctx.fillStyle = this.timeMode === "night" ? "#0f172a" : this.timeMode === "sunset" ? "#fb923c" : "#7dd3fc";
      ctx.beginPath(); ctx.roundRect(178, 28, 124, 86, 12); ctx.fill();
      ctx.fillStyle = this.timeMode === "night" ? "#fef08a" : "#fef9c3";
      ctx.beginPath(); ctx.arc(this.timeMode === "night" ? 224 : 260, 58, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = curtainF.theme_color;
      ctx.beginPath(); ctx.roundRect(164, 22, 26, 98, 8); ctx.roundRect(290, 22, 26, 98, 8); ctx.fill();

      // Nightstand + Lamp + Customizable Wall Decor
      ctx.fillStyle = "#92400e"; ctx.beginPath(); ctx.roundRect(32, 126, 52, 52, 6); ctx.fill();
      ctx.fillStyle = decorF.theme_color;
      ctx.beginPath(); ctx.moveTo(46, 126); ctx.lineTo(70, 126); ctx.lineTo(64, 102); ctx.lineTo(52, 102); ctx.closePath(); ctx.fill();
      if (this.timeMode !== "day") {
        const lg = ctx.createRadialGradient(58, 114, 2, 58, 114, 48);
        lg.addColorStop(0, "rgba(254, 240, 138, 0.45)"); lg.addColorStop(1, "rgba(254, 240, 138, 0)");
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(58, 114, 48, 0, Math.PI * 2); ctx.fill();
      }
      // Wall Art / Shelf on Right
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.roundRect(392, 92, 64, 86, 6); ctx.fill();
      ctx.fillStyle = "#fef3c7"; ctx.fillRect(398, 100, 52, 32); ctx.fillRect(398, 138, 52, 34);
      drawSolidToy(ctx, (lay.placed_toys && lay.placed_toys[0]) || "toy_plush", 424, 118, 0, 0.72);
      ctx.fillStyle = decorF.accent_color; ctx.beginPath(); ctx.roundRect(334, 44, 46, 34, 5); ctx.fill();
      ctx.fillStyle = decorF.theme_color; ctx.beginPath(); ctx.arc(357, 61, 10, 0, Math.PI * 2); ctx.fill();

      // 3. Soft Floor & Custom Rug
      ctx.fillStyle = "#fde68a"; ctx.fillRect(0, 178, w, h - 178);
      ctx.fillStyle = rugF.theme_color; ctx.beginPath(); ctx.ellipse(240, 226, 200, 40, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rugF.accent_color; ctx.lineWidth = 3; ctx.stroke();

      // Placed Toys around Floor Rug!
      (lay.placed_toys || []).slice(0, 3).forEach((tid, idx) => {
        drawSolidToy(ctx, tid, 76 + idx * 36, 250, 0, 0.78);
      });

      // 4. Beds & Dinosaurs
      if (this.sleepingDinos.length === 0) {
        this.drawBed(ctx, 240, 214, null, 0);
        ctx.fillStyle = "#4c1d95"; ctx.font = "bold 12px 'Noto Sans TC', sans-serif"; ctx.textAlign = "center";
        ctx.fillText("☀️ 恐龍們正在恐龍島玩耍！使用下方「哄睡 / 翻身 / 抱偶」互動！", 240, 260);
        ctx.textAlign = "left";
      } else {
        const slots = this.getBedSlots(this.sleepingDinos.length);
        this.sleepingDinos.forEach((d, idx) => this.drawBed(ctx, slots[idx].x, slots[idx].y, d, idx));
      }

      if (this.timeMode === "sunset") { ctx.fillStyle = "rgba(251, 146, 60, 0.14)"; ctx.fillRect(0, 0, w, h); }
      else if (this.timeMode === "night") { ctx.fillStyle = "rgba(15, 23, 42, 0.22)"; ctx.fillRect(0, 0, w, h); }

      this.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.font = "17px sans-serif"; ctx.fillText(p.symbol, p.x, p.y);
      });
      ctx.globalAlpha = 1;
    }

    drawBed(ctx, x, y, dino, idx) {
      const bedF = this.furnitureMap[this.activeLayout?.bed_id] || { theme_color: "#ffffff", accent_color: "#a855f7" };
      ctx.save();
      ctx.fillStyle = "rgba(15,23,42,0.16)"; ctx.beginPath(); ctx.ellipse(x, y + 12, 58, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = bedF.accent_color; ctx.beginPath(); ctx.ellipse(x, y + 6, 56, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = bedF.theme_color; ctx.beginPath(); ctx.ellipse(x, y + 4, 48, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fffbeb"; ctx.beginPath(); ctx.ellipse(x - 24, y - 4, 16, 10, -0.2, 0, Math.PI * 2); ctx.fill();

      if (dino) {
        const act = this.bedAction?.action;
        const mood = act === "stretch" ? "cheering" : "sleeping";
        const rollAngle = act === "roll" ? Math.sin(this.frame * 0.25) * 0.18 : 0;
        const stretchScale = act === "stretch" ? 1.12 : 1.0;
        const breathe = Math.sin(this.frame * 0.06 + idx * 1.4) * 0.04;
        const img = getDinoSpriteImg(dino, mood, dino?.dino_level || 1, act === "stretch" ? "standing" : "sleeping");
        ctx.save();
        ctx.translate(x + 2, y + 6);
        ctx.rotate(rollAngle);
        ctx.scale((1 + breathe) * stretchScale, (1 - breathe) * stretchScale);
        drawSpriteContain(ctx, img, 0, 8, 96, 68);
        ctx.restore();

        if (act === "cuddle") {
          drawSolidToy(ctx, "toy_plush", x + 16, y - 6, Math.sin(this.frame * 0.2) * 0.15, 0.85);
        }
        ctx.fillStyle = bedF.accent_color; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.ellipse(x + 10, y + 10, 34, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;

        const floatY = ((this.frame + idx * 25) % 50) * 0.45;
        ctx.fillStyle = "#4c1d95"; ctx.font = "bold 13px sans-serif";
        ctx.fillText(act === "stretch" ? "伸懶腰～" : "Zzz", x + 22, y - 34 - floatY);

        const shortName = dino.name.includes("・") ? dino.name.split("・")[1] : dino.name;
        ctx.font = "bold 10px 'Noto Sans TC', sans-serif";
        const lbl = `💤 ${shortName} (點我起床)`;
        const lw = ctx.measureText(lbl).width + 14;
        ctx.fillStyle = "rgba(254, 243, 199, 0.94)"; ctx.beginPath(); ctx.roundRect(x - lw / 2, y + 22, lw, 18, 9); ctx.fill();
        ctx.fillStyle = "#1e293b"; ctx.textAlign = "center"; ctx.fillText(lbl, x, y + 34);
      }
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // 8. Enterable 3D Dino Boutique Shop Scene (Shopkeeper + Glowing Shelves)
  // ---------------------------------------------------------------------------
  class ShopSceneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 480;
      this.h = 240;
      canvas.width = this.w;
      canvas.height = this.h;
      this.dept = "food";
      this.shopkeeper = null;
      this.frame = 0;
      this.rafId = null;
    }

    setState(dept = "food", shopkeeper = null) {
      this.dept = dept;
      if (shopkeeper) {
        this.shopkeeper = shopkeeper;
        getDinoSpriteImg(shopkeeper, "idle");
      }
    }

    start() {
      if (this.rafId) return;
      const tick = () => { this.frame++; this.render(); this.rafId = requestAnimationFrame(tick); };
      this.rafId = requestAnimationFrame(tick);
    }
    stop() { if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    render() {
      const ctx = this.ctx, w = this.w, h = this.h;
      ctx.imageSmoothingEnabled = true;

      const bg = ctx.createLinearGradient(0, 0, 0, 174);
      bg.addColorStop(0, "#fdf2f8"); bg.addColorStop(1, "#fce7f3");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, 174);

      // Pendant Lights & Shop Banner Sign
      [110, 240, 370].forEach((lx) => {
        ctx.fillStyle = "rgba(254, 240, 138, 0.25)";
        ctx.beginPath(); ctx.moveTo(lx - 14, 28); ctx.lineTo(lx + 14, 28); ctx.lineTo(lx + 42, 165); ctx.lineTo(lx - 42, 165); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#f472b6"; ctx.beginPath(); ctx.arc(lx, 24, 14, Math.PI, 0); ctx.closePath(); ctx.fill();
      });

      ctx.fillStyle = "#db2777"; ctx.beginPath(); ctx.roundRect(140, 16, 200, 30, 12); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 13px 'Noto Sans TC', sans-serif"; ctx.textAlign = "center";
      const signText = this.dept === "food" ? "🍎 恐龍元氣美食櫃" : this.dept === "toy" ? "🎮 奇幻玩具遊樂架" : "🛋️ 溫馨家具裝潢館";
      ctx.fillText(signText, 240, 36);
      ctx.textAlign = "left";

      // Display Racks Left & Right
      ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.roundRect(24, 58, 130, 114, 8); ctx.beginPath(); ctx.roundRect(24, 58, 130, 114, 8); ctx.fill();
      ctx.fillStyle = "#fef3c7"; ctx.fillRect(32, 66, 114, 44); ctx.fillRect(32, 118, 114, 46);
      if (this.dept === "food") {
        drawFoodCanvas(ctx, "food_apple", 58, 88, 0.8);
        drawFoodCanvas(ctx, "food_strawberry", 90, 88, 0.8);
        drawFoodCanvas(ctx, "food_fruitcake", 122, 88, 0.8);
        drawFoodCanvas(ctx, "food_smoothie", 62, 140, 0.8);
        drawFoodCanvas(ctx, "food_pumpkinpie", 112, 140, 0.8);
      } else {
        drawSolidToy(ctx, "toy_ball", 56, 88, 0, 0.72);
        drawSolidToy(ctx, "toy_bubbles", 90, 92, 0, 0.72);
        drawSolidToy(ctx, "toy_plush", 124, 88, 0, 0.72);
        drawSolidToy(ctx, "toy_trampoline", 62, 140, 0, 0.76);
        drawSolidToy(ctx, "toy_frisbee", 116, 142, 0, 0.76);
      }

      // Checkered Warm Boutique Floor
      ctx.fillStyle = "#fde68a"; ctx.fillRect(0, 174, w, h - 174);

      // Dinosaur Shopkeeper behind Checkout Counter!
      const bob = Math.sin(this.frame * 0.08) * 3;
      if (this.shopkeeper) {
        const img = getDinoSpriteImg(this.shopkeeper, "cheering");
        ctx.save(); ctx.translate(310, 178 + bob);
        drawSpriteContain(ctx, img, 0, 4, 96, 86);
        ctx.restore();
      }
      ctx.fillStyle = "#d97706"; ctx.beginPath(); ctx.roundRect(216, 152, 198, 60, 10); ctx.fill();
      ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.roundRect(208, 144, 214, 14, 5); ctx.fill();
      ctx.fillStyle = "#92400e"; ctx.font = "bold 12px 'Noto Sans TC', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🛍️ 歡迎光臨！點下方商品預覽並購買 ✨", 315, 186);
      ctx.textAlign = "left";
    }
  }

  // ---------------------------------------------------------------------------
  // 9. Enterable 3D Dino Health Center Scene (Clinic + Rest Ward + Care Props)
  // ---------------------------------------------------------------------------
  class HealthCenterSceneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 480;
      this.h = 240;
      canvas.width = this.w;
      canvas.height = this.h;
      this.dino = null;
      this.frame = 0;
      this.rafId = null;
      this.particles = [];
    }

    setDino(dino) {
      this.dino = dino;
      if (dino) getDinoSpriteImg(dino, "idle");
    }

    triggerHeal(symbol = "💚") {
      for (let i = 0; i < 8; i++) {
        this.particles.push({
          x: 240 + (Math.random() - 0.5) * 60, y: 165,
          vx: (Math.random() - 0.5) * 1.1, vy: -1.1 - Math.random() * 0.9,
          life: 52, maxLife: 52, symbol,
        });
      }
    }

    start() {
      if (this.rafId) return;
      const tick = () => {
        this.frame++;
        this.particles = this.particles.filter((p) => { p.x += p.vx; p.y += p.vy; p.life--; return p.life > 0; });
        this.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    stop() { if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    render() {
      const ctx = this.ctx, w = this.w, h = this.h;
      ctx.imageSmoothingEnabled = true;

      const bg = ctx.createLinearGradient(0, 0, 0, 174);
      bg.addColorStop(0, "#ecfdf5"); bg.addColorStop(1, "#d1fae5");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, 174);

      // Clinic Emblem + Live Animated ECG Heartbeat Monitor + Rehab Exercise Mat
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.roundRect(172, 20, 146, 56, 12); ctx.fill();
      ctx.fillStyle = "#ef4444"; ctx.fillRect(190, 42, 18, 6); ctx.fillRect(196, 36, 6, 18);
      ctx.fillStyle = "#065f46"; ctx.font = "bold 13px 'Noto Sans TC', sans-serif"; ctx.fillText("活力照護監測", 216, 48);
      ctx.strokeStyle = "#10b981"; ctx.lineWidth = 1.8;
      const ecgX = 216 + (this.frame % 80);
      ctx.beginPath(); ctx.moveTo(216, 64); ctx.lineTo(246, 64); ctx.lineTo(252, 54); ctx.lineTo(258, 70); ctx.lineTo(264, 60); ctx.lineTo(304, 64); ctx.stroke();
      ctx.fillStyle = "#34d399"; ctx.beginPath(); ctx.arc(Math.min(304, ecgX), 64, 2.5, 0, Math.PI * 2); ctx.fill();

      // Rehab Balance Yoga Mat on Right Side
      ctx.fillStyle = "#14b8a6"; ctx.beginPath(); ctx.roundRect(356, 198, 96, 26, 8); ctx.fill();
      ctx.fillStyle = "#99f6e4"; ctx.beginPath(); ctx.roundRect(362, 202, 84, 18, 5); ctx.fill();

      // Care Potion Cabinet on Left + Soft Rest Bed on Right
      ctx.fillStyle = "#e0f2fe"; ctx.beginPath(); ctx.roundRect(26, 68, 108, 104, 8); ctx.fill();
      ctx.fillStyle = "#fb923c"; ctx.beginPath(); ctx.roundRect(42, 90, 16, 24, 4); ctx.fill();
      ctx.fillStyle = "#a855f7"; ctx.beginPath(); ctx.arc(82, 102, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.roundRect(102, 92, 20, 20, 4); ctx.fill();

      ctx.fillStyle = "#f0fdf4"; ctx.fillRect(0, 174, w, h - 174);

      // Rest Bed Cushion in Center
      ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.ellipse(250, 206, 86, 24, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(250, 202, 74, 18, 0, 0, Math.PI * 2); ctx.fill();

      if (this.dino) {
        const mood = this.dino.care_status === "deep_sleep" ? "sleeping" : "idle";
        const img = getDinoSpriteImg(this.dino, mood, this.dino?.dino_level || 1, mood === "sleeping" ? "sleeping" : "standing");
        const bob = Math.sin(this.frame * 0.08) * 3;
        ctx.save(); ctx.translate(250, 198 + bob);
        drawSpriteContain(ctx, img, 0, 4, 108, 90);
        ctx.restore();
      }

      this.particles.forEach((p) => {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.font = "17px sans-serif"; ctx.fillText(p.symbol, p.x, p.y);
      });
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------------------
  // 10. Enterable 3D Dino Egg Hatchery Scene (Incubator Domes + Temp Gauge + Nests)
  // ---------------------------------------------------------------------------
  class EggHatcherySceneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = 480;
      this.h = 216;
      canvas.width = this.w;
      canvas.height = this.h;
      this.eggs = [];
      this.frame = 0;
      this.rafId = null;
    }

    setEggs(eggs = []) { this.eggs = (eggs || []).slice(0, 3); }

    start() {
      if (this.rafId) return;
      const tick = () => { this.frame++; this.render(); this.rafId = requestAnimationFrame(tick); };
      this.rafId = requestAnimationFrame(tick);
    }
    stop() { if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    render() {
      const ctx = this.ctx, w = this.w, h = this.h;
      ctx.imageSmoothingEnabled = true;

      const bg = ctx.createLinearGradient(0, 0, 0, 152);
      bg.addColorStop(0, "#f5f3ff"); bg.addColorStop(1, "#ede9fe");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, 152);

      // Temperature Control Board
      ctx.fillStyle = "#1e1b4b"; ctx.beginPath(); ctx.roundRect(166, 16, 148, 40, 10); ctx.fill();
      ctx.fillStyle = "#34d399"; ctx.font = "bold 12px 'Noto Sans TC', sans-serif"; ctx.textAlign = "center";
      ctx.fillText("🌡️ 孵化恆溫 37.5°C ✨", 240, 41);
      ctx.textAlign = "left";

      // Floor Platform
      ctx.fillStyle = "#ddd6fe"; ctx.fillRect(0, 152, w, h - 152);

      const podXs = this.eggs.length === 1 ? [240] : this.eggs.length === 2 ? [168, 312] : [116, 240, 364];
      const themes = {
        common: ["#6ee7b7", "#15803d"], rare: ["#7dd3fc", "#0284c7"],
        epic: ["#d8b4fe", "#7e22ce"], legendary: ["#fcd34d", "#ea580c"], mythic: ["#f0abfc", "#0d9488"],
      };
      podXs.forEach((px, idx) => {
        const egg = this.eggs[idx];
        // Pedestal + Warm Cushion Nest
        ctx.fillStyle = "rgba(15,23,42,0.14)"; ctx.beginPath(); ctx.ellipse(px, 182, 46, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#94a3b8"; ctx.beginPath(); ctx.roundRect(px - 36, 152, 72, 26, 8); ctx.fill();
        ctx.fillStyle = "#fde68a"; ctx.beginPath(); ctx.ellipse(px, 152, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
        // Warm Heat Beam
        const hg = ctx.createLinearGradient(px, 56, px, 152);
        hg.addColorStop(0, "rgba(253, 224, 71, 0.25)"); hg.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(px - 18, 56); ctx.lineTo(px + 18, 56); ctx.lineTo(px + 42, 152); ctx.lineTo(px - 42, 152); ctx.closePath(); ctx.fill();

        if (egg) {
          const [c1, c2] = themes[egg.egg_type] || themes.common;
          const wob = Math.sin(this.frame * 0.12 + idx * 1.7) * 0.08;
          ctx.save();
          ctx.translate(px, 132);
          ctx.rotate(wob);
          const eg = ctx.createRadialGradient(-6, -12, 3, 0, 0, 26);
          eg.addColorStop(0, "#ffffff"); eg.addColorStop(0.5, c1); eg.addColorStop(1, c2);
          ctx.fillStyle = eg;
          ctx.beginPath(); ctx.ellipse(0, 0, 19, 25, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        // Translucent Glass Incubator Dome
        ctx.strokeStyle = "rgba(125, 211, 252, 0.9)"; ctx.lineWidth = 2.4;
        ctx.fillStyle = "rgba(224, 242, 254, 0.22)";
        ctx.beginPath(); ctx.ellipse(px, 128, 38, 46, 0, Math.PI, 0); ctx.lineTo(px + 38, 152); ctx.lineTo(px - 38, 152); ctx.closePath(); ctx.fill(); ctx.stroke();
      });
    }
  }

  window.PokemonDinoArt = {
    renderDinoSVG,
    renderEggSVG,
    renderMysterySceneSVG,
    renderFoodSVG,
    renderToySVG,
    renderCareSVG,
    renderFurnitureSVG,
    PokemonIslandRenderer,
    RestaurantSceneRenderer,
    PlayroomSceneRenderer,
    BedroomSceneRenderer,
    ShopSceneRenderer,
    HealthCenterSceneRenderer,
    EggHatcherySceneRenderer,
  };
})();
