(() => {
  const canvas = document.querySelector('#ocean');
  const context = canvas.getContext('2d');
  if (!context) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const jellyfish = [
    { x: .15, y: .29, size: 157, tilt: -.29, phase: .8, opacity: .9 },
    { x: .83, y: .23, size: 201, tilt: .31, phase: 3.2, opacity: .95 },
    { x: .27, y: .79, size: 194, tilt: -.50, phase: 5.2, opacity: .8 },
    { x: .83, y: .73, size: 110, tilt: -.22, phase: 1.8, opacity: .62 },
    { x: .53, y: .17, size: 66, tilt: .18, phase: 4, opacity: .31 }
  ];
  const tones = ['#103b97', '#1d54b9', '#3172cc', '#4b8cdb', '#70a7ec', '#9cc4f2', '#b9d8f8'];
  const glyphs = '01×+·:░≋°*xo∆';
  let width, height, cell, frame, startedAt, lastDraw = 0;

  function noise(x, y) {
    const seed = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return seed - Math.floor(seed);
  }

  function drawJellyfish(spec, time) {
    const size = spec.size * Math.max(.56, Math.min(1.25, width / 1190));
    const unit = size / 31;
    const drift = time * .28 + spec.phase;
    const pulse = Math.sin(time * 1.3 + spec.phase);
    const x = width * spec.x + Math.sin(drift) * size * .40;
    const y = height * spec.y + Math.cos(drift * .73) * size * .27;
    const angle = spec.tilt + Math.sin(drift) * .19;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const radius = 14.5 + pulse * .85;
    const dome = 11 - pulse * .65;
    const reach = 42 * unit;
    const startX = Math.max(0, Math.floor((x - reach) / cell));
    const endX = Math.min(Math.ceil(width / cell), Math.ceil((x + reach) / cell));
    const startY = Math.max(0, Math.floor((y - reach) / cell));
    const endY = Math.min(Math.ceil(height / cell), Math.ceil((y + reach) / cell));
    const trails = [];
    for (let strand = -4; strand <= 4; strand++) {
      trails.push({
        strand,
        length: 33 - Math.abs(strand) * 3 + 3 * Math.sin(strand * 4 + spec.phase),
        phase: strand * .42 + spec.phase,
        core: Math.abs(strand) <= 1 ? .75 : 0
      });
    }

    context.save();
    context.font = `${cell - 1}px Consolas, monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    for (let gridY = startY; gridY < endY; gridY++) {
      const top = gridY * cell;
      const dy = (top + cell / 2 - y) / unit;
      for (let gridX = startX; gridX < endX; gridX++) {
        const left = gridX * cell;
        const dx = (left + cell / 2 - x) / unit;
        // Rotate the sampling point while keeping the drawn squares fixed to the page grid.
        const col = dx * cos + dy * sin;
        const row = dy * cos - dx * sin;
        if (row < -13 || row > 37 || Math.abs(col) > 24) continue;

        const n = noise(gridX, gridY);
        const nx = col / radius;
        const ny = (row + 1.1 + .85 * Math.cos(nx * 6.4)) / dome;
        const contour = nx * nx + ny * ny;
        const rim = 1.6 * Math.cos(nx * 6.4 + pulse * .4) + 1.2;
        let tone, opacity;
        if (row <= rim && contour < 1.16 && n > (contour > .98 ? .47 : .045)) {
          const light = (1 - contour) * 2.8 + (1 - nx) * .9 + n * 1.9;
          tone = light + Math.sin(time * 1.55 - row * .29 + col * .16) * 1.14;
          opacity = Math.min(.95, (1.16 - contour) * 3.8);
        } else if (row > 0) {
          let distance = 10;
          const lag = row * .22 - time * 1.26;
          for (const trail of trails) {
            if (row > trail.length) continue;
            const base = trail.strand * 2.7 * (1 - row / 125);
            const sweep = Math.sin(lag + trail.phase) * (1.2 + row * .17);
            const thread = Math.abs(col - base - sweep - row * .12);
            distance = Math.min(distance, thread - trail.core);
          }
          if (distance > 1.3 || n < .1 + row * .006) continue;
          tone = 2.25 + n * 2 + Math.sin(time * 1.55 - row * .29) * 1.8;
          opacity = (.9 - row * .015) * Math.min(1, (1.3 - distance) * 1.2);
        } else {
          continue;
        }

        const index = Math.max(0, Math.min(tones.length - 1, Math.round(tone)));
        const clock = time * (2.1 + n * 5.4) + n * 29;
        const step = Math.floor(clock);
        const flash = Math.max(0, 1 - (clock - step) * 7);
        context.globalAlpha = spec.opacity * opacity * (1 - .18 * flash);
        context.fillStyle = tones[index];
        context.fillRect(left, top, cell - 1, cell - 1);
        if (n > .26) {
          const glyph = Math.floor(noise(gridX + step * 43, gridY - step * 19) * glyphs.length);
          context.fillStyle = index < 4 ? '#f0f8ff' : '#244d8d';
          context.globalAlpha = spec.opacity * opacity * (.57 + flash * .24);
          context.fillText(glyphs[glyph], left + (cell - 1) / 2, top + (cell - 1) / 2);
        }
      }
    }
    context.restore();
  }

  function render(time) {
    const gradient = context.createLinearGradient(0, 0, width * .8, height);
    gradient.addColorStop(0, '#f2f7fc');
    gradient.addColorStop(.52, '#e8f0fa');
    gradient.addColorStop(1, '#d6e5f7');
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    const count = Math.min(560, Math.floor(width * height / 2270));
    for (let i = 0; i < count; i++) {
      const x = noise(i, 2) * width;
      const y = (noise(i, 3) * height - time * (2 + noise(i, 4) * 3) % height + height) % height;
      context.globalAlpha = .12 + noise(i, 5) * .34;
      context.fillStyle = i % 4 === 0 ? '#3d77c5' : '#789dc9';
      context.fillRect(Math.floor(x), Math.floor(y), i % 10 === 0 ? 5 : 2, i % 13 === 0 ? 2 : 1);
    }
    context.globalAlpha = 1;
    for (const spec of jellyfish) drawJellyfish(spec, time);
  }

  function tick(now) {
    startedAt ??= now;
    if (now - lastDraw > 32) {
      render((now - startedAt) / 1000);
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    const density = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    cell = Math.max(4, Math.min(7, Math.round(width / 205)));
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) {
      startedAt = undefined;
      render(0);
    } else {
      render(startedAt === undefined ? 0 : (performance.now() - startedAt) / 1000);
      frame = requestAnimationFrame(tick);
    }
  }

  addEventListener('resize', resize);
  reducedMotion.addEventListener('change', resize);
  resize();
})();
