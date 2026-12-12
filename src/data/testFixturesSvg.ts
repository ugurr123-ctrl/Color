import { SvgCanvasTemplate } from '../types';

/**
 * Hand-crafted cozy storybook SVG color-by-number & Living Art templates.
 * ViewBox is 400 x 480 (5:6 cozy portrait ratio matching mobile canvas ergonomics).
 */

function createLotusMandalaTemplate(): SvgCanvasTemplate {
  const regions: SvgCanvasTemplate['regions'] = [];
  const cx = 200;
  const cy = 240;

  // Outer halo ring (12 petals)
  for (let i = 0; i < 12; i++) {
    const a0 = (i * 30 - 90) * (Math.PI / 180);
    const aMid = ((i * 30 + 15) - 90) * (Math.PI / 180);
    const a1 = ((i + 1) * 30 - 90) * (Math.PI / 180);
    const rIn = 112;
    const rOut = 166;
    const x0 = +(cx + rIn * Math.cos(a0)).toFixed(1);
    const y0 = +(cy + rIn * Math.sin(a0)).toFixed(1);
    const xTip = +(cx + rOut * Math.cos(aMid)).toFixed(1);
    const yTip = +(cy + rOut * Math.sin(aMid)).toFixed(1);
    const x1 = +(cx + rIn * Math.cos(a1)).toFixed(1);
    const y1 = +(cy + rIn * Math.sin(a1)).toFixed(1);
    const xCtrl1 = +(cx + (rOut - 8) * Math.cos(a0 + 0.12)).toFixed(1);
    const yCtrl1 = +(cy + (rOut - 8) * Math.sin(a0 + 0.12)).toFixed(1);
    const xCtrl2 = +(cx + (rOut - 8) * Math.cos(a1 - 0.12)).toFixed(1);
    const yCtrl2 = +(cy + (rOut - 8) * Math.sin(a1 - 0.12)).toFixed(1);
    const lx = +(cx + 136 * Math.cos(aMid)).toFixed(1);
    const ly = +(cy + 136 * Math.sin(aMid)).toFixed(1);
    regions.push({
      id: `outer-petal-${i}`,
      colorNumber: i % 2 === 0 ? 1 : 2,
      path: `M ${x0} ${y0} Q ${xCtrl1} ${yCtrl1} ${xTip} ${yTip} Q ${xCtrl2} ${yCtrl2} ${x1} ${y1} Z`,
      labelX: lx,
      labelY: ly,
      labelSize: 10,
    });
  }

  // Middle lotus layer (8 petals)
  for (let i = 0; i < 8; i++) {
    const a0 = (i * 45 - 90) * (Math.PI / 180);
    const aMid = ((i * 45 + 22.5) - 90) * (Math.PI / 180);
    const a1 = ((i + 1) * 45 - 90) * (Math.PI / 180);
    const rIn = 62;
    const rOut = 118;
    const x0 = +(cx + rIn * Math.cos(a0)).toFixed(1);
    const y0 = +(cy + rIn * Math.sin(a0)).toFixed(1);
    const xTip = +(cx + rOut * Math.cos(aMid)).toFixed(1);
    const yTip = +(cy + rOut * Math.sin(aMid)).toFixed(1);
    const x1 = +(cx + rIn * Math.cos(a1)).toFixed(1);
    const y1 = +(cy + rIn * Math.sin(a1)).toFixed(1);
    const xCtrl1 = +(cx + (rOut - 4) * Math.cos(a0 + 0.15)).toFixed(1);
    const yCtrl1 = +(cy + (rOut - 4) * Math.sin(a0 + 0.15)).toFixed(1);
    const xCtrl2 = +(cx + (rOut - 4) * Math.cos(a1 - 0.15)).toFixed(1);
    const yCtrl2 = +(cy + (rOut - 4) * Math.sin(a1 - 0.15)).toFixed(1);
    const lx = +(cx + 88 * Math.cos(aMid)).toFixed(1);
    const ly = +(cy + 88 * Math.sin(aMid)).toFixed(1);
    regions.push({
      id: `mid-petal-${i}`,
      colorNumber: i % 2 === 0 ? 3 : 4,
      path: `M ${x0} ${y0} Q ${xCtrl1} ${yCtrl1} ${xTip} ${yTip} Q ${xCtrl2} ${yCtrl2} ${x1} ${y1} Z`,
      labelX: lx,
      labelY: ly,
      labelSize: 10,
    });
  }

  // Inner petals (6 petals)
  for (let i = 0; i < 6; i++) {
    const a0 = (i * 60 - 90) * (Math.PI / 180);
    const aMid = ((i * 60 + 30) - 90) * (Math.PI / 180);
    const a1 = ((i + 1) * 60 - 90) * (Math.PI / 180);
    const rIn = 26;
    const rOut = 66;
    const x0 = +(cx + rIn * Math.cos(a0)).toFixed(1);
    const y0 = +(cy + rIn * Math.sin(a0)).toFixed(1);
    const xTip = +(cx + rOut * Math.cos(aMid)).toFixed(1);
    const yTip = +(cy + rOut * Math.sin(aMid)).toFixed(1);
    const x1 = +(cx + rIn * Math.cos(a1)).toFixed(1);
    const y1 = +(cy + rIn * Math.sin(a1)).toFixed(1);
    const lx = +(cx + 37 * Math.cos(aMid)).toFixed(1);
    const ly = +(cy + 37 * Math.sin(aMid)).toFixed(1);
    regions.push({
      id: `inner-petal-${i}`,
      colorNumber: 5,
      path: `M ${x0} ${y0} Q ${xTip} ${yTip} ${x1} ${y1} Z`,
      labelX: lx,
      labelY: ly,
      labelSize: 9,
    });
  }

  // Center jewel
  regions.push({
    id: 'mandala-core',
    colorNumber: 6,
    path: `M ${cx} ${cy - 26} A 26 26 0 1 1 ${cx - 0.1} ${cy - 26} Z`,
    labelX: cx,
    labelY: cy + 3,
    labelSize: 11,
  });

  // Four corner botanical leaves
  const corners = [
    { id: 'leaf-tl', x: 52, y: 74, d: 'M 40 96 Q 38 52 80 48 Q 76 92 40 96 Z' },
    { id: 'leaf-tr', x: 348, y: 74, d: 'M 360 96 Q 362 52 320 48 Q 324 92 360 96 Z' },
    { id: 'leaf-bl', x: 52, y: 406, d: 'M 40 384 Q 38 428 80 432 Q 76 388 40 384 Z' },
    { id: 'leaf-br', x: 348, y: 406, d: 'M 360 384 Q 362 428 320 432 Q 324 388 360 384 Z' },
  ];
  corners.forEach((c) => {
    regions.push({
      id: c.id,
      colorNumber: 4,
      path: c.d,
      labelX: c.x + (c.x < 200 ? 6 : -6),
      labelY: c.y,
      labelSize: 9,
    });
  });

  return {
    id: 'lotus-mandala',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#C7BCD9', name: 'Soft Lavender' },
      { number: 2, hex: '#F2C1AF', name: 'Warm Peach' },
      { number: 3, hex: '#8C65B5', name: 'Royal Plum' },
      { number: 4, hex: '#B5C9B2', name: 'Sage Leaf' },
      { number: 5, hex: '#F7DFB7', name: 'Honey Cream' },
      { number: 6, hex: '#E69F8C', name: 'Rose Terracotta' },
    ],
    regions,
    ambientParticles: [
      { id: 'mp1', type: 'star', x: 86, y: 118, size: 7, color: '#F5CB78', delay: 0 },
      { id: 'mp2', type: 'star', x: 318, y: 114, size: 6, color: '#C7BCD9', delay: 0.9 },
      { id: 'mp3', type: 'firefly', x: 74, y: 342, size: 6, color: '#B5C9B2', delay: 1.4 },
      { id: 'mp4', type: 'firefly', x: 326, y: 356, size: 7, color: '#F2C1AF', delay: 0.4 },
    ],
  };
}

export const SVG_TEMPLATES: Record<string, SvgCanvasTemplate> = {
  /**
   * Iconic Reference Artwork: Peaceful Girl with Stacked Kittens & Tea Cup
   */
  'tea-purrs': {
    id: 'tea-purrs',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#C7BCD9', name: 'Lavender Sweater' },
      { number: 2, hex: '#F4D4BC', name: 'Warm Skin' },
      { number: 3, hex: '#D88D56', name: 'Cinnamon Hair' },
      { number: 4, hex: '#F2C1AF', name: 'Peach Blossom' },
      { number: 5, hex: '#B5C9B2', name: 'Sage Meadow' },
      { number: 6, hex: '#F7D98C', name: 'Moonlight Gold' },
      { number: 7, hex: '#E8A587', name: 'Ginger Fur' },
      { number: 8, hex: '#8C65B5', name: 'Plum Dusk' },
    ],
    regions: [
      // Soft halo backdrop
      {
        id: 'halo-bg',
        colorNumber: 4,
        path: 'M 200 58 C 304 58 358 148 358 258 C 358 356 292 436 200 436 C 108 436 42 356 42 258 C 42 148 96 58 200 58 Z',
        labelX: 88,
        labelY: 162,
        labelSize: 11,
      },
      // Crescent moon top-right
      {
        id: 'moon-crescent',
        colorNumber: 6,
        path: 'M 328 84 A 24 24 0 1 0 344 126 A 18 18 0 1 1 328 84 Z',
        labelX: 314,
        labelY: 116,
        labelSize: 9,
      },
      // Floating heart left
      {
        id: 'heart-left',
        colorNumber: 4,
        path: 'M 86 108 C 86 96 70 96 70 108 C 70 120 86 128 86 132 C 86 128 102 120 102 108 C 102 96 86 96 86 108 Z',
        labelX: 86,
        labelY: 114,
        labelSize: 9,
      },
      // Floating lavender emblem left
      {
        id: 'paw-badge-right',
        colorNumber: 8,
        path: 'M 334 190 A 18 18 0 1 1 333.9 190 Z',
        labelX: 334,
        labelY: 211,
        labelSize: 9,
      },
      // Top cat body (cat 1)
      {
        id: 'cat-top',
        colorNumber: 7,
        path: 'M 164 114 L 158 84 L 182 98 Q 200 94 218 98 L 242 84 L 236 114 Q 248 134 236 150 Q 200 156 164 150 Q 152 134 164 114 Z',
        labelX: 200,
        labelY: 126,
        labelSize: 11,
      },
      // Middle-left cat (cat 2)
      {
        id: 'cat-mid-left',
        colorNumber: 6,
        path: 'M 128 164 L 124 140 L 146 152 Q 164 148 180 154 L 194 142 L 192 166 Q 198 184 184 194 Q 154 198 130 192 Q 118 180 128 164 Z',
        labelX: 158,
        labelY: 175,
        labelSize: 10,
      },
      // Middle-right cat (cat 3)
      {
        id: 'cat-mid-right',
        colorNumber: 1,
        path: 'M 208 164 L 206 142 L 222 154 Q 238 148 256 152 L 274 140 L 270 166 Q 280 182 268 194 Q 238 198 212 192 Q 202 180 208 164 Z',
        labelX: 242,
        labelY: 175,
        labelSize: 10,
      },
      // Girl hair buns & crown
      {
        id: 'hair-left-bun',
        colorNumber: 3,
        path: 'M 128 212 A 22 22 0 1 1 127.9 212 Z',
        labelX: 128,
        labelY: 237,
        labelSize: 10,
      },
      {
        id: 'hair-right-bun',
        colorNumber: 3,
        path: 'M 272 212 A 22 22 0 1 1 271.9 212 Z',
        labelX: 272,
        labelY: 237,
        labelSize: 10,
      },
      {
        id: 'hair-top',
        colorNumber: 3,
        path: 'M 136 244 C 134 198 166 184 200 184 C 234 184 266 198 264 244 C 254 222 232 214 200 214 C 168 214 146 222 136 244 Z',
        labelX: 200,
        labelY: 203,
        labelSize: 10,
      },
      // Girl face
      {
        id: 'girl-face',
        colorNumber: 2,
        path: 'M 142 236 C 142 206 258 206 258 236 C 258 278 232 296 200 296 C 168 296 142 278 142 236 Z',
        labelX: 200,
        labelY: 256,
        labelSize: 11,
      },
      // Girl lavender sweater torso
      {
        id: 'sweater-torso',
        colorNumber: 1,
        path: 'M 146 294 Q 200 306 254 294 L 278 366 Q 200 384 122 366 Z',
        labelX: 244,
        labelY: 326,
        labelSize: 11,
      },
      // Left & right sleeves
      {
        id: 'sleeve-left',
        colorNumber: 1,
        path: 'M 146 294 Q 112 316 116 356 L 166 350 L 166 322 Z',
        labelX: 136,
        labelY: 335,
        labelSize: 10,
      },
      {
        id: 'sleeve-right',
        colorNumber: 1,
        path: 'M 254 294 Q 288 316 284 356 L 234 350 L 234 322 Z',
        labelX: 264,
        labelY: 335,
        labelSize: 10,
      },
      // Cozy tea mug
      {
        id: 'tea-mug',
        colorNumber: 6,
        path: 'M 172 318 L 228 318 L 222 368 Q 200 374 178 368 Z',
        labelX: 200,
        labelY: 346,
        labelSize: 11,
      },
      // Hands holding mug
      {
        id: 'hand-left',
        colorNumber: 2,
        path: 'M 160 330 Q 178 326 178 346 Q 178 360 162 356 Q 154 344 160 330 Z',
        labelX: 168,
        labelY: 346,
        labelSize: 9,
      },
      {
        id: 'hand-right',
        colorNumber: 2,
        path: 'M 240 330 Q 222 326 222 346 Q 222 360 238 356 Q 246 344 240 330 Z',
        labelX: 232,
        labelY: 346,
        labelSize: 9,
      },
      // Crossed legs (pants)
      {
        id: 'leg-left',
        colorNumber: 4,
        path: 'M 122 366 Q 82 374 96 410 Q 134 428 196 418 L 196 376 Z',
        labelX: 136,
        labelY: 398,
        labelSize: 11,
      },
      {
        id: 'leg-right',
        colorNumber: 4,
        path: 'M 278 366 Q 318 374 304 410 Q 266 428 204 418 L 204 376 Z',
        labelX: 264,
        labelY: 398,
        labelSize: 11,
      },
      // Cozy socks
      {
        id: 'socks-center',
        colorNumber: 7,
        path: 'M 164 416 Q 200 434 236 416 Q 220 402 200 406 Q 180 402 164 416 Z',
        labelX: 200,
        labelY: 420,
        labelSize: 9,
      },
      // Left lavender flowers & sage stems
      {
        id: 'left-botanical-1',
        colorNumber: 5,
        path: 'M 54 370 Q 42 332 64 316 Q 76 346 68 376 Z',
        labelX: 59,
        labelY: 348,
        labelSize: 9,
      },
      {
        id: 'left-flower',
        colorNumber: 8,
        path: 'M 64 292 A 16 16 0 1 1 63.9 292 Z',
        labelX: 64,
        labelY: 312,
        labelSize: 9,
      },
      // Right flowers & leaves
      {
        id: 'right-botanical-1',
        colorNumber: 5,
        path: 'M 346 370 Q 358 332 336 316 Q 324 346 332 376 Z',
        labelX: 341,
        labelY: 348,
        labelSize: 9,
      },
      {
        id: 'right-flower',
        colorNumber: 8,
        path: 'M 332 290 A 18 18 0 1 1 331.9 290 Z',
        labelX: 332,
        labelY: 311,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      // Closed peaceful eyes & smile on girl
      'M 168 250 Q 178 260 188 250',
      'M 212 250 Q 222 260 232 250',
      'M 192 272 Q 200 280 208 272',
      // Top cat eyes & whiskers
      'M 184 122 Q 190 126 194 122',
      'M 206 122 Q 212 126 216 122',
      'M 197 130 Q 200 134 203 130',
      // Mid-left cat sleepy eyes
      'M 146 172 Q 152 176 156 172',
      'M 164 172 Q 170 176 174 172',
      // Mid-right cat sleepy eyes
      'M 226 172 Q 232 176 236 172',
      'M 244 172 Q 250 176 254 172',
    ],
    ambientParticles: [
      { id: 'tp-steam-1', type: 'steam', x: 192, y: 312, size: 12, color: '#8C65B5', delay: 0 },
      { id: 'tp-steam-2', type: 'steam', x: 208, y: 310, size: 10, color: '#C7BCD9', delay: 1.1 },
      { id: 'tp-star-1', type: 'star', x: 302, y: 92, size: 7, color: '#F5CB78', delay: 0.3 },
      { id: 'tp-star-2', type: 'star', x: 104, y: 88, size: 6, color: '#F2C1AF', delay: 1.3 },
      { id: 'tp-ff-1', type: 'firefly', x: 82, y: 264, size: 6, color: '#B5C9B2', delay: 0.8 },
      { id: 'tp-ff-2', type: 'firefly', x: 320, y: 266, size: 6, color: '#F5CB78', delay: 1.7 },
    ],
  },

  /**
   * Wisteria Storybook Cottage (Living Art / Classic)
   */
  'wisteria-cottage': {
    id: 'wisteria-cottage',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#4B4E73', name: 'Twilight Sky' },
      { number: 2, hex: '#8C65B5', name: 'Wisteria Roof' },
      { number: 3, hex: '#C7BCD9', name: 'Lavender Blooms' },
      { number: 4, hex: '#F4DFC6', name: 'Warm Plaster' },
      { number: 5, hex: '#F7CE76', name: 'Lantern Glow' },
      { number: 6, hex: '#B5C9B2', name: 'Garden Sage' },
      { number: 7, hex: '#90B2C7', name: 'Moonlit Pond' },
      { number: 8, hex: '#D89B7C', name: 'Timber Door' },
    ],
    regions: [
      // Twilight arched sky
      {
        id: 'sky-arch',
        colorNumber: 1,
        path: 'M 40 270 L 40 160 A 160 120 0 0 1 360 160 L 360 270 Z',
        labelX: 112,
        labelY: 112,
        labelSize: 11,
      },
      // Crescent moon
      {
        id: 'cottage-moon',
        colorNumber: 5,
        path: 'M 294 84 A 24 24 0 1 0 310 126 A 18 18 0 1 1 294 84 Z',
        labelX: 280,
        labelY: 116,
        labelSize: 9,
      },
      // Background sage hills
      {
        id: 'hill-left',
        colorNumber: 6,
        path: 'M 40 250 Q 100 206 168 256 L 168 310 L 40 310 Z',
        labelX: 78,
        labelY: 266,
        labelSize: 10,
      },
      {
        id: 'hill-right',
        colorNumber: 6,
        path: 'M 236 254 Q 308 210 360 250 L 360 310 L 236 310 Z',
        labelX: 322,
        labelY: 268,
        labelSize: 10,
      },
      // Chimney
      {
        id: 'chimney',
        colorNumber: 8,
        path: 'M 254 128 L 284 128 L 284 196 L 254 196 Z',
        labelX: 269,
        labelY: 162,
        labelSize: 10,
      },
      // Cottage roof
      {
        id: 'roof-main',
        colorNumber: 2,
        path: 'M 90 226 L 200 132 L 310 226 L 292 238 L 200 162 L 108 238 Z',
        labelX: 200,
        labelY: 149,
        labelSize: 11,
      },
      // Roof wisteria cascade left
      {
        id: 'wisteria-left',
        colorNumber: 3,
        path: 'M 106 218 Q 134 196 158 216 Q 152 254 134 264 Q 112 252 106 218 Z',
        labelX: 132,
        labelY: 236,
        labelSize: 10,
      },
      // Roof wisteria cascade right
      {
        id: 'wisteria-right',
        colorNumber: 3,
        path: 'M 244 214 Q 272 194 298 220 Q 290 258 268 266 Q 248 250 244 214 Z',
        labelX: 270,
        labelY: 236,
        labelSize: 10,
      },
      // Cottage front wall
      {
        id: 'cottage-wall',
        colorNumber: 4,
        path: 'M 118 232 L 200 164 L 282 232 L 282 340 L 118 340 Z',
        labelX: 200,
        labelY: 232,
        labelSize: 11,
      },
      // Arched door
      {
        id: 'cottage-door',
        colorNumber: 8,
        path: 'M 174 340 L 174 282 A 26 26 0 0 1 226 282 L 226 340 Z',
        labelX: 200,
        labelY: 312,
        labelSize: 11,
      },
      // Glowing windows
      {
        id: 'win-left',
        colorNumber: 5,
        path: 'M 134 268 L 162 268 L 162 304 L 134 304 Z',
        labelX: 148,
        labelY: 290,
        labelSize: 10,
      },
      {
        id: 'win-right',
        colorNumber: 5,
        path: 'M 238 268 L 266 268 L 266 304 L 238 304 Z',
        labelX: 252,
        labelY: 290,
        labelSize: 10,
      },
      {
        id: 'win-attic',
        colorNumber: 5,
        path: 'M 186 206 A 14 14 0 1 1 185.9 206 Z',
        labelX: 186,
        labelY: 223,
        labelSize: 9,
      },
      // Mossy meadow ground
      {
        id: 'meadow-ground',
        colorNumber: 6,
        path: 'M 40 310 L 360 310 L 360 384 Q 200 364 40 384 Z',
        labelX: 98,
        labelY: 354,
        labelSize: 11,
      },
      // Stepping path
      {
        id: 'garden-path',
        colorNumber: 4,
        path: 'M 178 340 L 222 340 L 244 382 L 156 382 Z',
        labelX: 200,
        labelY: 366,
        labelSize: 10,
      },
      // Moonlit pond foreground
      {
        id: 'lily-pond',
        colorNumber: 7,
        path: 'M 40 384 Q 200 364 360 384 L 360 440 L 40 440 Z',
        labelX: 200,
        labelY: 416,
        labelSize: 11,
      },
      // Lily pads & blossoms
      {
        id: 'lily-left',
        colorNumber: 3,
        path: 'M 94 404 Q 112 392 130 404 Q 112 418 94 404 Z',
        labelX: 112,
        labelY: 408,
        labelSize: 9,
      },
      {
        id: 'lily-right',
        colorNumber: 3,
        path: 'M 272 408 Q 290 396 308 408 Q 290 422 272 408 Z',
        labelX: 290,
        labelY: 412,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      'M 148 268 L 148 304',
      'M 134 286 L 162 286',
      'M 252 268 L 252 304',
      'M 238 286 L 266 286',
    ],
    ambientParticles: [
      { id: 'wc-s1', type: 'star', x: 118, y: 84, size: 7, color: '#F7CE76', delay: 0 },
      { id: 'wc-s2', type: 'star', x: 186, y: 66, size: 6, color: '#FFF8E7', delay: 0.7 },
      { id: 'wc-s3', type: 'star', x: 244, y: 78, size: 5, color: '#C7BCD9', delay: 1.4 },
      { id: 'wc-st1', type: 'steam', x: 269, y: 122, size: 12, color: '#E2DDF0', delay: 0.2 },
      { id: 'wc-ff1', type: 'firefly', x: 96, y: 332, size: 6, color: '#F7CE76', delay: 0.5 },
      { id: 'wc-ff2', type: 'firefly', x: 304, y: 340, size: 7, color: '#F7CE76', delay: 1.2 },
    ],
    livingAnimations: {
      regionAnimations: [
        {
          id: 'wc-wist-l',
          regionIds: ['wisteria-left'],
          effect: 'leaf-sway',
          originX: 132,
          originY: 210,
          duration: 4.8,
        },
        {
          id: 'wc-wist-r',
          regionIds: ['wisteria-right'],
          effect: 'leaf-sway',
          originX: 270,
          originY: 210,
          duration: 5.2,
          delay: 0.7,
        },
      ],
      layers: [
        {
          id: 'wc-clouds',
          type: 'clouds',
          clipRegionId: 'sky-arch',
          bounds: { x: 40, y: 50, width: 320, height: 150 },
          count: 3,
          color: '#E5DFF2',
          opacity: 0.26,
        },
        {
          id: 'wc-stars',
          type: 'stars',
          clipRegionId: 'sky-arch',
          items: [
            { x: 108, y: 92, size: 7, color: '#F7CE76', delay: 0 },
            { x: 176, y: 68, size: 6, color: '#FFF8E7', delay: 0.6 },
            { x: 234, y: 82, size: 5.5, color: '#DFD6EC', delay: 1.2 },
            { x: 318, y: 146, size: 5, color: '#F7CE76', delay: 1.8 },
          ],
        },
        {
          id: 'wc-candles',
          type: 'candles',
          items: [
            { x: 148, y: 292, scale: 0.65, glowRadius: 24, color: '#F7CE76', delay: 0.1 },
            { x: 252, y: 292, scale: 0.65, glowRadius: 24, color: '#F7CE76', delay: 0.6 },
          ],
        },
        {
          id: 'wc-butterflies',
          type: 'butterflies',
          items: [
            {
              x: 92,
              y: 332,
              scale: 0.72,
              wingColor: '#F7CE76',
              accentColor: '#FFFDF9',
              pathType: 'drift',
              duration: 9,
              delay: 0.4,
            },
          ],
        },
      ],
    },
  },

  /**
   * Moonlit Window Nap (Daily Featured Interactive Canvas)
   */
  'moonlit-nap': {
    id: 'moonlit-nap',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#4B5074', name: 'Night Sky' },
      { number: 2, hex: '#F7D78B', name: 'Moon Glow' },
      { number: 3, hex: '#C7BCD9', name: 'Lavender Cushion' },
      { number: 4, hex: '#E69B6C', name: 'Ginger Fur' },
      { number: 5, hex: '#FAF0E4', name: 'Cream Fur' },
      { number: 6, hex: '#B5C9B2', name: 'Sage Plant' },
      { number: 7, hex: '#D3A685', name: 'Warm Wood' },
      { number: 8, hex: '#F2C1AF', name: 'Curtain Peach' },
    ],
    regions: [
      // Window night sky
      {
        id: 'win-sky',
        colorNumber: 1,
        path: 'M 96 64 L 304 64 L 304 252 L 96 252 Z',
        labelX: 152,
        labelY: 136,
        labelSize: 11,
      },
      // Crescent moon in window
      {
        id: 'win-moon',
        colorNumber: 2,
        path: 'M 244 96 A 26 26 0 1 0 262 140 A 19 19 0 1 1 244 96 Z',
        labelX: 227,
        labelY: 128,
        labelSize: 9,
      },
      // Left curtain
      {
        id: 'curtain-left',
        colorNumber: 8,
        path: 'M 40 52 L 106 52 Q 112 162 84 268 L 40 268 Z',
        labelX: 68,
        labelY: 160,
        labelSize: 11,
      },
      // Right curtain
      {
        id: 'curtain-right',
        colorNumber: 8,
        path: 'M 294 52 L 360 52 L 360 268 L 316 268 Q 288 162 294 52 Z',
        labelX: 332,
        labelY: 160,
        labelSize: 11,
      },
      // Window sill
      {
        id: 'window-sill',
        colorNumber: 7,
        path: 'M 40 252 L 360 252 L 360 284 L 40 284 Z',
        labelX: 200,
        labelY: 272,
        labelSize: 10,
      },
      // Cozy quilt bed
      {
        id: 'bed-cushion',
        colorNumber: 3,
        path: 'M 54 328 Q 200 294 346 328 L 356 426 Q 200 444 44 426 Z',
        labelX: 102,
        labelY: 392,
        labelSize: 11,
      },
      // Quilt accent band
      {
        id: 'bed-stripe',
        colorNumber: 8,
        path: 'M 50 388 Q 200 404 350 388 L 354 416 Q 200 434 46 416 Z',
        labelX: 200,
        labelY: 414,
        labelSize: 10,
      },
      // Sleeping ginger cat body
      {
        id: 'cat-body',
        colorNumber: 4,
        path: 'M 148 318 C 166 276 264 274 282 320 C 292 346 276 376 232 378 C 174 380 136 356 148 318 Z',
        labelX: 226,
        labelY: 326,
        labelSize: 11,
      },
      // Cat cream belly & paws
      {
        id: 'cat-belly',
        colorNumber: 5,
        path: 'M 164 348 Q 206 334 246 354 Q 232 378 188 376 Q 160 370 164 348 Z',
        labelX: 204,
        labelY: 363,
        labelSize: 10,
      },
      // Cat head
      {
        id: 'cat-head',
        colorNumber: 5,
        path: 'M 122 332 L 116 300 L 142 312 Q 162 308 176 322 L 184 300 L 188 332 Q 192 362 156 364 Q 118 364 122 332 Z',
        labelX: 154,
        labelY: 342,
        labelSize: 10,
      },
      // Cat ginger ear patch
      {
        id: 'cat-ear-patch',
        colorNumber: 4,
        path: 'M 120 318 L 118 302 L 140 314 Q 134 326 120 318 Z',
        labelX: 127,
        labelY: 315,
        labelSize: 8,
      },
      // Glowing lantern left
      {
        id: 'lantern-glass',
        colorNumber: 2,
        path: 'M 66 272 L 104 272 L 110 326 L 60 326 Z',
        labelX: 85,
        labelY: 304,
        labelSize: 10,
      },
      {
        id: 'lantern-cap',
        colorNumber: 7,
        path: 'M 62 272 L 85 248 L 108 272 Z',
        labelX: 85,
        labelY: 266,
        labelSize: 9,
      },
      // Potted sage plant right
      {
        id: 'plant-pot',
        colorNumber: 7,
        path: 'M 296 290 L 344 290 L 336 336 L 304 336 Z',
        labelX: 320,
        labelY: 317,
        labelSize: 10,
      },
      {
        id: 'plant-leaves-1',
        colorNumber: 6,
        path: 'M 318 290 Q 282 256 298 222 Q 326 244 322 290 Z',
        labelX: 304,
        labelY: 256,
        labelSize: 9,
      },
      {
        id: 'plant-leaves-2',
        colorNumber: 6,
        path: 'M 322 290 Q 334 236 356 232 Q 354 272 326 290 Z',
        labelX: 341,
        labelY: 262,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      'M 200 64 L 200 252',
      'M 96 158 L 304 158',
      'M 136 340 Q 144 346 150 340',
      'M 160 340 Q 168 346 174 340',
    ],
    ambientParticles: [
      { id: 'mn-s1', type: 'star', x: 136, y: 104, size: 7, color: '#F7D78B', delay: 0 },
      { id: 'mn-s2', type: 'star', x: 176, y: 132, size: 5, color: '#FFF8E7', delay: 0.8 },
      { id: 'mn-s3', type: 'star', x: 274, y: 184, size: 6, color: '#C7BCD9', delay: 1.5 },
      { id: 'mn-g1', type: 'glow', x: 85, y: 298, size: 22, color: '#F7D78B', delay: 0.4 },
    ],
    livingAnimations: {
      regionAnimations: [
        {
          id: 'mn-cat-breathe',
          regionIds: ['cat-body', 'cat-belly'],
          effect: 'breathing',
          originX: 215,
          originY: 376,
          duration: 4.2,
        },
        {
          id: 'mn-plant-sway',
          regionIds: ['plant-leaves-1', 'plant-leaves-2'],
          effect: 'leaf-sway',
          originX: 320,
          originY: 290,
          duration: 4.8,
          delay: 0.4,
        },
      ],
      layers: [
        {
          id: 'mn-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          clipRegionId: 'win-sky',
          bounds: { x: 96, y: 66, width: 208, height: 150 },
          count: 3,
          color: '#DFDCF0',
          opacity: 0.25,
        },
        {
          id: 'mn-rain',
          type: 'rain',
          placement: 'behind-outlines',
          clipRegionId: 'win-sky',
          bounds: { x: 96, y: 64, width: 208, height: 188 },
          density: 24,
          color: '#D5E5F5',
          slant: 6,
        },
        {
          id: 'mn-stars',
          type: 'stars',
          placement: 'front',
          clipRegionId: 'win-sky',
          items: [
            { x: 132, y: 98, size: 6.5, color: '#F7D78B', delay: 0 },
            { x: 174, y: 124, size: 5, color: '#FFF8E7', delay: 0.7 },
            { x: 272, y: 184, size: 5.5, color: '#C7BCD9', delay: 1.4 },
            { x: 146, y: 196, size: 4.5, color: '#FFF8E7', delay: 2.0 },
          ],
        },
        {
          id: 'mn-lantern-candle',
          type: 'candles',
          placement: 'front',
          items: [
            { x: 85, y: 300, scale: 1.05, glowRadius: 34, color: '#F7B955', delay: 0.2 },
          ],
        },
        {
          id: 'mn-sleep-z',
          type: 'sleep-motes',
          placement: 'front',
          x: 162,
          y: 294,
          color: '#8C65B5',
        },
      ],
    },
  },

  /**
   * Lavender Lotus Mandala
   */
  'lotus-mandala': createLotusMandalaTemplate(),

  /**
   * Minimal Crescent Arches (Art Color / Minimal)
   */
  'minimal-arches': {
    id: 'minimal-arches',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#F2C1AF', name: 'Soft Peach' },
      { number: 2, hex: '#C7BCD9', name: 'Mist Lavender' },
      { number: 3, hex: '#B5C9B2', name: 'Botanical Sage' },
      { number: 4, hex: '#8C65B5', name: 'Twilight Plum' },
      { number: 5, hex: '#F6DFB7', name: 'Warm Sun' },
      { number: 6, hex: '#E3D5C5', name: 'Sandstone' },
    ],
    regions: [
      // Outer arch backdrop
      {
        id: 'outer-arch',
        colorNumber: 6,
        path: 'M 64 420 L 64 190 A 136 136 0 0 1 336 190 L 336 420 Z',
        labelX: 112,
        labelY: 136,
        labelSize: 11,
      },
      // Inner twilight arch
      {
        id: 'inner-arch',
        colorNumber: 2,
        path: 'M 110 420 L 110 210 A 90 90 0 0 1 290 210 L 290 420 Z',
        labelX: 152,
        labelY: 184,
        labelSize: 11,
      },
      // Sun disc
      {
        id: 'sun-circle',
        colorNumber: 5,
        path: 'M 200 156 A 42 42 0 1 1 199.9 156 Z',
        labelX: 200,
        labelY: 202,
        labelSize: 11,
      },
      // Distant dune
      {
        id: 'dune-back',
        colorNumber: 1,
        path: 'M 110 318 Q 200 264 290 318 L 290 420 L 110 420 Z',
        labelX: 200,
        labelY: 318,
        labelSize: 11,
      },
      // Foreground hill left
      {
        id: 'hill-sage-l',
        colorNumber: 3,
        path: 'M 64 356 Q 154 320 226 420 L 64 420 Z',
        labelX: 126,
        labelY: 386,
        labelSize: 11,
      },
      // Foreground hill right
      {
        id: 'hill-plum-r',
        colorNumber: 4,
        path: 'M 184 420 Q 260 338 336 364 L 336 420 Z',
        labelX: 274,
        labelY: 394,
        labelSize: 11,
      },
      // Botanical leaf accent left
      {
        id: 'minimal-leaf-1',
        colorNumber: 3,
        path: 'M 72 280 Q 112 252 126 286 Q 94 304 72 280 Z',
        labelX: 98,
        labelY: 282,
        labelSize: 9,
      },
      // Botanical leaf accent right
      {
        id: 'minimal-leaf-2',
        colorNumber: 1,
        path: 'M 328 268 Q 288 242 276 276 Q 308 292 328 268 Z',
        labelX: 302,
        labelY: 272,
        labelSize: 9,
      },
    ],
    ambientParticles: [
      { id: 'ma-s1', type: 'star', x: 266, y: 120, size: 7, color: '#F6DFB7', delay: 0.2 },
      { id: 'ma-s2', type: 'firefly', x: 130, y: 248, size: 6, color: '#B5C9B2', delay: 1.1 },
    ],
  },

  /**
   * Peach Poppy Meadow (Flowers / Nature / Art Color)
   */
  'meadow-blooms': {
    id: 'meadow-blooms',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#F2C1AF', name: 'Peach Petal' },
      { number: 2, hex: '#E79680', name: 'Coral Blush' },
      { number: 3, hex: '#C7BCD9', name: 'Lavender Bud' },
      { number: 4, hex: '#8C65B5', name: 'Deep Violet' },
      { number: 5, hex: '#B5C9B2', name: 'Sage Foliage' },
      { number: 6, hex: '#F5D284', name: 'Pollen Gold' },
    ],
    regions: [
      // Soft meadow hill
      {
        id: 'meadow-base',
        colorNumber: 5,
        path: 'M 40 374 Q 200 326 360 374 L 360 440 L 40 440 Z',
        labelX: 200,
        labelY: 406,
        labelSize: 11,
      },
      // Main center poppy petals (5 petals)
      {
        id: 'poppy-p1',
        colorNumber: 1,
        path: 'M 200 198 C 164 136 236 136 200 198 Z',
        labelX: 200,
        labelY: 164,
        labelSize: 10,
      },
      {
        id: 'poppy-p2',
        colorNumber: 2,
        path: 'M 200 198 C 266 154 274 226 200 198 Z',
        labelX: 240,
        labelY: 192,
        labelSize: 10,
      },
      {
        id: 'poppy-p3',
        colorNumber: 1,
        path: 'M 200 198 C 262 246 206 286 200 198 Z',
        labelX: 224,
        labelY: 238,
        labelSize: 10,
      },
      {
        id: 'poppy-p4',
        colorNumber: 2,
        path: 'M 200 198 C 194 286 138 246 200 198 Z',
        labelX: 176,
        labelY: 238,
        labelSize: 10,
      },
      {
        id: 'poppy-p5',
        colorNumber: 1,
        path: 'M 200 198 C 126 226 134 154 200 198 Z',
        labelX: 160,
        labelY: 192,
        labelSize: 10,
      },
      // Poppy center
      {
        id: 'poppy-center',
        colorNumber: 6,
        path: 'M 200 178 A 20 20 0 1 1 199.9 178 Z',
        labelX: 200,
        labelY: 202,
        labelSize: 10,
      },
      // Left lavender bloom
      {
        id: 'lav-l1',
        colorNumber: 3,
        path: 'M 102 224 C 76 176 128 176 102 224 Z',
        labelX: 102,
        labelY: 198,
        labelSize: 9,
      },
      {
        id: 'lav-l2',
        colorNumber: 4,
        path: 'M 102 256 C 68 220 136 220 102 256 Z',
        labelX: 102,
        labelY: 236,
        labelSize: 9,
      },
      // Right lavender bloom
      {
        id: 'lav-r1',
        colorNumber: 3,
        path: 'M 298 224 C 272 176 324 176 298 224 Z',
        labelX: 298,
        labelY: 198,
        labelSize: 9,
      },
      {
        id: 'lav-r2',
        colorNumber: 4,
        path: 'M 298 256 C 264 220 332 220 298 256 Z',
        labelX: 298,
        labelY: 236,
        labelSize: 9,
      },
      // Sage leaves left & right
      {
        id: 'leaf-mid-l',
        colorNumber: 5,
        path: 'M 196 340 Q 134 316 126 276 Q 178 286 196 340 Z',
        labelX: 158,
        labelY: 306,
        labelSize: 10,
      },
      {
        id: 'leaf-mid-r',
        colorNumber: 5,
        path: 'M 204 340 Q 266 316 274 276 Q 222 286 204 340 Z',
        labelX: 242,
        labelY: 306,
        labelSize: 10,
      },
      // Sun orb above
      {
        id: 'meadow-sun',
        colorNumber: 6,
        path: 'M 200 66 A 26 26 0 1 1 199.9 66 Z',
        labelX: 200,
        labelY: 96,
        labelSize: 10,
      },
    ],
    decorativeStrokes: [
      'M 200 220 L 200 364',
      'M 102 256 Q 108 310 132 362',
      'M 298 256 Q 292 310 268 362',
    ],
    ambientParticles: [
      { id: 'mb-1', type: 'petal', x: 142, y: 120, size: 7, color: '#F2C1AF', delay: 0.1 },
      { id: 'mb-2', type: 'petal', x: 264, y: 132, size: 7, color: '#C7BCD9', delay: 1.0 },
      { id: 'mb-3', type: 'firefly', x: 84, y: 302, size: 6, color: '#F5D284', delay: 0.6 },
    ],
  },

  /**
   * Lo-Fi Twilight Portrait (Anime / Romance / Seasonal)
   */
  'sakura-headphones': {
    id: 'sakura-headphones',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#C7BCD9', name: 'Dream Lavender' },
      { number: 2, hex: '#8C65B5', name: 'Headphone Plum' },
      { number: 3, hex: '#6E554B', name: 'Warm Chestnut' },
      { number: 4, hex: '#F5D6C0', name: 'Soft Peach Skin' },
      { number: 5, hex: '#F2C1AF', name: 'Blush Jacket' },
      { number: 6, hex: '#B5C9B2', name: 'Sage Scarf' },
      { number: 7, hex: '#F7D78C', name: 'Starlight' },
    ],
    regions: [
      // Pastel backdrop circle
      {
        id: 'portrait-halo',
        colorNumber: 1,
        path: 'M 200 66 A 148 148 0 1 1 199.9 66 Z',
        labelX: 112,
        labelY: 132,
        labelSize: 11,
      },
      // Hair back
      {
        id: 'anime-hair-back',
        colorNumber: 3,
        path: 'M 116 206 C 110 116 290 116 284 206 L 298 332 Q 200 356 102 332 Z',
        labelX: 130,
        labelY: 280,
        labelSize: 10,
      },
      // Headphone band
      {
        id: 'hp-band',
        colorNumber: 2,
        path: 'M 118 206 C 118 106 282 106 282 206 L 266 206 C 266 128 134 128 134 206 Z',
        labelX: 200,
        labelY: 139,
        labelSize: 10,
      },
      // Face
      {
        id: 'anime-face',
        colorNumber: 4,
        path: 'M 142 198 C 142 154 258 154 258 198 C 258 260 226 284 200 284 C 174 284 142 260 142 198 Z',
        labelX: 200,
        labelY: 238,
        labelSize: 11,
      },
      // Bangs
      {
        id: 'anime-bangs',
        colorNumber: 3,
        path: 'M 138 204 C 144 150 256 150 262 204 L 240 184 L 222 208 L 198 182 L 174 208 L 158 184 Z',
        labelX: 200,
        labelY: 170,
        labelSize: 10,
      },
      // Left headphone cup
      {
        id: 'hp-left',
        colorNumber: 2,
        path: 'M 110 202 Q 110 184 134 184 L 142 184 L 142 252 L 134 252 Q 110 252 110 234 Z',
        labelX: 126,
        labelY: 222,
        labelSize: 10,
      },
      // Right headphone cup
      {
        id: 'hp-right',
        colorNumber: 2,
        path: 'M 258 184 L 266 184 Q 290 184 290 202 L 290 234 Q 290 252 266 252 L 258 252 Z',
        labelX: 274,
        labelY: 222,
        labelSize: 10,
      },
      // Cozy sage scarf
      {
        id: 'anime-scarf',
        colorNumber: 6,
        path: 'M 144 290 Q 200 310 256 290 L 264 334 Q 200 352 136 334 Z',
        labelX: 200,
        labelY: 320,
        labelSize: 10,
      },
      // Peach cozy cardigan shoulders
      {
        id: 'anime-jacket',
        colorNumber: 5,
        path: 'M 96 420 Q 112 332 150 326 L 250 326 Q 288 332 304 420 Z',
        labelX: 200,
        labelY: 382,
        labelSize: 11,
      },
      // Musical star note accent
      {
        id: 'music-orb-1',
        colorNumber: 7,
        path: 'M 314 128 A 18 18 0 1 1 313.9 128 Z',
        labelX: 314,
        labelY: 150,
        labelSize: 9,
      },
      {
        id: 'music-orb-2',
        colorNumber: 7,
        path: 'M 86 156 A 14 14 0 1 1 85.9 156 Z',
        labelX: 86,
        labelY: 174,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      'M 164 226 Q 176 236 186 226',
      'M 214 226 Q 224 236 236 226',
      'M 192 256 Q 200 264 208 256',
    ],
    ambientParticles: [
      { id: 'sh-1', type: 'star', x: 314, y: 146, size: 7, color: '#F7D78C', delay: 0 },
      { id: 'sh-2', type: 'star', x: 86, y: 170, size: 6, color: '#F2C1AF', delay: 0.9 },
      { id: 'sh-3', type: 'firefly', x: 298, y: 296, size: 6, color: '#C7BCD9', delay: 1.5 },
    ],
    livingAnimations: {
      layers: [
        {
          id: 'sh-clouds',
          type: 'clouds',
          clipRegionId: 'portrait-halo',
          bounds: { x: 56, y: 80, width: 288, height: 150 },
          count: 2,
          color: '#FFFDF9',
          opacity: 0.3,
        },
        {
          id: 'sh-stars',
          type: 'stars',
          items: [
            { x: 314, y: 146, size: 7, color: '#F7D78C', delay: 0 },
            { x: 86, y: 170, size: 6, color: '#FFF8E7', delay: 0.8 },
            { x: 298, y: 292, size: 5.5, color: '#F7D78C', delay: 1.4 },
          ],
        },
        {
          id: 'sh-leaves',
          type: 'leaves',
          bounds: { x: 60, y: 80, width: 280, height: 260 },
          count: 5,
          colors: ['#F2C1AF', '#FADBD1', '#C7BCD9'],
        },
      ],
    },
  },

  /**
   * Art Color Test Artwork 1: Botanical Teapot Still Life (16 crisp regions)
   */
  'botanical-teapot': {
    id: 'botanical-teapot',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#C7BCD9', name: 'Mist Lavender' },
      { number: 2, hex: '#F2C1AF', name: 'Blush Ceramic' },
      { number: 3, hex: '#B5C9B2', name: 'Sage Botanical' },
      { number: 4, hex: '#8C65B5', name: 'Plum Glaze' },
      { number: 5, hex: '#F6DA93', name: 'Warm Honey' },
      { number: 6, hex: '#E3CFC0', name: 'Linen Table' },
      { number: 7, hex: '#DF9580', name: 'Peach Blossom' },
    ],
    regions: [
      // Arched window sky backdrop
      {
        id: 'tp-window-sky',
        colorNumber: 1,
        path: 'M 76 310 L 76 154 A 124 114 0 0 1 324 154 L 324 310 Z',
        labelX: 126,
        labelY: 112,
        labelSize: 10,
      },
      // Crescent moon in window
      {
        id: 'tp-moon',
        colorNumber: 5,
        path: 'M 262 86 A 22 22 0 1 0 278 124 A 16 16 0 1 1 262 86 Z',
        labelX: 249,
        labelY: 114,
        labelSize: 9,
      },
      // Tabletop linen cloth
      {
        id: 'tp-table',
        colorNumber: 6,
        path: 'M 36 310 L 364 310 L 364 436 L 36 436 Z',
        labelX: 88,
        labelY: 404,
        labelSize: 10,
      },
      // Teapot spout left
      {
        id: 'tp-spout',
        colorNumber: 2,
        path: 'M 116 254 C 82 246 72 214 82 194 L 96 202 C 92 220 102 232 126 238 Z',
        labelX: 90,
        labelY: 222,
        labelSize: 9,
      },
      // Teapot handle right
      {
        id: 'tp-handle',
        colorNumber: 4,
        path: 'M 250 226 C 296 212 298 286 248 292 L 246 274 C 276 270 276 232 248 242 Z',
        labelX: 278,
        labelY: 256,
        labelSize: 9,
      },
      // Teapot rounded ceramic body
      {
        id: 'tp-body',
        colorNumber: 2,
        path: 'M 134 214 Q 186 202 240 214 C 268 250 264 314 232 344 Q 186 356 140 344 C 108 314 104 250 134 214 Z',
        labelX: 152,
        labelY: 288,
        labelSize: 10,
      },
      // Teapot center floral medallion
      {
        id: 'tp-medallion',
        colorNumber: 7,
        path: 'M 186 248 A 30 30 0 1 1 185.9 248 Z',
        labelX: 186,
        labelY: 280,
        labelSize: 10,
      },
      // Teapot lid dome
      {
        id: 'tp-lid',
        colorNumber: 4,
        path: 'M 142 214 Q 186 176 232 214 Q 186 222 142 214 Z',
        labelX: 186,
        labelY: 204,
        labelSize: 9,
      },
      // Teapot lid knob
      {
        id: 'tp-knob',
        colorNumber: 5,
        path: 'M 186 164 A 13 13 0 1 1 185.9 164 Z',
        labelX: 186,
        labelY: 178,
        labelSize: 8,
      },
      // Teacup saucer right
      {
        id: 'tp-saucer',
        colorNumber: 1,
        path: 'M 234 368 Q 290 356 346 368 Q 290 388 234 368 Z',
        labelX: 290,
        labelY: 373,
        labelSize: 9,
      },
      // Cozy teacup body
      {
        id: 'tp-cup',
        colorNumber: 5,
        path: 'M 254 316 L 326 316 Q 322 364 290 368 Q 258 364 254 316 Z',
        labelX: 290,
        labelY: 344,
        labelSize: 10,
      },
      // Sage sprig leaf left 1
      {
        id: 'tp-leaf-1',
        colorNumber: 3,
        path: 'M 118 352 Q 66 334 54 292 Q 100 300 118 352 Z',
        labelX: 84,
        labelY: 322,
        labelSize: 9,
      },
      // Sage sprig leaf left 2
      {
        id: 'tp-leaf-2',
        colorNumber: 3,
        path: 'M 136 376 Q 82 374 64 342 Q 108 338 136 376 Z',
        labelX: 98,
        labelY: 358,
        labelSize: 9,
      },
      // Lavender blossom left
      {
        id: 'tp-bloom-1',
        colorNumber: 4,
        path: 'M 112 132 A 20 20 0 1 1 111.9 132 Z',
        labelX: 112,
        labelY: 154,
        labelSize: 9,
      },
      // Peach blossom right
      {
        id: 'tp-bloom-2',
        colorNumber: 7,
        path: 'M 304 186 A 19 19 0 1 1 303.9 186 Z',
        labelX: 304,
        labelY: 207,
        labelSize: 9,
      },
      // Foreground sage accent leaf
      {
        id: 'tp-leaf-3',
        colorNumber: 3,
        path: 'M 178 408 Q 214 374 256 394 Q 222 424 178 408 Z',
        labelX: 218,
        labelY: 402,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      'M 200 42 L 200 162',
      'M 76 172 L 324 172',
      'M 118 352 Q 112 246 112 174',
    ],
    ambientParticles: [
      { id: 'bt-st1', type: 'steam', x: 284, y: 310, size: 11, color: '#8C65B5', delay: 0 },
      { id: 'bt-st2', type: 'steam', x: 298, y: 308, size: 10, color: '#C7BCD9', delay: 1.0 },
      { id: 'bt-s1', type: 'star', x: 156, y: 88, size: 6, color: '#F6DA93', delay: 0.4 },
    ],
  },

  /**
   * Art Color Test Artwork 2: Golden Hour Harbor (14 painterly seascape regions)
   */
  'golden-harbor': {
    id: 'golden-harbor',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#C7BCD9', name: 'Dusk Lavender' },
      { number: 2, hex: '#F2C1AF', name: 'Sunset Peach' },
      { number: 3, hex: '#F7DFB0', name: 'Golden Sun' },
      { number: 4, hex: '#8C65B5', name: 'Twilight Plum' },
      { number: 5, hex: '#94B3C8', name: 'Calm Harbor' },
      { number: 6, hex: '#B5C9B2', name: 'Coastal Sage' },
      { number: 7, hex: '#D69578', name: 'Warm Cedar' },
    ],
    regions: [
      // Upper twilight sky band
      {
        id: 'gh-sky-top',
        colorNumber: 1,
        path: 'M 44 174 L 44 140 A 156 100 0 0 1 356 140 L 356 174 Q 200 156 44 174 Z',
        labelX: 116,
        labelY: 96,
        labelSize: 10,
      },
      // Lower warm peach sky band
      {
        id: 'gh-sky-low',
        colorNumber: 2,
        path: 'M 44 174 Q 200 156 356 174 L 356 268 L 44 268 Z',
        labelX: 98,
        labelY: 204,
        labelSize: 10,
      },
      // Soft cloud left
      {
        id: 'gh-cloud-l',
        colorNumber: 3,
        path: 'M 72 152 Q 98 124 134 142 Q 162 134 174 156 Q 124 166 72 152 Z',
        labelX: 124,
        labelY: 149,
        labelSize: 9,
      },
      // Soft cloud right
      {
        id: 'gh-cloud-r',
        colorNumber: 3,
        path: 'M 236 138 Q 268 112 302 130 Q 326 126 334 148 Q 284 156 236 138 Z',
        labelX: 286,
        labelY: 138,
        labelSize: 9,
      },
      // Setting sun orb
      {
        id: 'gh-sun',
        colorNumber: 3,
        path: 'M 200 182 A 42 42 0 1 1 199.9 182 Z',
        labelX: 200,
        labelY: 224,
        labelSize: 10,
      },
      // Distant plum hillside left
      {
        id: 'gh-hill-l',
        colorNumber: 4,
        path: 'M 44 252 Q 112 204 190 264 L 190 278 L 44 278 Z',
        labelX: 98,
        labelY: 256,
        labelSize: 10,
      },
      // Distant sage headland right
      {
        id: 'gh-hill-r',
        colorNumber: 6,
        path: 'M 218 266 Q 296 206 356 248 L 356 278 L 218 278 Z',
        labelX: 306,
        labelY: 254,
        labelSize: 10,
      },
      // Tranquil harbor water
      {
        id: 'gh-water',
        colorNumber: 5,
        path: 'M 44 278 L 356 278 L 356 392 Q 200 374 44 392 Z',
        labelX: 100,
        labelY: 332,
        labelSize: 10,
      },
      // Sun shimmer on water
      {
        id: 'gh-shimmer',
        colorNumber: 3,
        path: 'M 156 294 Q 200 286 244 294 L 228 358 Q 200 364 172 358 Z',
        labelX: 200,
        labelY: 330,
        labelSize: 9,
      },
      // Sailboat main sail
      {
        id: 'gh-sail-main',
        colorNumber: 3,
        path: 'M 254 202 L 254 304 L 306 296 Q 294 242 254 202 Z',
        labelX: 274,
        labelY: 268,
        labelSize: 9,
      },
      // Sailboat front jib sail
      {
        id: 'gh-sail-jib',
        colorNumber: 2,
        path: 'M 248 218 L 216 298 L 248 304 Z',
        labelX: 236,
        labelY: 278,
        labelSize: 9,
      },
      // Sailboat wooden hull
      {
        id: 'gh-hull',
        colorNumber: 7,
        path: 'M 208 306 L 314 306 Q 298 332 260 332 Q 224 332 208 306 Z',
        labelX: 260,
        labelY: 320,
        labelSize: 9,
      },
      // Foreground meadow bank
      {
        id: 'gh-bank',
        colorNumber: 6,
        path: 'M 44 384 Q 200 356 356 384 L 356 436 L 44 436 Z',
        labelX: 200,
        labelY: 408,
        labelSize: 10,
      },
      // Foreground wildflower cluster
      {
        id: 'gh-flower',
        colorNumber: 2,
        path: 'M 94 374 A 20 20 0 1 1 93.9 374 Z',
        labelX: 94,
        labelY: 396,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      'M 251 198 L 251 306',
      'M 78 352 Q 112 346 144 352',
      'M 266 358 Q 302 352 332 358',
    ],
    ambientParticles: [
      { id: 'gh-s1', type: 'star', x: 180, y: 82, size: 6, color: '#F7DFB0', delay: 0.2 },
      { id: 'gh-s2', type: 'firefly', x: 122, y: 382, size: 6, color: '#F7DFB0', delay: 1.0 },
    ],
  },

  /**
   * Living Art Artwork 2: Magical Forest with Butterflies (16 crisp storybook regions)
   */
  'magical-forest': {
    id: 'magical-forest',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#4B4E75', name: 'Twilight Sky' },
      { number: 2, hex: '#C7BCD9', name: 'Misty Lavender' },
      { number: 3, hex: '#88A98A', name: 'Deep Woodland' },
      { number: 4, hex: '#B5C9B2', name: 'Mossy Sage' },
      { number: 5, hex: '#F2C1AF', name: 'Blossom Peach' },
      { number: 6, hex: '#F7DC94', name: 'Moonlight Gold' },
      { number: 7, hex: '#9E7B6A', name: 'Warm Bark' },
      { number: 8, hex: '#8FB2C8', name: 'Forest Brook' },
    ],
    regions: [
      // Arched twilight clearing sky
      {
        id: 'mf-sky',
        colorNumber: 1,
        path: 'M 40 300 L 40 164 A 160 120 0 0 1 360 164 L 360 300 Z',
        labelX: 162,
        labelY: 108,
        labelSize: 11,
      },
      // Luminous crescent moon
      {
        id: 'mf-moon',
        colorNumber: 6,
        path: 'M 254 88 A 24 24 0 1 0 272 130 A 18 18 0 1 1 254 88 Z',
        labelX: 241,
        labelY: 120,
        labelSize: 9,
      },
      // Distant misty lavender woodland ridge
      {
        id: 'mf-hill-back',
        colorNumber: 2,
        path: 'M 40 264 Q 124 214 204 252 Q 284 212 360 260 L 360 320 L 40 320 Z',
        labelX: 200,
        labelY: 266,
        labelSize: 10,
      },
      // Left ancient storybook tree trunk
      {
        id: 'mf-trunk-l',
        colorNumber: 7,
        path: 'M 40 176 Q 76 232 68 352 L 104 352 Q 96 244 120 186 Z',
        labelX: 80,
        labelY: 274,
        labelSize: 10,
      },
      // Right ancient storybook tree trunk
      {
        id: 'mf-trunk-r',
        colorNumber: 7,
        path: 'M 280 186 Q 304 244 296 352 L 332 352 Q 324 232 360 176 Z',
        labelX: 320,
        labelY: 274,
        labelSize: 10,
      },
      // Swaying upper left forest canopy
      {
        id: 'mf-canopy-l',
        colorNumber: 3,
        path: 'M 38 142 Q 72 88 136 108 Q 168 136 144 184 Q 98 212 40 190 Z',
        labelX: 98,
        labelY: 152,
        labelSize: 10,
      },
      // Swaying upper right forest canopy
      {
        id: 'mf-canopy-r',
        colorNumber: 3,
        path: 'M 362 142 Q 328 88 264 108 Q 232 136 256 184 Q 302 212 360 190 Z',
        labelX: 302,
        labelY: 152,
        labelSize: 10,
      },
      // Mossy meadow clearing floor
      {
        id: 'mf-floor',
        colorNumber: 4,
        path: 'M 40 304 Q 200 284 360 304 L 360 436 L 40 436 Z',
        labelX: 96,
        labelY: 368,
        labelSize: 11,
      },
      // Winding moonlit forest brook
      {
        id: 'mf-brook',
        colorNumber: 8,
        path: 'M 186 296 Q 222 336 168 374 Q 146 404 172 436 L 246 436 Q 214 398 238 366 Q 260 330 214 296 Z',
        labelX: 204,
        labelY: 366,
        labelSize: 10,
      },
      // Left glowing mushroom stem
      {
        id: 'mf-mush-stem-l',
        colorNumber: 6,
        path: 'M 102 356 L 122 356 L 126 398 L 98 398 Z',
        labelX: 112,
        labelY: 382,
        labelSize: 8,
      },
      // Left glowing mushroom cap
      {
        id: 'mf-mush-cap-l',
        colorNumber: 5,
        path: 'M 78 360 Q 112 316 146 360 Q 112 368 78 360 Z',
        labelX: 112,
        labelY: 346,
        labelSize: 9,
      },
      // Right glowing mushroom stem
      {
        id: 'mf-mush-stem-r',
        colorNumber: 6,
        path: 'M 282 366 L 298 366 L 302 402 L 278 402 Z',
        labelX: 290,
        labelY: 388,
        labelSize: 8,
      },
      // Right glowing mushroom cap
      {
        id: 'mf-mush-cap-r',
        colorNumber: 5,
        path: 'M 262 368 Q 290 334 318 368 Q 290 376 262 368 Z',
        labelX: 290,
        labelY: 356,
        labelSize: 9,
      },
      // Foreground swaying fern left
      {
        id: 'mf-fern-l',
        colorNumber: 3,
        path: 'M 42 436 Q 48 368 94 378 Q 84 416 74 436 Z',
        labelX: 66,
        labelY: 412,
        labelSize: 9,
      },
      // Foreground swaying fern right
      {
        id: 'mf-fern-r',
        colorNumber: 3,
        path: 'M 358 436 Q 352 368 306 378 Q 316 416 326 436 Z',
        labelX: 334,
        labelY: 412,
        labelSize: 9,
      },
      // Moonlit wildflower bloom on the bank
      {
        id: 'mf-flower-center',
        colorNumber: 2,
        path: 'M 254 318 A 18 18 0 1 1 253.9 318 Z',
        labelX: 254,
        labelY: 338,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      'M 188 332 Q 204 328 218 332',
      'M 176 392 Q 196 388 214 392',
      'M 96 346 A 3 3 0 1 1 95.9 346',
      'M 124 342 A 2.5 2.5 0 1 1 123.9 342',
    ],
    livingAnimations: {
      regionAnimations: [
        {
          id: 'mf-sway-cl',
          regionIds: ['mf-canopy-l'],
          effect: 'leaf-sway',
          originX: 52,
          originY: 146,
          duration: 5.2,
        },
        {
          id: 'mf-sway-cr',
          regionIds: ['mf-canopy-r'],
          effect: 'leaf-sway',
          originX: 348,
          originY: 146,
          duration: 5.6,
          delay: 0.8,
        },
        {
          id: 'mf-sway-fl',
          regionIds: ['mf-fern-l'],
          effect: 'leaf-sway',
          originX: 56,
          originY: 436,
          duration: 4.1,
          delay: 0.3,
        },
        {
          id: 'mf-sway-fr',
          regionIds: ['mf-fern-r'],
          effect: 'leaf-sway',
          originX: 344,
          originY: 436,
          duration: 4.5,
          delay: 1.1,
        },
      ],
      layers: [
        {
          id: 'mf-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          clipRegionId: 'mf-sky',
          bounds: { x: 40, y: 58, width: 320, height: 145 },
          count: 3,
          color: '#E7E2F4',
          opacity: 0.24,
        },
        {
          id: 'mf-stars',
          type: 'stars',
          placement: 'front',
          items: [
            { x: 172, y: 84, size: 7, color: '#F7DC94', delay: 0 },
            { x: 212, y: 128, size: 5.5, color: '#FFFDF9', delay: 0.7 },
            { x: 148, y: 204, size: 5, color: '#F7DC94', delay: 1.2 },
            { x: 266, y: 218, size: 6, color: '#DFD6EC', delay: 1.7 },
            { x: 196, y: 244, size: 4.5, color: '#F7DC94', delay: 0.4 },
          ],
        },
        {
          id: 'mf-leaves',
          type: 'leaves',
          placement: 'front',
          bounds: { x: 64, y: 146, width: 272, height: 220 },
          count: 7,
          colors: ['#B5C9B2', '#88A98A', '#F2C1AF', '#C7BCD9'],
        },
        {
          id: 'mf-butterflies',
          type: 'butterflies',
          placement: 'front',
          items: [
            {
              x: 132,
              y: 236,
              scale: 1.05,
              wingColor: '#F2C1AF',
              accentColor: '#F7DC94',
              pathType: 'figure8',
              duration: 9.2,
              delay: 0.2,
            },
            {
              x: 272,
              y: 254,
              scale: 0.92,
              wingColor: '#C7BCD9',
              accentColor: '#FFFDF9',
              pathType: 'arc',
              duration: 10.6,
              delay: 1.4,
            },
            {
              x: 198,
              y: 298,
              scale: 0.82,
              wingColor: '#F7DC94',
              accentColor: '#F2C1AF',
              pathType: 'drift',
              duration: 8.5,
              delay: 2.3,
            },
          ],
        },
      ],
    },
  },

  /**
   * Living Art Artwork 3: Cozy Fireplace with Falling Snow Outside (17 crisp regions)
   */
  'cozy-fireplace': {
    id: 'cozy-fireplace',
    viewBox: '0 0 400 480',
    backgroundFill: '#FAF6EF',
    palette: [
      { number: 1, hex: '#F3DFC8', name: 'Warm Plaster' },
      { number: 2, hex: '#49557A', name: 'Winter Night' },
      { number: 3, hex: '#BA8567', name: 'Oak Timber' },
      { number: 4, hex: '#C7BCD9', name: 'Stone Lavender' },
      { number: 5, hex: '#8CA88D', name: 'Winter Pine' },
      { number: 6, hex: '#F2C1AF', name: 'Hearth Peach' },
      { number: 7, hex: '#FAF6EF', name: 'Fresh Snow' },
      { number: 8, hex: '#3E3645', name: 'Hearth Shadow' },
    ],
    regions: [
      // Cozy plaster cabin wall
      {
        id: 'fp-wall',
        colorNumber: 1,
        path: 'M 36 48 L 364 48 L 364 366 L 36 366 Z',
        labelX: 66,
        labelY: 96,
        labelSize: 10,
      },
      // Wide frosted winter window sky (clipped snow + clouds + stars outside!)
      {
        id: 'fp-win-sky',
        colorNumber: 2,
        path: 'M 102 68 L 298 68 L 298 192 L 102 192 Z',
        labelX: 152,
        labelY: 112,
        labelSize: 10,
      },
      // Snow-dusted pine tree outside left
      {
        id: 'fp-win-pine-l',
        colorNumber: 5,
        path: 'M 118 178 L 146 126 L 174 178 Z',
        labelX: 146,
        labelY: 162,
        labelSize: 9,
      },
      // Snow-dusted pine tree outside right
      {
        id: 'fp-win-pine-r',
        colorNumber: 5,
        path: 'M 228 178 L 258 118 L 286 178 Z',
        labelX: 258,
        labelY: 158,
        labelSize: 9,
      },
      // Snowbank along outside sill
      {
        id: 'fp-win-snow-sill',
        colorNumber: 7,
        path: 'M 102 174 Q 152 162 200 174 Q 252 164 298 174 L 298 192 L 102 192 Z',
        labelX: 200,
        labelY: 184,
        labelSize: 8,
      },
      // Stone chimney surround
      {
        id: 'fp-chimney',
        colorNumber: 4,
        path: 'M 94 234 L 306 234 L 306 366 L 94 366 Z',
        labelX: 122,
        labelY: 288,
        labelSize: 10,
      },
      // Warm timber mantel shelf
      {
        id: 'fp-mantel',
        colorNumber: 3,
        path: 'M 78 216 L 322 216 L 322 238 L 78 238 Z',
        labelX: 200,
        labelY: 229,
        labelSize: 9,
      },
      // Deep arched hearth opening (exact clip region for fireplace flames & embers!)
      {
        id: 'fp-hearth',
        colorNumber: 8,
        path: 'M 142 366 L 142 294 A 58 52 0 0 1 258 294 L 258 366 Z',
        labelX: 200,
        labelY: 294,
        labelSize: 10,
      },
      // Firewood log 1
      {
        id: 'fp-log-1',
        colorNumber: 3,
        path: 'M 154 352 L 236 336 L 242 350 L 160 364 Z',
        labelX: 196,
        labelY: 350,
        labelSize: 8,
      },
      // Firewood log 2
      {
        id: 'fp-log-2',
        colorNumber: 3,
        path: 'M 162 336 L 244 352 L 238 364 L 156 350 Z',
        labelX: 226,
        labelY: 356,
        labelSize: 8,
      },
      // Left tall mantel candle
      {
        id: 'fp-candle-l',
        colorNumber: 7,
        path: 'M 92 178 L 112 178 L 112 216 L 92 216 Z',
        labelX: 102,
        labelY: 200,
        labelSize: 8,
      },
      // Right tall mantel candle
      {
        id: 'fp-candle-r',
        colorNumber: 7,
        path: 'M 288 184 L 308 184 L 308 216 L 288 216 Z',
        labelX: 298,
        labelY: 202,
        labelSize: 8,
      },
      // Cozy knitted stocking hanging from mantel
      {
        id: 'fp-stocking',
        colorNumber: 6,
        path: 'M 268 238 L 292 238 L 292 282 Q 292 298 274 300 Q 254 300 256 286 Q 258 276 268 276 Z',
        labelX: 278,
        labelY: 276,
        labelSize: 8,
      },
      // Winter cedar & sage bough on left mantel
      {
        id: 'fp-plant',
        colorNumber: 5,
        path: 'M 64 216 Q 58 184 82 174 Q 90 196 86 216 Z',
        labelX: 76,
        labelY: 198,
        labelSize: 8,
      },
      // Warm oak cottage floor
      {
        id: 'fp-floor',
        colorNumber: 3,
        path: 'M 36 366 L 364 366 L 364 436 L 36 436 Z',
        labelX: 72,
        labelY: 414,
        labelSize: 10,
      },
      // Braided peach hearth rug
      {
        id: 'fp-rug',
        colorNumber: 6,
        path: 'M 92 406 A 108 26 0 1 1 308 406 A 108 26 0 1 1 92 406 Z',
        labelX: 200,
        labelY: 408,
        labelSize: 10,
      },
      // Steaming cocoa mug on the hearth rug
      {
        id: 'fp-mug',
        colorNumber: 4,
        path: 'M 312 362 L 344 362 L 340 396 Q 328 400 316 396 Z',
        labelX: 328,
        labelY: 382,
        labelSize: 9,
      },
    ],
    decorativeStrokes: [
      // Frosted window mullions
      'M 200 68 L 200 192',
      'M 102 130 L 298 130',
      // Window outer trim
      'M 96 62 L 304 62 L 304 198 L 96 198 Z',
      // Candle wicks
      'M 102 178 L 102 171',
      'M 298 184 L 298 177',
      // Rug inner stitch oval
      'M 122 406 A 78 16 0 1 1 278 406 A 78 16 0 1 1 122 406',
    ],
    livingAnimations: {
      regionAnimations: [
        {
          id: 'fp-plant-sway',
          regionIds: ['fp-plant'],
          effect: 'leaf-sway',
          originX: 76,
          originY: 216,
          duration: 5.0,
        },
      ],
      layers: [
        {
          id: 'fp-clouds',
          type: 'clouds',
          placement: 'behind-outlines',
          clipRegionId: 'fp-win-sky',
          bounds: { x: 102, y: 68, width: 196, height: 86 },
          count: 2,
          color: '#D8DFEE',
          opacity: 0.24,
        },
        {
          id: 'fp-snow',
          type: 'snow',
          placement: 'behind-outlines',
          clipRegionId: 'fp-win-sky',
          bounds: { x: 102, y: 68, width: 196, height: 124 },
          density: 26,
          color: '#FFFDF9',
        },
        {
          id: 'fp-stars',
          type: 'stars',
          placement: 'front',
          clipRegionId: 'fp-win-sky',
          items: [
            { x: 126, y: 92, size: 5.5, color: '#F7DC94', delay: 0.1 },
            { x: 184, y: 84, size: 4.5, color: '#FFFDF9', delay: 0.9 },
            { x: 236, y: 90, size: 6, color: '#F7DC94', delay: 1.5 },
            { x: 278, y: 106, size: 4.5, color: '#DFD6EC', delay: 0.5 },
          ],
        },
        {
          id: 'fp-fire',
          type: 'fireplace',
          placement: 'behind-outlines',
          clipRegionId: 'fp-hearth',
          x: 152,
          y: 266,
          width: 96,
          height: 88,
          glowX: 200,
          glowY: 332,
          glowRadius: 112,
        },
        {
          id: 'fp-candles',
          type: 'candles',
          placement: 'front',
          items: [
            { x: 102, y: 169, scale: 0.95, glowRadius: 28, color: '#F8B955', delay: 0 },
            { x: 298, y: 175, scale: 0.9, glowRadius: 26, color: '#F8B955', delay: 0.55 },
          ],
        },
      ],
    },
  },
};

/**
 * Allows dynamically registering any new SVG paint-by-number template at runtime
 * (e.g. from Artwork Factory or imported JSON) without modifying the coloring engine.
 */
export function registerSvgTemplate(template: SvgCanvasTemplate): SvgCanvasTemplate {
  SVG_TEMPLATES[template.id] = template;
  return template;
}

export function unregisterSvgTemplate(templateId: string): void {
  delete SVG_TEMPLATES[templateId];
}

