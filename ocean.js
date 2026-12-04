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
  const glyphs = ['+', '·', '×', '0', '░', ':'];
  let width, height, density, frame, lastDraw = 0;

  function noise(x, y) {
    const seed = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return seed - Math.floor(seed);
  }

  function drawJellyfish(spec, time) {
    const size = spec.size * Math.max(.56, Math.min(1.25, width / 1190));
    const cell = Math.max(3, Math.round(size / 31));
    const drift = time * .48 + spec.phase;
    const pulse = Math.sin(time * 1.3 + spec.phase);
    const x = width * spec.x + Math.sin(drift) * size * .14;
    const y = height * spec.y + Math.cos(drift * .73) * size * .105;
    const radius = 14.5 + pulse * .85;
    const dome = 11 - pulse * .65;
    context.save();
    context.translate(Math.round(x), Math.round(y));
    context.rotate(spec.tilt + Math.sin(drift) * .135);
    context.font = `${Math.max(3, cell * .67)}px monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    for (let row = -13; row < 38; row++) {
      for (let col = -19; col <= 19; col++) {
        const n = noise(col + spec.phase * 9, row);
        const nx = col / radius;
        const ny = (row + 1.1 + .85 * Math.cos(nx * 6)) / dome;
        const contour = nx * nx + ny * ny;
        const rim = 1.9 * Math.sin(nx * 6.4 + pulse * .4) + 1.2;
        let tone, opacity;
        if (row <= rim && contour < 1.15 && n > (contour > .96 ? .56 : .055)) {
          const light = (1 - contour) * 2.8 + (1 - nx) * .9 + n * 2.25;
          tone = light + Math.sin(time * 1.55 - row * .29 + col * .16) * 1.14;
          opacity = contour > .99 ? .61 : .93;
        } else if (row > 0) {
          let distance = 10;
          for (let strand = -4; strand <= 4; strand++) {
            const length = 32 - Math.abs(strand) * 3 + 3 * Math.sin(strand * 4 + spec.phase);
            if (row > length) continue;
            const lag = row * .23 - time * 1.35;
            const base = strand * 2.65 * (1 - row / 125);
            const sweep = Math.sin(lag + strand * .38 + spec.phase) * (1 + row * .112);
            const thread = Math.abs(col - base - sweep - row * .085);
            distance = Math.min(distance, thread - (Math.abs(strand) <= 1 ? .75 : 0));
          }
          if (distance > 1.02 || n < .13 + row * .006) continue;
          tone = 2.25 + n * 2 + Math.sin(time * 1.55 - row * .29) * 1.8;
          opacity = (.88 - row * .014) * (distance > .47 ? .59 : 1);
        } else {
          continue;
        }
        const left = col * cell;
        const top = row * cell;
        const index = Math.max(0, Math.min(tones.length - 1, Math.round(tone)));
        context.globalAlpha = spec.opacity * opacity;
        context.fillStyle = tones[index];
        context.fillRect(left, top, cell - .8, cell - .8);
        if (n > .61 && cell >= 4) {
          context.fillStyle = index < 4 ? '#def2ff' : '#1c4d99';
          context.globalAlpha *= .61;
          context.fillText(glyphs[Math.floor(n * 23) % glyphs.length], left + cell * .45, top + cell * .46);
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
    if (now - lastDraw > 32) {
      render(now / 1000);
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    density = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    render(0);
    cancelAnimationFrame(frame);
    if (!reducedMotion.matches) frame = requestAnimationFrame(tick);
  }

  addEventListener('resize', resize);
  reducedMotion.addEventListener('change', resize);
  resize();
})();
