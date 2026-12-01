import * as THREE from 'three';

/**
 * Creates high-detail procedural CanvasTextures for the Bangladeshi Street World
 */

export function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base dark asphalt
  ctx.fillStyle = '#1c1c1f';
  ctx.fillRect(0, 0, 512, 512);

  // Grain and gravel noise
  for (let i = 0; i < 25000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const val = Math.floor(25 + Math.random() * 40);
    ctx.fillStyle = `rgb(${val},${val},${val + 4})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Road markings: subtle dashed white lane divider
  ctx.fillStyle = '#e2e8f0';
  for (let y = 30; y < 512; y += 80) {
    ctx.fillRect(250, y, 12, 45);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createTongSignboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Vintage hand-painted signboard background (rich dark crimson & gold border)
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#7f1d1d');
  grad.addColorStop(1, '#450a0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Ornate decorative border
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 476, 220);

  // Corner ornaments
  ctx.fillStyle = '#fbbf24';
  const corners = [
    [24, 24],
    [488, 24],
    [24, 232],
    [488, 232],
  ];
  corners.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Bengali Title Text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillText('মামুর স্পেশাল মালাই চা', 256, 75);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 22px "Hind Siliguri", sans-serif';
  ctx.fillText('টংয়ের খাঁটি আড্ডা ও গরম চা', 256, 120);

  // Subtitle items
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '500 18px "Hind Siliguri", sans-serif';
  ctx.fillText('লেবু চা • কড়া মসলা চা • টোস্ট বিস্কুট • বনরুটি', 256, 165);

  // Fictional emblem footer
  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('★ CHATGAIYA BOND 5 CREW ADDA ★', 256, 215);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createRickshawHoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Brilliant turquoise / royal yellow folk background
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 512, 512);

  // Rickshaw art folk floral patterns
  // Central lotus floral medallion
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(256, 256, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(256, 256, 90, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const px = 256 + Math.cos(angle) * 60;
    const py = 256 + Math.sin(angle) * 60;
    ctx.beginPath();
    ctx.arc(px, py, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Decorative border scallops
  ctx.fillStyle = '#10b981';
  for (let x = 0; x <= 512; x += 32) {
    ctx.beginPath();
    ctx.arc(x, 16, 16, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, 496, 16, Math.PI, 0);
    ctx.fill();
  }

  // Bengali folk inscription
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Hind Siliguri", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('আল্লাহ ভরসা • চট্টগ্রাম মেট্রো', 256, 266);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createTinRoofTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Corrugated zinc metal stripes
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#334155');
    grad.addColorStop(0.5, '#64748b');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 256);
  }

  // Weathering and rust specks
  for (let i = 0; i < 300; i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    ctx.fillStyle = 'rgba(180, 83, 9, 0.4)';
    ctx.fillRect(rx, ry, 3, 3);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createWoodPlankTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Rustic teak wood planks
  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 32);
    grad.addColorStop(0, '#92400e');
    grad.addColorStop(0.8, '#78350f');
    grad.addColorStop(1, '#451a03');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, 30);

    // Plank seam
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, y + 30, 256, 2);

    // Wood grain lines
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, y + 5 + i * 6);
      ctx.bezierCurveTo(80, y + 2 + i * 6, 160, y + 8 + i * 6, 256, y + 5 + i * 6);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createNeonSignTexture(text: string, color: string = '#ec4899'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 108);

  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, 256, 75);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSmokeParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const radGrad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  radGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  radGrad.addColorStop(0.35, 'rgba(220, 220, 230, 0.5)');
  radGrad.addColorStop(0.7, 'rgba(180, 180, 195, 0.18)');
  radGrad.addColorStop(1, 'rgba(150, 150, 160, 0)');

  ctx.fillStyle = radGrad;
  ctx.beginPath();
  ctx.arc(64, 64, 64, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}
