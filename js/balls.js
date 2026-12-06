/* ============================================================================
   NolBowling 2.0 — Rendu des 20 boules (16 originales + 4 légendaires v2.0)
   ============================================================================ */
window.NB_BALLS = (() => {
  'use strict';

  const spriteCache = new Map();
  const SPECIAL_IDS = [
    'oathnet', 'coralens', 'nebula', 'lava', 'ice',
    'france', 'mexique', 'pologne', 'bretagne', 'rennes', 'nc',
    'skull', 'blackhole', 'crown'
  ];

  function drawStandardBallHoles(ctx, r, locked = false) {
    const holes = [
      { x: -r * 0.22, y: -r * 0.38, hr: r * 0.12 },
      { x: r * 0.20, y: -r * 0.38, hr: r * 0.12 },
      { x: -r * 0.02, y: r * 0.36, hr: r * 0.145 }
    ];
    for (let i = 0; i < holes.length; i++) {
      const h = holes[i];
      ctx.fillStyle = locked ? 'rgba(220, 220, 220, 0.35)' : 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.hr * 1.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090212';
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.hr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBretonErmine(ctx, hx, hy, size, col) {
    ctx.fillStyle = col;
    const dotR = size * 0.21;
    ctx.beginPath();
    ctx.moveTo(hx, hy - size * 0.68);
    ctx.lineTo(hx + dotR, hy - size * 0.44);
    ctx.lineTo(hx, hy - size * 0.20);
    ctx.lineTo(hx - dotR, hy - size * 0.44);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(hx - size * 0.46, hy - size * 0.24);
    ctx.lineTo(hx - size * 0.22, hy - size * 0.36);
    ctx.lineTo(hx - size * 0.14, hy - size * 0.12);
    ctx.lineTo(hx - size * 0.38, hy - size * 0.04);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(hx + size * 0.46, hy - size * 0.24);
    ctx.lineTo(hx + size * 0.22, hy - size * 0.36);
    ctx.lineTo(hx + size * 0.14, hy - size * 0.12);
    ctx.lineTo(hx + size * 0.38, hy - size * 0.04);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(hx, hy - size * 0.08);
    ctx.lineTo(hx + size * 0.38, hy + size * 0.78);
    ctx.lineTo(hx + size * 0.13, hy + size * 0.62);
    ctx.lineTo(hx, hy + size * 0.88);
    ctx.lineTo(hx - size * 0.13, hy + size * 0.62);
    ctx.lineTo(hx - size * 0.38, hy + size * 0.78);
    ctx.closePath();
    ctx.fill();
  }

  function drawYlaziaSurface(g, cx, cy, r, rotAngle, locked = false) {
    g.save();
    g.translate(cx, cy);

    const baseGr = g.createRadialGradient(-r * 0.32, -r * 0.38, r * 0.08, 0, 0, r);
    if (locked) {
      baseGr.addColorStop(0, '#555555');
      baseGr.addColorStop(0.55, '#2b2b2b');
      baseGr.addColorStop(1, '#111111');
    } else {
      baseGr.addColorStop(0, '#4f0c82');
      baseGr.addColorStop(0.45, '#1d0338');
      baseGr.addColorStop(0.85, '#090114');
      baseGr.addColorStop(1, '#19032e');
    }
    g.fillStyle = baseGr;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();

    g.save();
    g.beginPath();
    g.arc(0, 0, r * 0.99, 0, Math.PI * 2);
    g.clip();

    g.save();
    g.rotate(rotAngle);

    if (!locked) {
      const swirl1 = g.createRadialGradient(-r * 0.45, r * 0.35, r * 0.04, -r * 0.25, r * 0.25, r * 0.85);
      swirl1.addColorStop(0, 'rgba(255, 20, 175, 0.88)');
      swirl1.addColorStop(0.45, 'rgba(155, 15, 220, 0.52)');
      swirl1.addColorStop(1, 'rgba(15, 2, 30, 0)');
      g.fillStyle = swirl1;
      g.beginPath();
      g.arc(-r * 0.25, r * 0.25, r * 0.85, 0, Math.PI * 2);
      g.fill();

      const swirl2 = g.createRadialGradient(r * 0.42, -r * 0.38, r * 0.04, r * 0.35, -r * 0.25, r * 0.78);
      swirl2.addColorStop(0, 'rgba(235, 30, 210, 0.82)');
      swirl2.addColorStop(0.5, 'rgba(110, 10, 185, 0.45)');
      swirl2.addColorStop(1, 'rgba(10, 1, 22, 0)');
      g.fillStyle = swirl2;
      g.beginPath();
      g.arc(r * 0.35, -r * 0.25, r * 0.78, 0, Math.PI * 2);
      g.fill();
    }

    g.save();
    g.beginPath();
    g.moveTo(-r * 0.64, -r * 0.66);
    g.lineTo(r * 0.10, -r * 0.24);
    g.lineTo(r * 0.06, -r * 0.48);
    g.lineTo(r * 0.52, -r * 0.08);
    g.lineTo(r * 0.46, -r * 0.28);
    g.lineTo(r * 0.86, r * 0.24);
    g.lineTo(r * 0.30, -r * 0.04);
    g.lineTo(r * 0.34, r * 0.16);
    g.lineTo(-r * 0.10, -r * 0.18);
    g.lineTo(-r * 0.05, r * 0.02);
    g.closePath();

    const boltGr = g.createLinearGradient(-r * 0.5, -r * 0.6, r * 0.8, r * 0.2);
    if (locked) {
      boltGr.addColorStop(0, '#888888');
      boltGr.addColorStop(1, '#444444');
    } else {
      boltGr.addColorStop(0, '#ff4dc4');
      boltGr.addColorStop(0.5, '#e60099');
      boltGr.addColorStop(1, '#ff1aa3');
    }
    g.fillStyle = boltGr;
    g.fill();

    g.lineJoin = 'miter';
    g.miterLimit = 4;
    g.lineWidth = Math.max(1.1, r * 0.075);
    g.strokeStyle = locked ? '#999999' : '#f4e6ff';
    g.stroke();
    g.restore();

    drawStandardBallHoles(g, r, locked);
    g.restore();

    g.save();
    g.translate(-r * 0.30, -r * 0.54);
    g.rotate(-0.38);
    const spec1 = g.createLinearGradient(0, -r * 0.12, 0, r * 0.12);
    spec1.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    spec1.addColorStop(1, 'rgba(255, 220, 255, 0.22)');
    g.fillStyle = spec1;
    g.fillRect(-r * 0.16, -r * 0.10, r * 0.32, r * 0.20);
    g.restore();

    g.restore();

    g.strokeStyle = locked ? 'rgba(130,130,130,0.4)' : 'rgba(255, 110, 230, 0.45)';
    g.lineWidth = Math.max(0.8, r * 0.04);
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();

    g.restore();
  }

  function drawPrismSurface(g, cx, cy, r, rotAngle, locked = false, tk = 0) {
    g.save();
    g.translate(cx, cy);
    const hue = (tk * 3.5) % 360;
    const gr = g.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.08, 0, 0, r);
    if (locked) {
      gr.addColorStop(0, '#777');
      gr.addColorStop(0.5, '#444');
      gr.addColorStop(1, '#1a1a1a');
    } else {
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.32, `hsl(${hue}, 100%, 62%)`);
      gr.addColorStop(0.68, `hsl(${(hue + 110) % 360}, 100%, 52%)`);
      gr.addColorStop(1, `hsl(${(hue + 220) % 360}, 95%, 24%)`);
    }
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();

    // Facettes prismatiques
    g.save();
    g.beginPath();
    g.arc(0, 0, r * 0.98, 0, Math.PI * 2);
    g.clip();
    g.rotate(rotAngle);
    g.strokeStyle = locked ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.45)';
    g.lineWidth = Math.max(1, r * 0.06);
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r * 0.72;
      const py = Math.sin(a) * r * 0.72;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.stroke();
    drawStandardBallHoles(g, r, locked);
    g.restore();

    g.strokeStyle = locked ? 'rgba(130,130,130,0.4)' : `hsl(${(hue + 60) % 360}, 100%, 75%)`;
    g.lineWidth = Math.max(1, r * 0.05);
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  function getSpecialBallSprite(type, locked) {
    const key = `${type}_${locked ? 1 : 0}`;
    if (spriteCache.has(key)) return spriteCache.get(key);

    const S = 144;
    const r = 64;
    const cx = S / 2;
    const cy = S / 2;
    const off = document.createElement('canvas');
    off.width = S;
    off.height = S;
    const ctx = off.getContext('2d');

    ctx.save();
    ctx.translate(cx, cy);

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    if (type === 'oathnet') {
      const bgGr = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
      bgGr.addColorStop(0, locked ? '#555555' : '#312352');
      bgGr.addColorStop(0.6, locked ? '#2c2c2c' : '#181426');
      bgGr.addColorStop(1, locked ? '#141414' : '#0b0914');
      ctx.fillStyle = bgGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      const darkOutline = locked ? '#1f1f1f' : '#1d1c29';
      const whiteSide = locked ? '#a8a8a8' : '#ffffff';
      const sw = r * 0.68;
      const sh = r * 0.78;

      function shieldPath() {
        ctx.beginPath();
        ctx.moveTo(0, -sh);
        ctx.lineTo(sw, -sh * 0.56);
        ctx.lineTo(sw, sh * 0.14);
        ctx.quadraticCurveTo(sw * 0.94, sh * 0.66, 0, sh);
        ctx.quadraticCurveTo(-sw * 0.94, sh * 0.66, -sw, sh * 0.14);
        ctx.lineTo(-sw, -sh * 0.56);
        ctx.closePath();
      }

      if (!locked) {
        ctx.save();
        ctx.shadowColor = '#7b4dff';
        ctx.shadowBlur = 14;
        shieldPath();
        ctx.fillStyle = darkOutline;
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      shieldPath();
      ctx.clip();
      ctx.fillStyle = whiteSide;
      ctx.fillRect(-sw, -sh, sw * 2, sh * 2);

      const purpGr = ctx.createLinearGradient(-sw, -sh, 0, sh);
      purpGr.addColorStop(0, locked ? '#6e6e6e' : '#653ae6');
      purpGr.addColorStop(0.55, locked ? '#4d4d4d' : '#4a23b8');
      purpGr.addColorStop(1, locked ? '#323232' : '#321485');
      ctx.fillStyle = purpGr;
      ctx.beginPath();
      ctx.moveTo(-sw, -sh);
      ctx.lineTo(0, -sh);
      ctx.lineTo(0, -sh * 0.16);
      ctx.lineTo(sw * 0.18, 0);
      ctx.lineTo(0, sh * 0.16);
      ctx.lineTo(0, sh);
      ctx.lineTo(-sw, sh);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = darkOutline;
      ctx.lineWidth = r * 0.085;
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -sh);
      ctx.lineTo(0, -sh * 0.16);
      ctx.lineTo(sw * 0.18, 0);
      ctx.lineTo(0, sh * 0.16);
      ctx.lineTo(0, sh);
      ctx.stroke();

      const nodes = [
        { y: -sh * 0.25, nx: -sw * 0.36 },
        { y: 0, nx: -sw * 0.28 },
        { y: sh * 0.25, nx: -sw * 0.36 }
      ];
      const nodeR = r * 0.075;
      nodes.forEach(n => {
        ctx.strokeStyle = darkOutline;
        ctx.lineWidth = r * 0.07;
        ctx.beginPath();
        ctx.moveTo(-sw, n.y);
        ctx.lineTo(n.nx - nodeR * 0.85, n.y);
        ctx.stroke();

        ctx.fillStyle = locked ? '#585858' : '#572fd1';
        ctx.beginPath();
        ctx.arc(n.nx, n.y, nodeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = r * 0.062;
        ctx.stroke();
      });

      ctx.strokeStyle = darkOutline;
      ctx.lineWidth = r * 0.072;
      ctx.beginPath();
      ctx.moveTo(sw * 0.56, -sh * 0.65);
      ctx.lineTo(sw * 0.28, -sh * 0.34);
      ctx.lineTo(sw * 0.25, -sh * 0.20);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(sw, -sh * 0.10);
      ctx.lineTo(sw * 0.52, -sh * 0.08);
      ctx.lineTo(sw * 0.42, sh * 0.05);
      ctx.lineTo(sw * 0.22, sh * 0.07);
      ctx.lineTo(sw * 0.14, sh * 0.26);
      ctx.stroke();
      ctx.restore();

      shieldPath();
      ctx.strokeStyle = darkOutline;
      ctx.lineWidth = r * 0.095;
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else if (type === 'coralens') {
      const cGr = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.08, 0, 0, r);
      cGr.addColorStop(0, locked ? '#888888' : '#ffb870');
      cGr.addColorStop(0.5, locked ? '#555555' : '#ff6f1e');
      cGr.addColorStop(1, locked ? '#222222' : '#7a2200');
      ctx.fillStyle = cGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      const apR = r * 0.72;
      const innerR = apR * 0.46;
      const bladeCol = locked ? '#d0d0d0' : '#ffffff';
      const lineCol = locked ? '#333333' : '#6e1e00';

      ctx.save();
      ctx.strokeStyle = bladeCol;
      ctx.lineWidth = r * 0.048;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, apR, 0.52, Math.PI * 2 - 0.52);
      ctx.stroke();

      ctx.lineWidth = r * 0.032;
      ctx.beginPath();
      ctx.arc(0, 0, apR * 0.89, 0.55, Math.PI * 2 - 0.55);
      ctx.stroke();

      const numBlades = 7;
      const startA = 0.62;
      const endA = Math.PI * 2 - 0.58;
      const stepA = (endA - startA) / numBlades;

      for (let b = 0; b < numBlades; b++) {
        const a1 = startA + b * stepA;
        const a2 = a1 + stepA * 0.94;
        const ia1 = a1 - 0.32;
        const ia2 = a2 - 0.32;
        const rOut = apR * 0.83;
        const ox1 = Math.cos(a1) * rOut;
        const oy1 = Math.sin(a1) * rOut;
        const ox2 = Math.cos(a2) * rOut;
        const oy2 = Math.sin(a2) * rOut;
        const ix1 = Math.cos(ia1) * innerR;
        const iy1 = Math.sin(ia1) * innerR;
        const ix2 = Math.cos(ia2) * innerR;
        const iy2 = Math.sin(ia2) * innerR;

        ctx.beginPath();
        ctx.moveTo(ox1, oy1);
        ctx.arc(0, 0, rOut, a1, a2);
        ctx.quadraticCurveTo(
          (ox2 + ix2) * 0.52 - Math.sin(a2) * r * 0.06,
          (oy2 + iy2) * 0.52 + Math.cos(a2) * r * 0.06,
          ix2, iy2
        );
        ctx.arc(0, 0, innerR, ia2, ia1, true);
        ctx.quadraticCurveTo(
          (ox1 + ix1) * 0.52 - Math.sin(a1) * r * 0.06,
          (oy1 + iy1) * 0.52 + Math.cos(a1) * r * 0.06,
          ox1, oy1
        );
        ctx.closePath();

        ctx.fillStyle = bladeCol;
        ctx.fill();
        ctx.strokeStyle = lineCol;
        ctx.lineWidth = r * 0.028;
        ctx.stroke();
      }
      ctx.restore();
    } else if (type === 'nebula') {
      const nGr = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.05, 0, 0, r);
      nGr.addColorStop(0, locked ? '#777' : '#ff85a1');
      nGr.addColorStop(0.45, locked ? '#444' : '#7209b7');
      nGr.addColorStop(1, locked ? '#1a1a1a' : '#120326');
      ctx.fillStyle = nGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      ctx.strokeStyle = locked ? 'rgba(200,200,200,0.2)' : 'rgba(72, 202, 228, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0.2, Math.PI * 1.45);
      ctx.stroke();
    } else if (type === 'lava') {
      const lGr = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
      lGr.addColorStop(0, locked ? '#888' : '#ffea00');
      lGr.addColorStop(0.45, locked ? '#555' : '#ff5400');
      lGr.addColorStop(1, locked ? '#1c1c1c' : '#2b040c');
      ctx.fillStyle = lGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      ctx.strokeStyle = locked ? '#222' : '#180206';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.8, -r * 0.2);
      ctx.lineTo(-r * 0.2, r * 0.05);
      ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.lineTo(r * 0.85, r * 0.15);
      ctx.stroke();
    } else if (type === 'ice') {
      const iGr = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.05, 0, 0, r);
      iGr.addColorStop(0, locked ? '#999' : '#ffffff');
      iGr.addColorStop(0.5, locked ? '#555' : '#48cae4');
      iGr.addColorStop(1, locked ? '#222' : '#023e8a');
      ctx.fillStyle = iGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      ctx.strokeStyle = locked ? 'rgba(255,255,255,0.2)' : 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.55);
      ctx.lineTo(r * 0.55, r * 0.55);
      ctx.moveTo(r * 0.55, -r * 0.55);
      ctx.lineTo(-r * 0.55, r * 0.55);
      ctx.stroke();
    } else if (type === 'france' || type === 'mexique') {
      const leftCol = locked ? '#444444' : (type === 'france' ? '#0047ab' : '#006847');
      const midCol = locked ? '#888888' : '#f8f9fa';
      const rightCol = locked ? '#555555' : (type === 'france' ? '#e62e2d' : '#ce1126');

      ctx.fillStyle = midCol;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      ctx.fillStyle = leftCol;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(-r * 0.34, -r);
      ctx.quadraticCurveTo(-r * 0.24, 0, -r * 0.34, r);
      ctx.lineTo(-r, r);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = rightCol;
      ctx.beginPath();
      ctx.moveTo(r, -r);
      ctx.lineTo(r * 0.34, -r);
      ctx.quadraticCurveTo(r * 0.24, 0, r * 0.34, r);
      ctx.lineTo(r, r);
      ctx.closePath();
      ctx.fill();

      if (type === 'mexique') {
        ctx.fillStyle = locked ? '#666666' : '#c8962e';
        ctx.beginPath();
        ctx.arc(0, -r * 0.02, r * 0.17, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = locked ? '#444444' : '#006847';
        ctx.lineWidth = r * 0.075;
        ctx.beginPath();
        ctx.arc(0, r * 0.03, r * 0.22, 0.25, Math.PI - 0.25);
        ctx.stroke();
      }
    } else if (type === 'pologne') {
      ctx.fillStyle = locked ? '#888888' : '#f8f9fb';
      ctx.fillRect(-r, -r, r * 2, r);
      ctx.fillStyle = locked ? '#484848' : '#dc143c';
      ctx.fillRect(-r, 0, r * 2, r);
    } else if (type === 'bretagne') {
      const blackB = locked ? '#252525' : '#0b0b0f';
      const whiteB = locked ? '#929292' : '#ffffff';

      ctx.fillStyle = whiteB;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      const bandH = (r * 2) / 9;
      ctx.fillStyle = blackB;
      for (let bIdx = 0; bIdx < 9; bIdx += 2) {
        ctx.fillRect(-r, -r + bIdx * bandH, r * 2.02, bandH + 0.5);
      }

      const cantX = -r, cantY = -r, cantW = r * 1.04, cantH = bandH * 5;
      ctx.fillStyle = whiteB;
      ctx.fillRect(cantX, cantY, cantW, cantH);

      ctx.strokeStyle = locked ? '#555555' : 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cantX, cantY, cantW, cantH);

      const hSize = r * 0.135;
      [0.22, 0.44, 0.66, 0.88].forEach(fx => drawBretonErmine(ctx, cantX + cantW * fx, cantY + cantH * 0.21, hSize, blackB));
      [0.33, 0.55, 0.77].forEach(fx => drawBretonErmine(ctx, cantX + cantW * fx, cantY + cantH * 0.52, hSize, blackB));
      [0.22, 0.44, 0.66, 0.88].forEach(fx => drawBretonErmine(ctx, cantX + cantW * fx, cantY + cantH * 0.82, hSize, blackB));
    } else if (type === 'rennes') {
      const redSR = locked ? '#666666' : '#d5001c';
      const blkSR = locked ? '#222222' : '#0f0f13';
      const whtSR = locked ? '#999999' : '#ffffff';
      const gldSR = locked ? '#888888' : '#f4c430';

      const stripeW = (r * 2) / 5;
      for (let sIdx = 0; sIdx < 5; sIdx++) {
        ctx.fillStyle = sIdx % 2 === 0 ? redSR : blkSR;
        ctx.fillRect(-r + sIdx * stripeW, -r, stripeW + 0.5, r * 2);
      }

      const ew = r * 0.56, eh = r * 0.64;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-ew, -eh * 0.82);
      ctx.lineTo(ew, -eh * 0.82);
      ctx.lineTo(ew, eh * 0.12);
      ctx.quadraticCurveTo(ew, eh * 0.68, 0, eh * 0.96);
      ctx.quadraticCurveTo(-ew, eh * 0.68, -ew, eh * 0.12);
      ctx.closePath();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = redSR;
      ctx.fillRect(-ew, -eh, ew, eh * 2);
      ctx.fillStyle = blkSR;
      ctx.fillRect(0, -eh, ew, eh * 2);
      ctx.fillStyle = whtSR;
      ctx.fillRect(-ew, -eh * 0.82, ew * 2, eh * 0.44);

      drawBretonErmine(ctx, -ew * 0.52, -eh * 0.59, r * 0.095, blkSR);
      drawBretonErmine(ctx, 0, -eh * 0.59, r * 0.095, blkSR);
      drawBretonErmine(ctx, ew * 0.52, -eh * 0.59, r * 0.095, blkSR);

      ctx.fillStyle = whtSR;
      ctx.beginPath();
      ctx.arc(0, eh * 0.24, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = blkSR;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = blkSR;
      ctx.beginPath();
      ctx.arc(0, eh * 0.24, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = gldSR;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.strokeStyle = whtSR;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    } else if (type === 'nc') {
      const blueNC = locked ? '#3b3b3b' : '#0035ad';
      const redNC = locked ? '#585858' : '#ed2939';
      const greenNC = locked ? '#464646' : '#009543';
      const sunNC = locked ? '#888888' : '#ffd200';
      const inkNC = locked ? '#1c1c1c' : '#111115';

      const third = (r * 2) / 3;
      ctx.fillStyle = blueNC;
      ctx.fillRect(-r, -r, r * 2, third + 0.5);
      ctx.fillStyle = redNC;
      ctx.fillRect(-r, -r + third, r * 2, third + 0.5);
      ctx.fillStyle = greenNC;
      ctx.fillRect(-r, -r + third * 2, r * 2, third + 0.5);

      const sx = -r * 0.16, sy = 0, sr = r * 0.46;
      ctx.fillStyle = sunNC;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = inkNC;
      ctx.lineWidth = r * 0.075;
      ctx.stroke();

      ctx.strokeStyle = inkNC;
      ctx.lineCap = 'round';
      ctx.lineWidth = r * 0.08;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr * 0.85);
      ctx.lineTo(sx, sy + sr * 0.88);
      ctx.stroke();

      ctx.fillStyle = inkNC;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr * 0.86);
      ctx.lineTo(sx - sr * 0.22, sy - sr * 0.46);
      ctx.lineTo(sx + sr * 0.22, sy - sr * 0.46);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, sy - sr * 0.12, sr * 0.20, 0, Math.PI * 2);
      ctx.arc(sx, sy + sr * 0.30, sr * 0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = r * 0.065;
      ctx.beginPath();
      ctx.moveTo(sx - sr * 0.36, sy - sr * 0.30);
      ctx.lineTo(sx + sr * 0.36, sy - sr * 0.30);
      ctx.moveTo(sx - sr * 0.42, sy + sr * 0.62);
      ctx.quadraticCurveTo(sx, sy + sr * 0.48, sx + sr * 0.42, sy + sr * 0.62);
      ctx.stroke();
    } else if (type === 'skull') {
      // CYBER SKULL (v2.0)
      const bgGr = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.08, 0, 0, r);
      bgGr.addColorStop(0, locked ? '#444' : '#1b2b4a');
      bgGr.addColorStop(0.6, locked ? '#222' : '#0b0e1e');
      bgGr.addColorStop(1, '#04040a');
      ctx.fillStyle = bgGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      const neon = locked ? '#888' : '#00ffff';
      ctx.fillStyle = locked ? '#666' : '#e6ffff';
      ctx.beginPath();
      ctx.arc(0, -r * 0.08, r * 0.44, Math.PI, 0);
      ctx.lineTo(r * 0.44, r * 0.12);
      ctx.quadraticCurveTo(r * 0.44, r * 0.28, r * 0.26, r * 0.32);
      ctx.lineTo(r * 0.22, r * 0.50);
      ctx.lineTo(-r * 0.22, r * 0.50);
      ctx.lineTo(-r * 0.26, r * 0.32);
      ctx.quadraticCurveTo(-r * 0.44, r * 0.28, -r * 0.44, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = neon;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Yeux cyber
      ctx.fillStyle = locked ? '#222' : '#ff0077';
      ctx.beginPath();
      ctx.arc(-r * 0.17, r * 0.04, r * 0.12, 0, Math.PI * 2);
      ctx.arc(r * 0.17, r * 0.04, r * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Dents
      ctx.strokeStyle = '#0b0e1e';
      ctx.lineWidth = 2.5;
      [-0.1, 0, 0.1].forEach(dx => {
        ctx.beginPath();
        ctx.moveTo(dx * r, r * 0.34);
        ctx.lineTo(dx * r, r * 0.50);
        ctx.stroke();
      });
    } else if (type === 'blackhole') {
      // BLACK HOLE (v2.0)
      const bhGr = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
      bhGr.addColorStop(0, '#000000');
      bhGr.addColorStop(0.42, '#05000a');
      bhGr.addColorStop(0.56, locked ? '#555' : '#ff8800');
      bhGr.addColorStop(0.75, locked ? '#333' : '#7b00ff');
      bhGr.addColorStop(1, '#080014');
      ctx.fillStyle = bhGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Disque d'accrétion incliné
      ctx.save();
      ctx.rotate(-0.35);
      ctx.strokeStyle = locked ? '#777' : '#ffdd55';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.86, r * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = locked ? '#666' : '#ffaa33';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (type === 'crown') {
      // GOLDEN CROWN (v2.0)
      const gGr = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.08, 0, 0, r);
      gGr.addColorStop(0, locked ? '#888' : '#fff7bb');
      gGr.addColorStop(0.45, locked ? '#555' : '#ffb703');
      gGr.addColorStop(1, locked ? '#222' : '#6b3400');
      ctx.fillStyle = gGr;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Couronne royale
      ctx.fillStyle = locked ? '#aaa' : '#ffffff';
      ctx.strokeStyle = locked ? '#333' : '#7a3b00';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, r * 0.28);
      ctx.lineTo(-r * 0.54, -r * 0.22);
      ctx.lineTo(-r * 0.22, r * 0.04);
      ctx.lineTo(0, -r * 0.40);
      ctx.lineTo(r * 0.22, r * 0.04);
      ctx.lineTo(r * 0.54, -r * 0.22);
      ctx.lineTo(r * 0.48, r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Joyaux
      if (!locked) {
        ctx.fillStyle = '#ff0066';
        ctx.beginPath();
        ctx.arc(0, r * 0.10, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00ffff';
        ctx.beginPath();
        ctx.arc(-r * 0.26, r * 0.14, r * 0.065, 0, Math.PI * 2);
        ctx.arc(r * 0.26, r * 0.14, r * 0.065, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawStandardBallHoles(ctx, r, locked);
    ctx.restore();

    const shadeGr = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    shadeGr.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
    shadeGr.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
    shadeGr.addColorStop(1, 'rgba(0, 0, 0, 0.54)');
    ctx.fillStyle = shadeGr;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.48, r * 0.20, r * 0.10, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = locked ? 'rgba(130,130,130,0.4)' : 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    spriteCache.set(key, off);
    return off;
  }

  function drawSpecialBallSurface(g, cx, cy, r, rotAngle, type, locked = false) {
    const sprite = getSpecialBallSprite(type, locked);
    const scale = (r * 2) / 128;
    g.save();
    g.translate(cx, cy);
    g.rotate(rotAngle);
    g.drawImage(sprite, -72 * scale, -72 * scale, 144 * scale, 144 * scale);
    g.restore();
  }

  function drawSkinPreview(g, sk, cx, cy, r, locked, rotAngle = 0, tk = 0) {
    if (sk.id === 'ylazia') {
      drawYlaziaSurface(g, cx, cy, r, rotAngle, locked);
      return;
    }
    if (sk.id === 'prism') {
      drawPrismSurface(g, cx, cy, r, rotAngle, locked, tk);
      return;
    }
    if (SPECIAL_IDS.includes(sk.id)) {
      drawSpecialBallSurface(g, cx, cy, r, rotAngle, sk.id, locked);
      return;
    }
    const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
    gr.addColorStop(0, locked ? '#777' : sk.c1);
    gr.addColorStop(0.42, locked ? '#444' : sk.c2);
    gr.addColorStop(1, locked ? '#222' : sk.c3);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();

    g.save();
    g.translate(cx, cy);
    g.rotate(rotAngle);
    drawStandardBallHoles(g, r, locked);
    g.restore();
  }

  return {
    SPECIAL_IDS,
    drawStandardBallHoles,
    drawYlaziaSurface,
    drawPrismSurface,
    drawSpecialBallSurface,
    drawSkinPreview
  };
})();
