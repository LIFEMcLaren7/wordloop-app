import { useEffect, useImperativeHandle, useRef } from 'react';
import { colors } from './theme';

// Orthographic projection of the old front and new right faces around a shared edge.
export default function Blocks({ turn, pages, columns, width, height, waveRef }) {
  const canvas = useRef(null);
  useImperativeHandle(waveRef, () => ({ start() {} }));
  useEffect(() => {
    const node = canvas.current;
    const ratio = Math.min(2, window.devicePixelRatio);
    node.width = Math.round(width * ratio);
    node.height = Math.round(height * ratio);
    const ctx = node.getContext('2d');
    const rows = Math.ceil(height / (width / columns));
    const w = node.width / columns;
    const h = node.height / rows;
    const id = turn.addListener(({ value }) => {
      if (!value) return;
      ctx.clearRect(0, 0, node.width, node.height);
      ctx.fillStyle = colors.page;
      ctx.fillRect(0, 0, node.width, node.height);
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const x = Math.round(col * w);
          const y = Math.round(row * h);
          const dx = Math.round((col + 1) * w) - x;
          const dy = Math.round((row + 1) * h) - y;
          const delay = .60 * (row + col) / (rows + columns - 2);
          const t = Math.min(1, Math.max(0, (value - delay) / .40));
          const phase = Math.min(1, t / .86);
          const angle = Math.PI * .25 * (1 - Math.cos(Math.PI * phase));
          const c = Math.cos(angle), s = Math.sin(angle);
          const gap = Math.min(1, value * 16, (1 - value) * 16) * ratio;
          const tilt = Math.sin(Math.PI * phase);
          const lift = t > .86 ? Math.sin((t - .86) * Math.PI / .14) * ratio : 0;
          const unit = (dx - gap) / (c + s);
          const middle = x + gap / 2 + unit * c;
          const top = y + gap / 2 + tilt * dy * .05 - lift;
          const faceHeight = dy - gap - tilt * dy * .10;
          const slope = .10 * tilt;
          function face(index, left, span, skew, shade) {
            if (span < .01) return;
            const img = pages[index];
            ctx.save();
            ctx.transform(span, skew * span, 0, faceHeight, left, top - skew * (middle - left));
            ctx.drawImage(img, x * img.width / node.width, y * img.height / node.height,
              dx * img.width / node.width, dy * img.height / node.height, 0, 0, 1, 1);
            ctx.fillStyle = 'rgba(12,15,35,' + shade + ')';
            ctx.fillRect(0, 0, 1, 1);
            ctx.restore();
          }
          face(0, x + gap / 2, unit * c, slope * s, .32 * s);
          face(1, middle, unit * s, -slope * c, .44 * c);
        }
      }
    });
    return () => turn.removeListener(id);
  }, [turn, pages, columns, width, height]);
  return <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width, height }} />;
}
