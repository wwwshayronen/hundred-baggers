/**
 * Renders a chart's <svg> to a PNG (with title and footer) and opens the
 * native share sheet, falling back to a download on desktop.
 */
export interface LegendItem { name: string; value: string; color: string }

export async function shareChart(svg: SVGSVGElement, title: string, subtitle: string, legend: LegendItem[] = []): Promise<'shared' | 'downloaded'> {
  const box = svg.viewBox.baseVal;
  const scale = 2;
  const pad = 32;
  const legendH = legend.length ? 52 : 0;
  const headH = 64 + legendH;
  const footH = 36;
  const w = box.width + pad * 2;
  const h = box.height + pad * 2 + headH + footH;

  // Inline computed colours so CSS variables survive serialisation.
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = svg.querySelectorAll('*');
  clone.querySelectorAll('*').forEach((el, i) => {
    const cs = getComputedStyle(src[i]!);
    (el as SVGElement).setAttribute('style', `fill:${cs.fill};stroke:${cs.stroke};stroke-width:${cs.strokeWidth};font-size:${cs.fontSize};font-family:Inter,Arial,sans-serif;opacity:${cs.opacity};stroke-dasharray:none;stroke-dashoffset:0`);
  });
  clone.setAttribute('width', String(box.width));
  clone.setAttribute('height', String(box.height));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));

  const img = new Image();
  img.src = url;
  await img.decode();

  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#070B0A';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#EAF2EE';
  ctx.font = '700 20px Inter, Arial, sans-serif';
  ctx.fillText(title, pad, pad + 20);
  ctx.fillStyle = '#93A39C';
  ctx.font = '500 13px Inter, Arial, sans-serif';
  ctx.fillText(subtitle, pad, pad + 44);
  // Legend: coloured dot, name, value — so the image carries the numbers.
  let lx = pad;
  for (const item of legend) {
    const probe = document.createElement('span');
    probe.style.color = item.color;
    document.body.appendChild(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx + 4, pad + 70, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#93A39C';
    ctx.font = '500 12px Inter, Arial, sans-serif';
    ctx.fillText(item.name, lx + 14, pad + 74);
    ctx.fillStyle = '#EAF2EE';
    ctx.font = '700 15px Inter, Arial, sans-serif';
    ctx.fillText(item.value, lx, pad + 96);
    lx += Math.max(ctx.measureText(item.value).width, 60) + 26;
  }
  ctx.drawImage(img, pad, pad + headH, box.width, box.height);
  ctx.fillStyle = '#6B7C75';
  ctx.font = '500 11px Inter, Arial, sans-serif';
  ctx.fillText('100 Baggers Daily · research, not financial advice', pad, h - pad + 8);
  URL.revokeObjectURL(url);

  const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
  const file = new File([blob], `${title.replace(/\W+/g, '-').toLowerCase()}.png`, { type: 'image/png' });

  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return 'shared';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'downloaded';
}
