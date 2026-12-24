import { useEffect, useRef } from 'react';
import { colors } from './theme';

// Project the top and the two visible faces onto a single canvas. The
// browser only draws the moving band, without animating hundreds of nodes.
function project({ start, duration, angle, scale, lift }, time, size) {
  const t = (time - start) / duration;
  if (t <= 0 || t >= 1) return null;
  const frame = t * (angle.length - 1);
  const i = Math.floor(frame);
  const sample = values => values[i] + (values[i + 1] - values[i]) * (frame - i);
  const radians = sample(angle) * Math.PI / 180;
  const r = size * sample(scale) * .47;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  const tilt = .22 * Math.sin(Math.PI * t);
  const h = r * Math.sqrt(1 - tilt * tilt);
  const a = r * (c + s);
  const b = r * (c - s);
  const y = -h - sample(lift);
  const left = [-a, y + b * tilt];
  const front = [b, y + a * tilt];
  const right = [a, y - b * tilt];
  const back = [-b, y - a * tilt];
  const bottom = point => [point[0], point[1] + 2 * h];
  return [
    [[left, front, right, back], 'rgba(255,255,255,.43)'],
    [[left, front, bottom(front), bottom(left)], 'rgba(13,8,46,' + .32 * s + ')'],
    [[front, right, bottom(right), bottom(front)], 'rgba(13,8,46,' + .38 * c + ')'],
  ];
}

export default function Blocks({ turn, tiles, tracks, size, width, height }) {
  const canvas = useRef(null);
  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    const ratio = Math.min(window.devicePixelRatio, 2);
    ctx.canvas.width = Math.ceil(width * ratio);
    ctx.canvas.height = Math.ceil(height * ratio);
    ctx.scale(ratio, ratio);
    ctx.strokeStyle = colors.ink;
    ctx.lineJoin = 'round';
    const id = turn.addListener(({ value }) => {
      ctx.clearRect(0, 0, width, height);
      const shapes = tracks.map(track => project(track, value, size));
      for (const tile of tiles) {
        const faces = shapes[tile.diagonal];
        if (!faces) continue;
        for (const [points, shade] of faces) {
          ctx.beginPath();
          for (const [x, y] of points) ctx.lineTo(tile.left + size / 2 + x, tile.top + size / 2 + y);
          ctx.closePath();
          ctx.fillStyle = tile.color;
          ctx.fill();
          ctx.fillStyle = shade;
          ctx.fill();
          ctx.stroke();
        }
      }
    });
    return () => turn.removeListener(id);
  }, [turn, tiles, tracks, size, width, height]);
  return <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width, height }} />;
}
