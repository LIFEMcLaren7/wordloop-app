import { toCanvas } from 'html-to-image';

const includeStyleProperties = ('display position top left right bottom width height box-sizing margin padding ' +
  'flex-direction flex-wrap align-items align-self justify-content gap overflow opacity transform z-index ' +
  'background-color background-image background-size background-position background-repeat border border-radius ' +
  'font-family font-size font-weight line-height color letter-spacing text-align white-space object-fit ' +
  'box-shadow text-shadow visibility min-width max-width min-height max-height').split(' ');

export const capture = node => toCanvas(node, {
  includeStyleProperties, pixelRatio: Math.min(2, window.devicePixelRatio),
  stabilizationAttempts: 1, style: { margin: '0' },
});
export const release = () => {};
