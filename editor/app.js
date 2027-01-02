'use strict';
/* Helvetia Airport Editor. Positions are [east, north, up] in map metres (UTM 32N minus the map origin). */
const ORIGIN_E = 431958, ORIGIN_N = 5176886;
const $ = id => document.getElementById(id);
const canvas = $('map'), ctx = canvas.getContext('2d');

/* ---------- what can be placed ---------- */
const YELLOW = '#f2c200', WHITE = '#f4f4f0', RED = '#d02a22', BLACK = '#18140a';
/* Our own paint colours. They need our own paint texture in the map: READY.colours is false until it is there. */
const PAINTS = { blue: '#4669af', green: '#5aa087', orange: '#e2812f' }, WHITE_INK = Object.keys(PAINTS).map(k => k + 'white'), boxOf = k => k.replace(/(.)white$/, '$1'),      // bluewhite: blue box, white letters
  paintName = c => ({ [WHITE]: 'white', ...Object.fromEntries(Object.entries(PAINTS).map(([k, v]) => [v, k])) })[c] || 'yellow', ownPaint = id => /^marking_((roof_|line_)?(blue|green|orange)(white)?_|dot_(blue|green|orange)|dot_[a-z]+_edge|warn_|nostop_|nopark_|octagon_|roadarrow_|zutritt_|nowalk_)/.test(id);
const TYPES = {
  auto: { n: 'Automatic lines', g: 'Taxi lines', c: '#5dff8f', w: .3, tool: true, auto: true, colours: [true, true, true], as: ['', '', ''] },
  marking_taxi: { n: 'Taxi centreline', g: 'Taxi lines', c: YELLOW, w: .3 },
  marking_taxi_border: { n: 'Taxiway edge, double', g: 'Taxi lines', c: YELLOW, w: .45, style: 'double' },
  marking_yellow_03m: { n: 'Plain yellow line', g: 'Taxi lines', c: YELLOW, w: .3 },
  marking_taxi_white: { n: 'White line', g: 'Taxi lines', c: WHITE, w: .2 },
  missed: { n: 'Find missed lines', g: 'Taxi lines', c: '#ff4fd8', w: .3, tool: true, auto: true, miss: true, colours: [true, true, true] },
  yellow_dashes: { n: 'Yellow dashes', g: 'Taxi lines', c: YELLOW, w: .3, tool: true, line: 'marking_yellow_03m', cut: [3, 3] },
  white_dashes: { n: 'White dashes', g: 'Taxi lines', c: WHITE, w: .2, tool: true, line: 'marking_taxi_white', cut: [3, 3] },
  crossing: { n: 'Pedestrian crossing', g: 'Signs', c: YELLOW, w: 3.7, tool: true, line: 'marking_line_yellow_50', cut: [.5, .55], comb: { step: 1.05, len: 3.7, side: 0, angle: 90 }, hint: 'Draw one line across the road, from one edge to the other.' },
  bays: { n: 'Car park bays', g: 'Signs', c: WHITE, w: .15, tool: true, line: 'marking_line_white_15', cut: [1, 1], comb: { step: 2.4, len: 5, side: 1, angle: 90, base: true }, hint: 'Draw along the closed end of the bays. They lie on the right of the line.' },
  hatch: { n: 'Hatched stripes', g: 'Signs', c: WHITE, w: .3, tool: true, line: 'marking_line_white_30', cut: [1, 1], comb: { step: 1.5, len: 3, side: 0, angle: 45, base: false }, hint: 'Draw through the middle of the hatched area.' },
  checker: { n: 'Checkerboard, road', g: 'Signs', c: YELLOW, w: 3.5, tool: true, line: 'marking_line_yellow_50', cut: [1, 1], comb: { step: .5, len: 3.5, side: 0, angle: 90, check: true }, hint: 'Draw along the middle of the road, up to the taxiway.' },
  teeth: { n: 'Give-way teeth', g: 'Signs', c: WHITE, w: .7, tool: true, needs: true, line: 'marking_line_white_60', cut: [1, 1], comb: { step: .76, len: .7, side: 1, angle: 90, tri: true }, hint: 'Draw along the flat side of the teeth. They point to the right of the line.' },
  zipper: { n: 'Zipper line, road edge', g: 'Taxi lines', c: WHITE, w: .25, tool: true, line: 'marking_line_white_25', cut: [2, .15], zip: true },
  marking_taxi_red: { n: 'Red safety line', g: 'Taxi lines', c: RED, w: .2 },
  marking_taxi_dotted: { n: 'White and black line', g: 'Taxi lines', c: WHITE, w: .3, style: 'dash' },
  marking_taxi_bound: { n: 'Stand edge with ticks', g: 'Taxi lines', c: YELLOW, w: .3, style: 'ticks' },
  marking_runway_bound: { n: 'Runway hold line', g: 'Hold lines', c: YELLOW, w: .8, style: 'hold', side: 'The dashed side faces the runway.' },
  hold_small: { n: 'Hold line, 1.05 m', g: 'Hold lines', c: YELLOW, w: 1.05, tool: true, line: 'marking_line_yellow_15', cut: [.9, .9], hold: { u: 15, side: 1 } },
  hold_big: { n: 'Hold line, 2.10 m', g: 'Hold lines', c: YELLOW, w: 2.1, tool: true, line: 'marking_line_yellow_30', cut: [.9, .9], hold: { u: 30, side: 1 } },
  hold_ils: { n: 'ILS hold line, Payerne', g: 'Hold lines', c: YELLOW, w: 1.12, tool: true, line: 'marking_line_yellow_30', cut: [2.9, .65], hold: { ils: true } },
  marking_ils_bound: { n: 'ILS hold line', g: 'Hold lines', c: YELLOW, w: .8, style: 'ils' },
  marking_runway_center: { n: 'Runway centre dash', g: 'Runway', c: WHITE, w: .8 },
  marking_runway_border: { n: 'Runway edge', g: 'Runway', c: WHITE, w: .9 },
  marking_runway_tdown: { n: 'Touchdown bars', g: 'Runway', c: WHITE, w: 2.7 },
  marking_runway_aimp: { n: 'Aiming point bar', g: 'Runway', c: WHITE, w: 5.4 },
  number: { n: 'Runway number', g: 'Runway', c: WHITE, tool: true, text: '04' },
  marking_h: { n: 'Letter H', g: 'Symbols', text: 'H', c: WHITE, size: 9.7 },
  marking_yellow_circle: { n: 'Yellow circle', g: 'Symbols', c: YELLOW, size: 9, circle: true },
  marking_displaced_threshold: { n: 'Arrow, displaced threshold', g: 'Symbols', c: WHITE, size: 9.3, arrow: true },
  taxi_omni_blue_10m: { n: 'Taxi lights, blue, 10 m', g: 'Lights', c: '#3b82ff', gap: 10 },
  taxi_omni_blue_35m: { n: 'Taxi lights, blue, 35 m', g: 'Lights', c: '#3b82ff', gap: 35 },
  emb_spot_white_white_30m: { n: 'Runway lights, white, 30 m', g: 'Lights', c: '#fff', gap: 30 },
  emb_spot_white_white_60m: { n: 'Runway lights, white, 60 m', g: 'Lights', c: '#fff', gap: 60 },
  afb_spot_green: { n: 'Threshold lights, green', g: 'Lights', c: '#27d17c' },
  emb_afb_spot_green: { n: 'Threshold lights, green, flush', g: 'Lights', c: '#27d17c' },
  emb_app_spot_green: { n: 'Approach green, flush', g: 'Lights', c: '#27d17c' },
  app_spot_red: { n: 'Approach red', g: 'Lights', c: '#ff4136' },
  emb_app_spot_red: { n: 'Approach red, flush', g: 'Lights', c: '#ff4136' },
  app_spot_white: { n: 'Approach white', g: 'Lights', c: '#fff' },
  app_spot_white_inline: { n: 'Approach white, in line', g: 'Lights', c: '#fff' },
  emb_app_spot_white: { n: 'Approach white, flush', g: 'Lights', c: '#fff' },
  app_group_white: { n: 'Approach bar, white', g: 'Lights', c: '#fff' },
  app_glissade_white: { n: 'Glide slope lights', g: 'Lights', c: '#ffb199' },
};
for (const ch of '0123456789lrc') TYPES['marking_' + ch] =
  { n: (/\d/.test(ch) ? 'Number ' : 'Letter ') + ch.toUpperCase(), g: 'Runway', c: WHITE, text: ch.toUpperCase(), size: 9.1, sub: true };
/* ED's own shapes of the runway digits and letters, in metres (right, down). */
const DIGITS = { 0: '.76,-3.05 1.52,-4.57 -1.52,-4.57 -.76,-3.05|-.76,3.05 -1.52,4.57 1.52,4.57 .76,3.05|1.52,-4.57 .76,-3.05 .76,3.05 1.52,4.57|-1.52,-4.57 -1.52,4.57 -.76,3.05 -.76,-3.05', 1: '-.25,-3.03 -.25,-4.57 -.55,-4.11 -.55,-3.03|-.25,-3.03 .51,-4.57 -.25,-4.57|.51,4.57 .51,-4.57 -.25,-3.03 -.25,4.57', 2: '-.87,2.18 1.41,-1.57 .65,-1.77 -1.63,1.98|1.41,-1.57 1.41,-4.57 .65,-3.05 .65,-1.77|1.41,4.57 1.41,3.05 -.87,3.05 -1.63,4.57|-.87,3.05 -.87,2.18 -1.63,1.98 -1.63,4.57|.65,-3.05 1.41,-4.57 -1.63,-4.57 -.87,-3.05|-.87,-3.05 -1.63,-4.57 -1.63,-2.13 -.87,-2.13', 3: '.86,3.05 1.63,4.57 1.63,.15 .86,.32|.86,.32 1.63,.15 .86,-.91 .1,-.91|.86,-.91 1.63,-1.98 .86,-2.07 .1,-.91|1.63,-1.98 1.63,-4.57 .86,-3.05 .86,-2.07|-1.42,4.57 1.63,4.57 .86,3.05 -1.42,3.05|.86,-3.05 1.63,-4.57 -1.42,-4.57|.86,-3.05 -1.42,-4.57 -1.42,-3.05', 4: '1.9,2.59 1.9,1.07 1.14,1.07 1.14,2.59|.38,2.59 .38,1.07 -1.12,1.07 -1.9,2.59|1.14,2.59 1.14,1.07 .38,1.07 .38,2.59|1.14,1.07 1.14,-1.83 .38,-1.83 .38,1.07|.38,2.59 .38,4.57 1.14,4.57 1.14,2.59|-1.9,1.07 -1.9,2.59 -1.12,1.07|-1.12,1.07 .38,-4.57 -.38,-4.57 -1.9,1.07', 5: '-.76,-3.05 1.52,-3.05 1.52,-4.57 -1.52,-4.57|-1.52,4.57 1.52,4.57 .76,3.05 -1.52,3.05|.76,3.05 1.52,4.57 1.52,-1.83 .76,-.31|.76,-.31 1.52,-1.83 -.76,-1.83 -1.52,-.3|-1.52,-.3 -.76,-1.83 -.76,-3.05 -1.52,-4.57', 6: '1.52,4.57 .76,3.05 -.76,3.05 -1.52,4.57|.76,.46 1.52,-1.07 -.76,-1.07 -.76,.46|1.52,4.57 1.52,-1.07 .76,.46 .76,3.05|-1.52,-2.8 -.76,-1.07 -.76,-2.49|-1.52,4.57 -.76,3.05 -.76,.46|-.76,.46 -.76,-1.07 -1.52,-2.8 -1.52,4.57|-.76,-2.49 .76,-3.96 .76,-5.03 -1.52,-2.8', 7: '.58,-3.05 1.75,-4.57 -1.75,-4.57 -1.75,-3.05|.58,-3.05 -1.45,4.57 -.69,4.57 1.75,-4.57', 8: '.76,-.38 1.07,-.61 -1.07,-.61 -.76,-.38|.76,3.05 1.52,4.57 1.52,-.08 .76,-.38|-.76,3.05 -.76,-.38 -1.52,-.08 -1.52,4.57|1.52,4.57 .76,3.05 -.76,3.05 -1.52,4.57|-1.52,-1.14 -1.07,-.61 1.07,-.61 1.52,-1.14|-1.52,-4.57 -.76,-3.51 .76,-3.51 1.52,-4.57|.76,-3.51 .76,-1.45 1.52,-1.14 1.52,-4.57|-.76,-3.51 -1.52,-4.57 -1.52,-1.14 -.76,-1.45|-.76,-1.45 -1.52,-1.14 1.52,-1.14 .76,-1.45|-1.07,-.61 -1.52,-.08 -.76,-.38|.76,-.38 1.52,-.08 1.07,-.61', 9: '.76,3.05 -.76,4.27 -.76,5.03 1.52,3.22|.76,-3.05 1.52,-4.57 -1.52,-4.57 -.76,-3.05|.76,-.46 .76,1.07 1.52,3.22 1.52,-4.57|-.76,-3.05 -1.52,-4.57 -1.52,1.07 -.76,-.46|1.52,-4.57 .76,-3.05 .76,-.46|-.76,-.46 -1.52,1.07 .76,1.07 .76,-.46|1.52,3.22 .76,1.07 .76,3.05', L: '-.76,3.05 -.76,-4.57 -1.52,-4.57 -1.52,4.57|-.76,3.05 -1.52,4.57 1.52,4.57 1.52,3.05', R: '-.76,-.76 -.76,.76 0,.76|.76,-.76 -.76,-.76 0,.76 .76,.76|.76,.76 0,.76 .76,4.57 1.52,4.57|.76,-3.05 1.52,-4.57 -1.52,-4.57 -.76,-3.05|-.76,-.76 -1.52,4.57 -.76,.76|1.52,.76 .76,-.76 .76,.76|-1.52,-4.57 -1.52,4.57 -.76,-.76 -.76,-3.05|.76,-3.05 .76,-.76 1.52,.76 1.52,-4.57|-.76,.76 -1.52,4.57 -.76,4.57', C: '-.76,-3.05 .76,-3.05 1.52,-4.57 -1.52,-4.57|.76,-3.05 .76,-2.44 1.52,-2.44 1.52,-4.57|1.52,2.44 .76,2.44 .76,3.05 1.52,4.57|-.76,3.05 -1.52,4.57 1.52,4.57 .76,3.05|-1.52,-4.57 -1.52,4.57 -.76,3.05|-.76,3.05 -.76,-3.05 -1.52,-4.57', H: '2.77,-4.87 2.12,-.39 2.13,.27 2.8,4.85|2.8,4.85 2.13,.27 2.14,4.85|2.12,-.39 2.77,-4.87 2.11,-4.86|-2.12,.28 2.13,.27 2.12,-.39 -2.13,-.38|-2.8,-4.85 -2.77,4.87 -2.12,.28 -2.13,-.38|-2.77,4.87 -2.11,4.86 -2.12,.28|-2.13,-.38 -2.14,-4.85 -2.8,-4.85' };
/* Our own signs (Swiss_markings.ofsh, made by make_signs.py). Text is placed letter by letter. */
Object.assign(TYPES, {
  stand: { n: 'Stand circle with number', g: 'Signs', c: YELLOW, size: 8.7, write: 'stand', text: '17', hint: 'Stand number, for example 17 or A3.' },
  paint: { n: 'Yellow text, no box', g: 'Signs', c: YELLOW, size: 2.4, write: 'paint', text: 'STOP', hint: 'Letters painted straight on the ground, for example STOP.' },
  yellow: { n: 'Yellow box, black text', g: 'Signs', c: YELLOW, size: 1.6, write: 'yellow', text: 'MAX SPAN', hint: 'One line of text, for example MAX SPAN, and the metres in the second line.' },
  red: { n: 'Red box, white text', g: 'Signs', c: '#a8323f', size: 1.6, write: 'red', text: 'NO ENTRY', hint: 'One line of text, for example NO ENTRY or 04-22.' },
  black: { n: 'Black box, yellow text', g: 'Signs', c: BLACK, size: 1.6, write: 'black', text: 'MAX SPAN', hint: 'For example MAX SPAN, or a taxiway letter with a space on both sides.' },
  ypoint: { n: 'Yellow sign with a point', g: 'Signs', c: YELLOW, size: 1.6, write: 'yellow', roof: true, text: '23', hint: 'Stand number, for example 23, 070 or BN3. At most 9 letters.' },
  rpoint: { n: 'Red sign with a point', g: 'Signs', c: '#a8323f', size: 1.6, write: 'red', roof: true, text: 'HOT REF', hint: 'For example HOT REF or HOT GUN. At most 9 letters.' },
  rnum: { n: 'Red sign with a point, number', g: 'Signs', c: '#a8323f', size: 1.6, write: 'red', roof: true, chars: [' ', '1', ' '], text: '1', hint: 'The number reads towards the point. For example 1 or 2.' },
  ...Object.fromEntries(Object.entries(PAINTS).map(([k, c]) => [k[0] + 'point', { n: `${k[0].toUpperCase() + k.slice(1)} sign with a point`, g: 'Signs', c, size: 1.6, write: k, roof: true, text: { blue: '70', green: '80', orange: '90' }[k], hint: 'For example 70, 90 or 70/90. At most 9 letters.' }])),
  ...Object.fromEntries(WHITE_INK.map(k => [k[0] + 'wpoint', { n: `${k[0].toUpperCase() + boxOf(k).slice(1)} sign with a point, white text`, g: 'Signs', c: PAINTS[boxOf(k)], size: 1.6, write: k, roof: true, text: 'G3', hint: 'For example G3. At most 9 letters.' }])),
  warn: { n: 'Warning triangle with plane', g: 'Signs', c: '#a8323f', size: 2, tool: true, warn: { side: 200, way: 'left' } },
  halt: { n: 'No stopping / no parking', g: 'Signs', c: '#4669af', size: 3, tool: true, halt: { size: 300, kind: 'nostop' } },
  octagon: { n: 'STOP sign', g: 'Signs', c: '#a8323f', size: 2.1, tool: true, octagon: { size: 210, word: true } },
  road: { n: 'Road arrow, white', g: 'Signs', c: WHITE, size: 6.4, tool: true, road: { size: 640, way: 'straight' } },
  zutritt: { n: 'No entry, four languages', g: 'Signs', c: YELLOW, size: 3.7, tool: true, zutritt: { size: 370, kind: 'a' } },
  nowalk: { n: 'No pedestrians', g: 'Signs', c: '#a8323f', size: 1, tool: true, nowalk: { size: 100 } },
  dot: { n: 'Round dot with white edge', g: 'Signs', c: PAINTS.blue, size: 1.15, tool: true, dot: { colour: 'blue', edge: true, auto: true, zk: '' } },
  ...Object.fromEntries(Object.entries(PAINTS).map(([k, c]) => [k, { n: `${k[0].toUpperCase() + k.slice(1)} box, black text`, g: 'Signs', c, size: 1.6, write: k, text: 'MAX SPAN', hint: 'One line of text, and more in the second line.' }])),
  ...Object.fromEntries(WHITE_INK.map(k => [k, { n: `${k[0].toUpperCase() + boxOf(k).slice(1)} box, white text`, g: 'Signs', c: PAINTS[boxOf(k)], size: 1.6, write: k, text: 'G3', hint: 'One line of text, and more in the second line.' }])),
  mixed: { n: 'Taxiway sign with arrows, yellow and black boxes', g: 'Signs', c: YELLOW, size: 3, write: 'mixed', text: '<C [B] C>', hint: 'Yellow boxes, black letters. < or <- is an arrow to the left, > or -> to the right. Write [B] for a black box, [ B ] for a wider one, {10} for a red one, and A | B for a thin line between two boxes.' },
  helipad: { n: 'Helipad, circle with H', g: 'Signs', c: YELLOW, size: 9.6, pad: 'circle', text: '', dashed: false, joined: true, dashes: { n: ['Number of dashes', 15], l: ['Dash length, m', 1.3] }, fields: { circle: ['Circle, m', 9.6], line: ['Circle line, m', .3], h: ['H height, m', 4.5], w: ['H width, m', 2.7], bar: ['H line, m', .6] } },
  ringtext: { n: 'Circle with text, HOT REF', g: 'Signs', c: YELLOW, size: 11, pad: 'ring', icon: 3.6, text: 'HOT', text2: 'REF', fields: { circle: ['Circle, m', 11.2], line: ['Circle line, m', .6], size: ['Letter height, m', 2.2] } },
  gear: { n: 'Arresting cable circle', g: 'Signs', c: YELLOW, size: 32, pad: 'ring', icon: 1.15, fields: { circle: ['Circle, m', 32.4], line: ['Circle line, m', 1.1], across: ['Line across, m', 40] } },
  frame: { n: 'Number in a frame', g: 'Signs', c: YELLOW, size: 4, pad: 'frame', text: '82', fields: { w: ['Frame width, m', 4], h: ['Frame height, m', 3.1], line: ['Frame line, m', .3] } },
  panel: { n: 'Black panel, yellow frame', g: 'Signs', c: YELLOW, size: 6.6, pad: 'panel', text: 'MAX SPAN', text2: '15.5m', fields: { w: ['Panel width, m', 6.6], h: ['Panel height, m', 5.6], line: ['Frame line, m', .3], size: ['Letter height, m', 1.8] } },
  white: { n: 'White text, no box', g: 'Signs', c: WHITE, size: 1.7, write: 'white', text: 'STOP', hint: 'White letters straight on the ground.' },
  marking_no_vehicles: { n: 'Round no-traffic sign', g: 'Signs', c: '#a8323f', size: 4.1, sign: 'entry', round: true },
  marking_dot_yellow: { n: 'Round dot, yellow', g: 'Signs', c: YELLOW, size: 1.15, sign: 'entry', shape: 'dot', needs: true },
  marking_dot_red: { n: 'Round disc, red', g: 'Signs', c: '#a8323f', size: 1.15, sign: 'entry', shape: 'dot', needs: true },
  marking_dot_white: { n: 'Round dot, white', g: 'Signs', c: WHITE, size: 1.15, sign: 'entry', shape: 'dot', needs: true },
  marking_dot_black: { n: 'Round dot, black', g: 'Signs', c: BLACK, size: 1.15, sign: 'entry', shape: 'dot', needs: true },
  ...Object.fromEntries(Object.entries(PAINTS).map(([k, c]) => ['marking_dot_' + k, { n: 'Round dot, ' + k, g: 'Signs', c, size: 1.15, sign: 'entry', shape: 'dot', sub: true }])),
  ...Object.fromEntries(Object.entries({ ...PAINTS, yellow: YELLOW, red: '#a8323f', black: BLACK }).map(([k, c]) => [`marking_dot_${k}_edge`, { n: `Round dot, ${k}, white edge`, g: 'Signs', c, size: 1.15, sign: 'entry', shape: 'dot', edge: true, sub: true }])),
  marking_tri_yellow: { n: 'Arrow head, yellow', g: 'Signs', c: YELLOW, size: 1, sign: 'entry', shape: 'tri', needs: true },
  marking_tri_white: { n: 'Arrow head, white', g: 'Signs', c: WHITE, size: 1, sign: 'entry', shape: 'tri', needs: true },
  marking_no_entry: { n: 'No-entry sign', g: 'Signs', c: '#a8323f', size: 3.7, sign: 'entry' },
  redsquare: { n: 'Red square with number', g: 'Signs', c: '#a8323f', size: 2.5, pad: 'square', icon: 13, text: '1', fields: { w: ['Square width, m', 2.3], h: ['Square height, m', 2.5], size: ['Number height, m', 2.1] } },
  marking_red_bar: { n: 'Wide red bar', g: 'Signs', c: '#a8323f', w: 1 },
  marking_stand_circle: { n: 'Stand circle', g: 'Signs', c: YELLOW, size: 8.7, sign: 'ring', sub: true },
});
for (const c of ['yellow', 'red', ...Object.keys(PAINTS)]) for (let n = 1; n < 10; n++) TYPES[`marking_roof_${c}_${n}`] = { n: `Point on top, ${n} letters`, g: 'Signs', c: TYPES[c].c, size: .5, sign: 'roof', kin: c, wide: n * .42, sub: true };
/* Letters at 100 %, in metres: width, height, stroke, from letter to letter, from line to line. The same numbers as in make_signs.py. */
const LETTERS = { stand: { w: .75, h: 2.4, b: .2, step: 1, line: 2.9 }, wide: { w: 1.32, h: 1.7, b: .34, step: 1.56, line: 2.14 }, yellow: { w: .3, h: 1.2, b: .075, step: .42, line: 1.6 }, red: { w: .34, h: 1.05, b: .115, step: .42, line: 1.6 }, black: { w: .3, h: 1.2, b: .075, step: .42, line: 1.6 }, white: { w: .75, h: 1.7, b: .2, step: 1, line: 2.3 } };
for (const k of [...Object.keys(PAINTS), ...WHITE_INK]) LETTERS[k] = LETTERS.yellow;
const isOpen = kind => kind === 'stand' || kind === 'wide' || kind === 'white';      // letters straight on the ground, a space is a gap
/* A small m after a digit stays small (18.3m). */
const CHARS = { m: 'meter', '.': 'dot', '-': 'dash', '/': 'slash', ' ': 'space', '↑': 'up', '←': 'left', '→': 'right', '↗': 'upright', '↖': 'upleft' };
for (const ch of '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.-/ m↑←→↗↖') for (const k of ['stand', 'wide', 'white', 'yellow', 'red', 'black', ...Object.keys(PAINTS), ...WHITE_INK]) if ('↑←→↗↖'.includes(ch) ? k === 'yellow' || k === 'black' || boxOf(k) in PAINTS : ch !== ' ' || !isOpen(k))
  TYPES[`marking_${k}_${CHARS[ch] || ch.toLowerCase()}`] = { n: `${k === 'stand' ? 'Stand number' : k === 'wide' ? 'Wide letter' : k === 'white' ? 'White letter' : k === 'red' ? 'Red box' : k === 'black' ? 'Black box' : boxOf(k) in PAINTS ? k[0].toUpperCase() + boxOf(k).slice(1) + (k in PAINTS ? ' box' : ' box, white') : 'Yellow box'} ${ch === ' ' ? '(space)' : ch}`, g: 'Signs', c: (TYPES[k] || TYPES.yellow).c, size: LETTERS[k].h, sign: k, char: ch, sub: true };
/* The same signs in other sizes: name + _s, _l or _x. */
const SIZES = { s: ['Small, 70 %', .7], '': ['Normal', 1], l: ['Large, 150 %', 1.5], x: ['Very large, 200 %', 2] };
/* Finer steps. Painted at Meiringen, measured in the photo: stand circle 17 = 128 %, red box 01-19 = 240 %. */
const FINE = { wide: [80, 90, 110, 120, 128, 140], white: [80, 120], stand: [60, 80, 90, 110, 120, 128, 140, 160, 170, 180, 190], box: [110, 120, 175, 220, 240, 270, 300], red: [110, 120, 175, 220, 240, 270, 300, 340, 380] };
for (const n of Object.values(FINE).flat()) SIZES['p' + n] = [n + ' %', n / 100];
const familyOf = id => /^(marking_)?white/.test(id) ? 'white' : /^(marking_)?wide/.test(id) ? 'wide' : id === 'stand' || id === 'paint' || /^marking_stand_/.test(id) ? 'stand' : /^(marking_(roof_)?red_|red$|rpoint$|rnum$)/.test(id) ? 'red' : 'box';
const READY = { newer: true, colours: false };      // false while the map does not have the newest signs yet
const sizesOf = id => Object.entries(SIZES).filter(([k]) => (READY.newer || !/^p3[48]0$/.test(k)) && (k[0] !== 'p' || FINE[familyOf(id)].includes(+k.slice(1)))).sort((a, b) => a[1][1] - b[1][1]);
for (const [id, t] of Object.entries(TYPES)) if (t.sign) for (const [k, [n, z]] of sizesOf(id)) TYPES[id + (k && '_' + k)] = { ...t, z, zk: k, base: id, sub: t.sub || !!k, n: t.n + (k && ', ' + n.split(',')[0].toLowerCase()) };
/* Our own lines: one colour in fixed widths, and lines of several colours. Bands: middle (right of the drawing direction is plus), width, colour. */
const WIDTHS = [10, 15, 20, 25, 30, 36, 40, 45, 50, 56, 60, 75, 90, 100, 130, 150, 180, 200], widthsOf = fam => fam === 'hold' ? [112] : /^(blue|green|orange)/.test(fam) ? (/_white$/.test(fam) ? [25, 30, 35, 40, 45, 50] : [15, 20, 25, 30, 35, 40, 45, 50]) : WIDTHS;
TYPES.marking_line_hold_112 = { ...TYPES.marking_runway_bound, n: 'Runway hold line, 1.12 m', w: 1.12, fam: 'hold', sub: true };
for (const [f, c] of [['yellow', YELLOW], ['white', WHITE], ['red', RED], ['black', BLACK]]) for (const w of WIDTHS) TYPES[`marking_line_${f}_${w}`] = { n: `${f[0].toUpperCase() + f.slice(1)} line, ${w / 100} m`, g: 'Taxi lines', c, w: w / 100, fam: f, sub: true };
for (const [id, f] of [['marking_taxi', 'yellow'], ['marking_yellow_03m', 'yellow'], ['marking_taxi_white', 'white'], ['marking_taxi_red', 'red'], ['marking_red_bar', 'red'], ['marking_runway_center', 'white'], ['marking_runway_border', 'white'], ['marking_runway_tdown', 'white'], ['marking_runway_aimp', 'white'], ['marking_runway_bound', 'hold']]) TYPES[id].fam = f;
Object.assign(TYPES.marking_line_black_100, { n: 'Black line or patch', sub: false, needs: true });
for (const [f, c] of Object.entries(PAINTS)) for (const e of ['', '_white']) for (const w of widthsOf(f + e)) TYPES[`marking_line_${f}${e}_${w}`] = { n: `${f[0].toUpperCase() + f.slice(1)} line${e && ', white edges'}` + (w === 35 ? '' : `, ${w / 100} m`), g: 'Taxi lines', c, w: w / 100, fam: f + e, sub: w !== 35, ...(e ? { bands: [[-.43 * w / 100, .14 * w / 100, WHITE], [0, .72 * w / 100, c], [.43 * w / 100, .14 * w / 100, WHITE]] } : {}) };
for (const [f, c] of Object.entries(PAINTS)) TYPES[f + '_dashes'] = { n: `${f[0].toUpperCase() + f.slice(1)} dashes`, g: 'Taxi lines', c, w: .35, tool: true, line: `marking_line_${f}_35`, cut: [3, 3] };
TYPES.marking_line_red_white = { n: 'White and red line', g: 'Taxi lines', c: WHITE, w: .45, bands: [[-.1, .25, WHITE], [.125, .2, RED]], side: 'Red is on the right when you draw.' };
TYPES.marking_line_white_red_white = { n: 'White, red, white line', g: 'Taxi lines', c: WHITE, w: .46, bands: [[-.14, .18, WHITE], [0, .1, RED], [.14, .18, WHITE]] };
/* The same lines on top of all other paint or below it: name + _top or _low. */
for (const [id, t] of Object.entries(TYPES)) if (/^marking_line_/.test(id)) for (const [s, n] of [['_top', 'on top'], ['_low', 'below']]) TYPES[id + s] = { ...t, n: t.n + ', ' + n, sub: true };
const lowOf = id => id.replace(/_(top|low)$/, ''), orderOf = id => (id.match(/_(top|low)$/) || [''])[0];
const topOf = (id, s = '_top') => { const t = TYPES[id]; return /^marking_line_/.test(id) ? lowOf(id) + s : t && t.fam && t.w < 2.1 ? `marking_line_${t.fam}_${widthsOf(t.fam).reduce((a, b) => Math.abs(b / 100 - t.w) < Math.abs(a / 100 - t.w) ? b : a)}${s}` : null; };
/* Marks in the sizes of ICAO Annex 14. q: what can be changed, as [label, value, choices]. "click" tools are placed with one click, the others are drawn. */
const ICAO = 'ICAO runway and taxi marks', CMS = WIDTHS.map(v => v / 100);
Object.assign(TYPES, {
  icao_threshold: { n: 'Threshold stripes', g: ICAO, c: WHITE, w: 1.8, tool: true, cut: [1, 1], icao: 'thr', click: true, hint: 'Click on the runway at the threshold. The number of stripes follows the runway width.',
    q: { wide: ['Runway width, m', 30], count: ['Number of stripes', 8], w: ['Stripe width, m', 1.8, CMS], len: ['Stripe length, m', 30], start: ['Start behind the threshold, m', 6], edge: ['Free at the runway edge, m', 3], side: ['Move to the right, m', 0], along: ['Move along the runway, m', 0], across: ['Line across the runway', false] } },
  icao_aiming: { n: 'Aiming point', g: ICAO, c: WHITE, w: 6, tool: true, cut: [1, 1], icao: 'aim', click: true, hint: 'Click on the runway at the threshold. The two bars go to their place by themselves, or beside the PAPI.',
    q: { dist: ['Landing distance, m', 1500], papi: ['Start at the PAPI', false], start: ['Start behind the threshold, m', 300], len: ['Bar length, m', 45], w: ['Bar width, m', 6], gap: ['Between the bars, m', 18], side: ['Move to the right, m', 0], along: ['Move along the runway, m', 0] } },
  icao_centre: { n: 'Runway centre line', g: ICAO, c: WHITE, w: .45, tool: true, cut: [1, 1], icao: 'dash', fam: undefined, ink: 'white', hint: 'Draw one line from the first stripe to the end of the last one, then Enter. Width: 0.30 small runway, 0.45 normal, 0.90 for CAT II and III.',
    q: { w: ['Width, m', .45, CMS], dash: ['Stripe, m', 30], gap: ['Gap, m', 20] } },
  icao_ladder: { n: 'Hold line, ladder', g: ICAO, c: YELLOW, w: 1.2, tool: true, cut: [1, 1], icao: 'ladder', hint: 'Draw across the taxiway, from edge to edge, then Enter. For the second hold line, farther from the runway.',
    q: { w: ['Width, m', 1.2, [1.2, 2.1]], pair: ['Between the pairs, m', 3] } },
  icao_inter: { n: 'Intermediate hold line', g: ICAO, c: YELLOW, w: .3, tool: true, cut: [1, 1], icao: 'dash', ink: 'yellow', hint: 'Draw across the taxiway where another taxiway crosses, then Enter.',
    q: { w: ['Width, m', .3, CMS], dash: ['Dash, m', .9], gap: ['Gap, m', .9] } },
  icao_enhanced: { n: 'Dashes before a hold line', g: ICAO, c: YELLOW, w: .15, tool: true, cut: [1, 1], icao: 'enh', click: true, hint: 'Click on the yellow centre line, where the hold line begins. Dashes come on both sides of it, 47 m long, away from the runway.',
    q: { start: ['Free before the hold line, m', .9], len: ['Length, m', 47], dash: ['Dash, m', 3], gap: ['Gap, m', 1], w: ['Dash width, m', .15, CMS], clear: ['Beside the centre line, m', .15], black: ['Black edge, for pale ground', false] } },
});
/* Catalogue entries with "mark" are ED's own ground decals and line assets: they go into the lines file under their own name. mark "point": box as for buildings. mark "line": wide = width in metres. */
const idOf = m => m.mark ? m.name : 'obj:' + m.name;
/* Buildings and objects, from assets/catalogue.json: type "obj:" + model name, box = [left, back, right, front, height] in metres at heading 0. */
const PICS = window.HELPER ? 'assets/' : '/assets/', OBJECTS = 'Buildings and objects', WEAR = 'Dirt and wear', MODELS = [], topView = new Map();
/* The Swiss gates: one model for each width in metres. The 6 m mesh gate is the first model and has no number. */
const GATES = [['Mesh gate, for people', 'airbase', [1.2, 2]], ['Mesh gate, for cars and trucks', 'airbase', [4, 6, 8, 10]], ['Sliding gate with bars, for cars and trucks', 'bar', [6, 8, 10]], ['Sliding gate with bars, for planes', 'bar', [15, 20, 25, 30]], ['OPEN mesh gate, for people', 'airbase_open', [1.2, 2]], ['OPEN mesh gate, for cars and trucks', 'airbase_open', [4, 6, 8, 10]], ['OPEN sliding gate, leaf on the right', 'bar_open_r', [6, 8, 10, 15, 20, 25, 30]], ['OPEN sliding gate, leaf on the left', 'bar_open_l', [6, 8, 10, 15, 20, 25, 30]]];
const gateType = (kind, w) => 'obj:swiss_' + kind.replace(/^[a-z]+/, '$&_gate') + (kind === 'airbase' && w === 6 ? '' : '_w' + Math.round(w * 10)), isGate = i => /^obj:swiss_(airbase|bar)_gate/.test(i.type);
const gateBox = (type, f) => { const s = el('select', { onchange: e => f(e.target.value) }, ...(type ? [] : [el('option', { value: '', textContent: 'Different sizes', disabled: true })]), ...GATES.map(([n, kind, W]) => el('optgroup', { label: n }, ...W.map(w => [w, gateType(kind, w)]).filter(([, t]) => TYPES[t]).map(([w, t]) => el('option', { value: t, textContent: w + ' m wide' + (kind === 'bar' ? ', bars' : kind.includes('open') ? ', open' : '') }))))); s.value = type || ''; return row('Gate size', s); };
const ARMS = 'The yellow ticks show the outside: the barbed wire leans that way.', TALL = 'Real size: 2 m high, barbed wire up to 2.3 m, one post every 2.7 m.';
function addModels(list) {
  for (const m of list) {
    const b = m.box; MODELS.push(m);
    if (m.mark === 'line') { TYPES[m.name] = { n: m.title, g: WEAR, c: m.colour || '#2b2723', w: m.wide, thing: m, sub: true, ...(m.arms ? { style: 'arms', arms: true } : {}) }; continue; }
    TYPES[idOf(m)] = { n: m.title, g: m.mark ? WEAR : OBJECTS, c: '#e58a3a', obj: m, box: b, size: Math.max(b[2] - b[0], b[3] - b[1], 1), sub: true };
  }
}
function pictureOf(m) {
  if (!m.pic.includes('t')) return null;
  let i = topView.get(m.name);
  if (!i) { i = new Image(); i.onload = draw; i.src = PICS + encodeURIComponent(m.name) + '.png'; topView.set(m.name, i); }
  return i.complete && i.naturalWidth ? i : null;
}
/* The point p seen from an object: [to its right, to its front]. */
const seenFrom = (it, p) => { const a = it.rot * Math.PI / 180, e = p[0] - it.at[0], n = p[1] - it.at[1]; return [e * Math.cos(a) - n * Math.sin(a), e * Math.sin(a) + n * Math.cos(a)]; };
const inBox = (it, p, tol) => { const b = typeOf(it).box, [x, y] = seenFrom(it, p); return x > b[0] - tol && x < b[2] + tol && y > b[1] - tol && y < b[3] + tol + (isBoard(it) ? .7 : 0); };      // the face of an upright sign is drawn in front of it
/* Lit signs from typed text, and the four PAPI lamps in a row: made of the models in the catalogue. The heading is the direction the text or the light faces. */
Object.assign(TYPES, {
  lit: { n: 'Lit sign, type the text', g: OBJECTS, c: '#e58a3a', sub: true, lit: { text: '10-28', look: 'red' } },
  papi: { n: 'PAPI, four lamps', g: OBJECTS, c: '#e58a3a', sub: true, papi: true },
});
const LOOKS = { red: 'White on red (runway)', yellow: 'Black on yellow (direction)', black: 'Yellow on black (where you are)' };
const ARROWS = { '<': 'arrow_l', '>': 'arrow_r', '^': 'arrow_f', '(': 'arrow_lf', ')': 'arrow_rf' };
function litModel(ch, look) {
  const n = look === 'red' ? 'course_' + (ch === '-' ? 'dash' : ch) : look === 'yellow' ? ARROWS[ch] || 'yellow_' + ch : ch + '_black';
  const m = MODELS.find(m => m.name.toLowerCase() === n); return m && TYPES['obj:' + m.name] ? 'obj:' + m.name : null;
}
const newObject = (type, rot, p) => ({ id: newId(), layer: 'objects', src: null, dirty: true, type, rot, at: [p[0], p[1], height(p)] });
function litItems(p, rot) {
  const { text, look } = TYPES.lit.lit, a = (rot - 90) * Math.PI / 180, L = [...text.toLowerCase()].map(ch => { const type = litModel(ch, look), b = type && TYPES[type].box; return { type, b, w: look === 'red' ? .41 : b ? b[2] - b[0] : .5 }; });
  let u = -L.reduce((s, l) => s + l.w, 0) / 2; const out = [];
  for (const l of L) { if (l.type) { const v = u + l.w / 2 + (l.b[0] + l.b[2]) / 2; out.push(newObject(l.type, rot, [p[0] + v * Math.sin(a), p[1] + v * Math.cos(a)])); } u += l.w; }
  return out;
}
const litMissing = () => [...new Set(TYPES.lit.lit.text.toLowerCase())].filter(ch => ch !== ' ' && !litModel(ch, TYPES.lit.lit.look)).join(' ');
/* The lamps shine at the aircraft that lands over the nearer end of the runway. Left and right as the pilot sees it. */
function papiItems(p) {
  let best = null; for (const i of S.items) if (/^runway_/.test(i.type) && i.pts) { const P = i.pts, z = P[P.length - 1], l = dist(P[0], z), d = nearestOnSegment(p, P[0], z).d; if (l > 100 && (!best || d < best.d)) best = { d, l, ends: dist(p, P[0]) < dist(p, z) ? [P[0], z] : [z, P[0]] }; }
  if (!best || best.d > 200) return [];
  const [a, b] = best.ends, d = [(b[0] - a[0]) / best.l, (b[1] - a[1]) / best.l], left = d[0] * (p[1] - a[1]) - d[1] * (p[0] - a[0]) > 0, type = 'obj:' + MODELS.map(m => m.name).find(n => n.toLowerCase() === (left ? 'papi_set_l' : 'papi_set_r'));
  return TYPES[type] ? [newObject(type, (Math.atan2(-d[0], -d[1]) * 180 / Math.PI + 360) % 360, p)] : [];
}
const litRot = p => S.objRot !== null ? S.objRot : (lineRot(p) + 180) % 360;
const setOf = p => S.tool === 'lamp_pair' ? pairItems(p, S.objRot !== null ? S.objRot : numberRot(p)) : S.tool === 'papi' ? papiItems(p) : litItems(p, litRot(p));
function litBox(t) {
  const h = p => el('p', { textContent: p });
  if (S.tool === 'lamp_pair') return [h('Click on the map to place it: two flush lamps side by side. Green shines along the heading, red to the other side. For a whole row take "Lights in a row, your own distance".'), row('Heading °', num(S.objRot, v => { S.objRot = (v % 360 + 360) % 360; canvas.focus(); draw(); }, { placeholder: 'auto' }))];
  if (t.papi) return [h('Click beside the runway, near the end where aircraft land, about 300 m in from that end. The lamps turn to the landing aircraft by themselves.'), h('It needs the runway for AI planes (dashed orange line). The lamps show a 3 degree approach.')];
  const note = h(''), say = () => { const m = litMissing(); note.textContent = m ? 'Not made in this colour: ' + m : ''; draw(); }, z = el('select', { onchange: e => { t.lit.look = e.target.value; say(); canvas.focus(); } }, ...Object.entries(LOOKS).map(([v, n]) => el('option', { value: v, textContent: n }))); z.value = t.lit.look;
  setTimeout(say);
  return [row('Text', el('input', { type: 'text', value: t.lit.text, size: 14, maxLength: 24, oninput: e => { t.lit.text = e.target.value; say(); } })), row('Colour', z), note, row('Heading °', num(S.objRot, v => { S.objRot = (v % 360 + 360) % 360; canvas.focus(); draw(); }, { placeholder: 'auto' })),
    h('Click on the map to place it. The heading is the direction the text faces: towards the pilot who reads it. Turn it by 180 if it faces away.'), h('Red has digits, L, R and the dash. Yellow has letters, digits and arrows: type < > ^ or ( and ) for slanted ones. Black has letters only.')];
}
/* Upright signs of our own, one model for each letter (swiss_sign_red_a, swiss_sign_black_5, ...), so any text works. In the red text | is a thin line and (-) the no-entry sign. The heading is the side the text faces. */
TYPES.board = { n: 'Upright sign, type your text', g: 'Signs', c: '#a8323f', size: 3, board: { red: '10-28', black: 'A1', red2: '', side: 'right' } };
const BOARD = { ' ': 'gap', '-': 'dash', '|': 'bar', '@': 'noentry', '=': 'end' }, BOARD_CHAR = Object.fromEntries(Object.entries(BOARD).map(([c, n]) => [n, c])), isBoard = i => /^obj:swiss_sign_(red|black)_/.test(i.type);
const boardPart = i => { const m = /^obj:swiss_sign_(red|black)_(\w+)$/.exec(i.type); return [m[1], m[2].length > 1 ? BOARD_CHAR[m[2]] : m[2].toUpperCase()]; };
const boardText = (v, look) => { const t = v.toUpperCase().replace(/\s*\|\s*/g, '|'); return look === 'red' ? t.replace(/\(-\)/g, '@').replace(/[^A-Z0-9 |@-]/g, '') : t.replace(/[^A-Z0-9 -]/g, ''); };
function boardItems(p, rot, q) {
  const red = boardText(q.red, 'red').trim(), black = boardText(q.black, 'black').trim(), reds = t => [...boardText(t || '', 'red').trim()].map(c => ['red', c]), R = [...red].map(c => ['red', c]), R2 = reds(q.red2), B = black ? ['=', ...black, '='].map(c => ['black', c]) : [], a = (rot - 90) * Math.PI / 180;
  const L = (R2.length && B.length ? [...R, ...B, ...R2] : q.side === 'left' ? [...B, ...R] : [...R, ...B]).map(([look, c]) => { const type = `obj:swiss_sign_${look}_${BOARD[c] || c.toLowerCase()}`; return { type, w: TYPES[type].box[2] - TYPES[type].box[0] }; });
  let u = -L.reduce((n, l) => n + l.w, 0) / 2; return L.map(l => { const v = u + l.w / 2; u += l.w; return newObject(l.type, rot, [p[0] + v * Math.sin(a), p[1] + v * Math.cos(a)]); });
}
/* All parts of the sign that one part belongs to, from left to right as you read it. */
function boardOf(it) {
  if (!isBoard(it)) return null; const a = (it.rot - 90) * Math.PI / 180, right = i => (i.at[0] - it.at[0]) * Math.sin(a) + (i.at[1] - it.at[1]) * Math.cos(a), out = i => (i.at[0] - it.at[0]) * Math.cos(a) - (i.at[1] - it.at[1]) * Math.sin(a), half = i => (typeOf(i).box[2] - typeOf(i).box[0]) / 2;
  const row = S.items.filter(i => isBoard(i) && Math.abs(Math.cos((i.rot - it.rot) * Math.PI / 180) - 1) < .001 && Math.abs(out(i)) < .1 && Math.abs(right(i)) < 25).sort((x, y) => right(x) - right(y)), k = row.indexOf(it), near = (x, y) => Math.abs(right(y) - right(x) - half(x) - half(y)) < .03; let m = k, n = k;
  while (m > 0 && near(row[m - 1], row[m])) m--; while (n < row.length - 1 && near(row[n], row[n + 1])) n++;
  const all = row.slice(m, n + 1), P = all.map(boardPart), text = (look, Q = P) => Q.filter(([l, c]) => l === look && c !== '=').map(([, c]) => c === '@' ? '(-)' : c).join(''), l = right(all[0]) - half(all[0]), e = right(all[all.length - 1]) + half(all[all.length - 1]), mid = (l + e) / 2;
  const first = P.findIndex(q => q[0] === 'black'), last = P.findLastIndex(q => q[0] === 'black'), both = first > 0 && last < P.length - 1;
  return { all, red: both ? text('red', P.slice(0, first)) : text('red'), red2: both ? text('red', P.slice(last + 1)) : '', black: text('black'), side: P[0][0] === 'black' && P[P.length - 1][0] === 'red' ? 'left' : 'right', rot: it.rot, at: [it.at[0] + mid * Math.sin(a), it.at[1] + mid * Math.cos(a)] };
}
const wholeOf = i => typeOf(i).sign && typeOf(i).sign !== 'entry' ? wordOf(i) : isBoard(i) ? boardOf(i).all : [i];
const chosenBoard = c => { const b = c.length && isBoard(c[0]) ? boardOf(c[0]) : null; return b && c.length === b.all.length && c.every(i => b.all.includes(i)) ? b : null; };
function boardBox(q, f) {
  const text = (k, n, hint) => row(n, el('input', { type: 'text', value: q[k], size: 14, maxLength: 20, placeholder: hint, onchange: e => f({ [k]: e.target.value }) })), side = el('select', { onchange: e => f({ side: e.target.value }) }, el('option', { value: 'right', textContent: 'right (sign on the right side)' }), el('option', { value: 'left', textContent: 'left (sign on the left side)' })); side.value = q.side;
  const ready = el('select', { onchange: e => { const [red, black, red2 = ''] = e.target.value.split('/'); f({ red, black, red2 }); } }, ...[['', 'Choose…'], ['10-28/A1', '10-28, A1'], ['25/A', '25, A'], ['A/B/A', 'A, B, A (black in the middle)'], ['25|CAT I/', '25 | CAT I'], ['25|CAT II/', '25 | CAT II'], ['25-07|CAT II/', '25-07 | CAT II'], ['25|CAT III/', '25 | CAT III'], ['B2/', 'B2'], ['(-)/', 'No entry']].map(([v, n]) => el('option', { value: v, textContent: n })));
  return [row('Example', ready), text('red', 'Red, white text', '10L-28R'), text('black', 'Black, yellow text', 'B5'), text('red2', 'Red after the black', 'empty'), ...(q.red2 && q.black ? [] : [row('Black part', side)]), el('p', { textContent: 'Letters, digits and the dash work. In the red text, | makes a thin line and (-) the no-entry sign. Leave a field empty if you do not need it. For black in the middle, fill in all three.' })];
}
/* From above an upright sign is only a thin line, so its face is drawn lying in front of it. */
function drawBoard(c, i, k) {
  const [look, ch] = boardPart(i), b = TYPES[i.type].box, w = (b[2] - b[0]) * k, h = Math.max(.8 * k, 3), ink = look === 'red' ? '#fff' : '#ffd21f';
  c.save(); c.rotate(Math.PI); c.fillStyle = look === 'red' ? '#b3202c' : '#111'; c.fillRect(-w / 2 - .3, 0, w + .6, h);
  if (look === 'black') { c.fillStyle = ink; if (ch === '=') c.fillRect(-w / 2, 0, w, h); else { c.fillRect(-w / 2 - .3, 0, w + .6, Math.max(.05 * k, .5)); c.fillRect(-w / 2 - .3, h - Math.max(.05 * k, .5), w + .6, Math.max(.05 * k, .5)); } }
  c.fillStyle = ink; c.strokeStyle = ink;
  if (ch === '|') c.fillRect(-w / 2, 0, Math.max(w, .7), h); else if (ch === '@') { c.lineWidth = .05 * k; c.beginPath(); c.arc(0, h / 2, .31 * k, 0, 7); c.stroke(); c.fillRect(-.2 * k, h / 2 - .05 * k, .4 * k, .1 * k); }
  else if (/[A-Z0-9-]/.test(ch) && k > 4) { c.font = `bold ${.56 * k}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(0, h / 2 + .03 * k); c.scale(.92, 1); c.fillText(ch, 0, 0); c.restore(); }
  c.fillStyle = '#555'; c.fillRect(-w / 2 - .3, -Math.max(.08 * k, 1), w + .6, Math.max(.08 * k, 1)); c.restore();
}
/* See-through buildings: only the fill gets thin; outline, door side and door numbers stay. The lines are then drawn over the building and are clicked first. */
let seeBuildings = localStorage.seeBuildings === '1';
const clearOf = t => seeBuildings && !!t.obj && !t.obj.mark;
function drawObject(c, t, k) {
  if (t.obj.tile) return drawBoard(c, { type: 'obj:' + t.obj.name }, k);
  const [l, b, r, f] = t.box, x = l * k, y = -f * k, w = Math.max((r - l) * k, 3), h = Math.max((f - b) * k, 3), i = w > 6 && h > 6 && pictureOf(t.obj);
  const full = c.globalAlpha; if (c === ctx && clearOf(t)) c.globalAlpha = full * .25;
  if (i) c.drawImage(i, x, y, w, h); else { c.globalAlpha *= .75; c.fillRect(x, y, w, h); c.globalAlpha /= .75; }
  c.globalAlpha = full;
  c.lineWidth = 1.2; c.strokeStyle = t.c; c.strokeRect(x, y, w, h);
  if (t.obj.front) drawFront(c, t.obj, x, y, w, h);
  if (t.obj.doors) drawDoors(c, t.obj.doors, k);
}
/* The front of a building: a green edge on the side with the door, an arrow out of it and, from near, the word. front = sides at heading 0: n, e, s, w. */
function drawFront(c, m, x, y, w, h) {
  const big = Math.max(w, h); if (big < 7) return;
  const thick = Math.min(6, Math.max(3, big / 25)), long = Math.min(26, Math.max(9, big / 5));
  c.save(); c.globalAlpha = 1; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const d of m.front) {
    const [nx, ny] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[d], mx = x + w / 2 + nx * w / 2, my = y + h / 2 + ny * h / 2, hx = ny ? w / 2 : 0, hy = nx ? h / 2 : 0, tx = mx + nx * long, ty = my + ny * long, q = long * .42;
    c.beginPath(); c.moveTo(mx - hx, my - hy); c.lineTo(mx + hx, my + hy); c.moveTo(mx, my); c.lineTo(tx, ty); c.moveTo(tx - nx * q + ny * q, ty - ny * q + nx * q); c.lineTo(tx, ty); c.lineTo(tx - nx * q - ny * q, ty - ny * q - nx * q);
    c.lineWidth = thick + 3; c.strokeStyle = '#06270fcc'; c.stroke(); c.lineWidth = thick; c.strokeStyle = '#2ee650'; c.stroke();
    if (big < 60) continue;
    const g = c.getTransform(); c.save(); c.translate(tx + nx * 18, ty + ny * 12); c.rotate(-Math.atan2(g.b, g.a)); c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = '#06270f'; c.strokeText(m.door, 0, 0); c.fillStyle = '#7dff95'; c.fillText(m.door, 0, 0); c.restore();
  }
  c.restore();
}
/* The door numbers of a hangar, each in the middle of its bay (metres to the right of the building's middle), upright whatever way the building faces. */
function drawDoors(c, doors, k) {
  const size = Math.min(18, 9 * k); if (size < 8) return;
  c.save(); c.globalAlpha = 1; c.font = `bold ${size}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(3, size / 4); c.strokeStyle = '#0a1e32'; c.fillStyle = '#fff';
  doors.forEach((u, i) => { c.save(); c.translate(u * k, 0); const g = c.getTransform(); c.rotate(-Math.atan2(g.b, g.a)); c.strokeText(i + 1, 0, 0); c.fillText(i + 1, 0, 0); c.restore(); });
  c.restore();
}
/* Parking spots for aircraft and the routes between them: ED's own sizes. The aircraft comes in along the route, which ends 1.65 m before the middle of the spot. */
const TAXI = 'Taxi routes and stands', BLUE = '#5fd3e8', IN = 1.65;
const SPOTS = ['10_25x15_25m', '12_5x18_5m_shelter', '14x20m', '14x20m_shelter', '15x21m', '15x21m_shelter', '18x20m', '18x20m_shelter', '22x26m', '22x26m_shelter', '24x26m', '24x26m_shelter', '34x42m_shelter', '36x36m', '38x40m', '40x40m', '41x41m', '52x60m', '60x60m', '61x61m', '15x18m_heli', '17x20m_heli', '23x30m_heli', '34x42m_heli'];
const ROUTES = ['10_25', '12_5', '14', '15', '17', '18', '22', '23', '24', '34', '36', '38', '40', '41', '52', '60', '61'].map(w => 'taxiway_' + w + 'm');
const metres = s => s.replace(/_(?=\d)/g, '.').replace('x', ' x ').replace(/m(?=_|$)/, ' m').replace('_shelter', ', in a shelter').replace('_heli', ', helicopter');
Object.assign(TYPES, {
  spot: { n: 'Parking spot with route', g: TAXI, c: BLUE, w: .3, park: { stand: 'stand_15x21m', count: 1, apart: 16 } },
  solo: { n: 'Parking spot alone', g: TAXI, c: BLUE, size: 6, arrow: true, solo: 'stand_15x21m', turn: null },
  route: { n: 'Taxi route', g: TAXI, c: BLUE, w: .3, route: 'taxiway_15m' },
  strip: { n: 'Runway for AI planes', g: TAXI, c: '#ff9d3c', w: .3, route: 'runway_60m', strip: true },
  net: { n: 'Taxi routes from yellow lines', g: TAXI, c: BLUE, w: .3, auto: true, net: { main: 'taxiway_22m', end: 'taxiway_15m' } },
  helispot: { n: 'Helicopter spot, no route', g: TAXI, c: BLUE, size: 6, spot: 'stand_17x20m_heli_na', hint: 'Click in the middle of the helipad. No taxi route is needed.' },
});
for (const [id, n] of [['takeoff_landing', 'start and land'], ['takeoff', 'start only'], ['landing', 'land only'], ['no_outlet', 'start and land, no taxi route'], ['takeoff_no_outlet', 'start only, no taxi route'], ['landing_no_outlet', 'land only, no taxi route']]) TYPES['rwy_point_' + id] = { n: 'AI runway end: ' + n, g: TAXI, c: '#ff9d3c', size: 6, sub: true };
const HELI = ['15x18m', '17x20m', '23x30m', '34x42m'].map(v => 'stand_' + v + '_heli_na');
for (const h of HELI) TYPES[h] = { n: 'Helicopter spot ' + metres(h.slice(6, -8)) + ', no route', g: TAXI, c: BLUE, size: 6, arrow: true, sub: true };
for (const [id, n, c] of [['taxi_spot_green', 'Taxi centre lights, green', '#27d17c'], ['afb_spot_red', 'Runway end lights, red', '#ff4136'], ['emb_afb_spot_red', 'Runway end lights, red, flush', '#ff4136'], ['afb_spot_red_green', 'Threshold and end lights, green and red', '#27d17c'], ['app_spot_red_inline', 'Approach red, in line', '#ff4136'], ['app_flash_white', 'Approach flash lights', '#fff'],
  ['emb_spot_white_yellow_30m', 'Runway lights, white and yellow, 30 m', '#ffe27a'], ['emb_spot_white_yellow_60m', 'Runway lights, white and yellow, 60 m', '#ffe27a'], ['emb_spot_white_red_30m', 'Runway lights, white and red, 30 m', '#ff9b94'], ['emb_spot_white_red_60m', 'Runway lights, white and red, 60 m', '#ff9b94'], ['emb_spot_red_yellow_30m', 'Runway lights, red and yellow, 30 m', '#ff9d3c'], ['emb_spot_red_yellow_60m', 'Runway lights, red and yellow, 60 m', '#ff9d3c']]) TYPES[id] = { n, g: 'Lights', c, ...(/_[0-9]+m$/.test(id) ? { gap: +/([0-9]+)m$/.exec(id)[1] } : {}) };
/* Runway lamps as single objects, for distances ED's light lines do not have (they have 30 and 60 m only). */
const LAMPS = [['white_white', 'White both ways'], ['white_yellow', 'White and yellow'], ['white_red', 'White and red'], ['red_yellow', 'Red and yellow']];
const LAMP_ROWS = [...LAMPS, ['taxi_omni_blue', 'Blue, taxiway edge'], ['taxi_spot_green', 'Green, taxiway centre, flush'], ['afb_spot_green', 'Green, threshold'], ['afb_spot_red', 'Red, runway end'], ['afb_spot_red_green', 'Green and red, threshold and end'], ['pair', 'Green and red, flush, two lamps'], ['app_spot_white', 'White, approach'], ['emb_app_spot_white', 'White, approach, flush'], ['app_spot_red', 'Red, approach'], ['emb_app_spot_red', 'Red, approach, flush'], ['emb_app_spot_green', 'Green, approach, flush']];
/* Which lamp stands in the row and how it is turned from the drawing direction: threshold and end lamps shine to the left of the line, approach lamps along it, as ED's light lines do. */
const lampOf = k => k === 'pair' ? 'obj:emb_app_spot_green' : LAMPS.some(l => l[0] === k) ? 'obj:emb_spot_' + k : 'obj:' + k, lampTurn = k => k === 'pair' || /^afb_/.test(k) ? -90 : /^(app|emb_app|taxi)_/.test(k) ? 0 : 180;
/* There is no flush lamp with green and red in ED's set: a green one and a red one, 0.7 m apart, that shine in opposite directions. */
const PAIR = .35, pairItems = (p, rot) => { const a = rot * Math.PI / 180, d = [Math.cos(a) * PAIR, -Math.sin(a) * PAIR]; return [newObject('obj:emb_app_spot_green', rot, [p[0] - d[0], p[1] - d[1]]), newObject('obj:emb_app_spot_red', (rot + 180) % 360, [p[0] + d[0], p[1] + d[1]])]; };
TYPES.lamp_pair = { n: 'Flush lamps, green one side, red the other', g: 'Lights', c: '#27d17c', papi: true };
TYPES.lamp_one = { n: 'Single runway light', g: 'Lights', c: '#fff' };
TYPES.lamp_row = { n: 'Lights in a row, your own distance', g: 'Lights', c: '#fff', w: .3, tool: true, cut: [1, 1], icao: 'lamps', hint: 'Choose the lamp and the distance. Draw from the first lamp to the last one, then Enter. The first lamp stands at the start, the others follow. The arrows show where they shine.',
  q: { every: ['Distance between the lamps, m', 100], kind: ['Lamp', 'white_white', LAMP_ROWS], turn: ['Shine the other way round', false] } };
const RUNWAYS = ['20', '25', '30', '45', '50', '60', '65'].map(w => 'runway_' + w + 'm');
for (const r of RUNWAYS) TYPES[r] = { n: 'Runway for AI planes, ' + metres(r.slice(7)), g: TAXI, c: '#ff9d3c', w: .3, sub: true };
for (const s of SPOTS) TYPES['stand_' + s] = { n: 'Parking spot ' + metres(s), g: TAXI, c: BLUE, size: 6, arrow: true, sub: true };
for (const r of ROUTES) TYPES[r] = { n: 'Taxi route ' + metres(r.slice(8)) + ' wide', g: TAXI, c: BLUE, w: .3, sub: true };
const isTaxi = t => !!TYPES[t] && TYPES[t].g === TAXI, routeOf = stand => 'taxiway_' + /^stand_([\d_]+)x/.exec(stand)[1] + 'm';
const GROUPS = ['Taxi lines', 'Hold lines', 'Runway', ICAO, 'Symbols', 'Signs', 'Lights', OBJECTS, WEAR];
/* The real buildings of the map: a mode, so they are never in the way while drawing. */
const REAL = 'Real buildings'; TYPES.real = { n: REAL, g: REAL, c: '#cdb4ff', auto: true, sub: true, real: true };
const typeOf = it => TYPES[it.type] || {
  n: it.type.replace(/_/g, ' '), c: it.layer === 'taxi' ? '#5fd3e8' : '#9a8f7d', w: .3,
  g: it.layer === 'taxi' ? TAXI : it.layer === 'objects' ? OBJECTS : it.layer === 'real' ? REAL : 'Other', size: 6 };
const groupOf = it => typeOf(it).g;
const isLight = t => TYPES[t] && TYPES[t].g === 'Lights';

/* ---------- state ---------- */
const S = {
  code: null, base: {}, ground: [], items: [], undo: [], redo: [], sel: new Set(), point: null, tool: null, draft: null,
  hidden: new Set(), locked: new Set(['g:' + TAXI]), closed: new Set(GROUPS.concat('Other', TAXI)), layers: [],
  view: { e: 0, n: 0, k: 1 }, mouse: null, snap: null, drag: null, number: '04', button: null, kept: {}, apart: 5, copies: 1, step: [3, -3], wide: {}, signSize: { ...Object.fromEntries(WHITE_INK.flatMap(k => [[k, 'p175'], [k[0] + 'wpoint', 'p175']])), mixed: 'x', stand: 'p128', paint: 'p80', red: 'p240', yellow: 'l', black: 'l', ypoint: 'l', rpoint: 'l', rnum: 'l', bpoint: 'l', gpoint: 'l', opoint: 'l', blue: 'l', green: 'l', orange: 'l', white: '', marking_no_vehicles: '', marking_no_entry: 'p110' }, saveTimer: 0, edits: 0, tileError: false, objRot: null, real: [], realSel: new Set(),
};
let nextId = 1;
const newId = () => 'n' + Date.now().toString(36) + (nextId++);
const byId = id => S.items.find(i => i.id === id);
const chosen = () => S.items.filter(i => S.sel.has(i.id));
const visible = it => it.layer !== 'real' && !S.hidden.has(it.id) && !S.hidden.has('g:' + groupOf(it));
const editable = it => it.layer !== 'real' && (it.layer !== 'taxi' || S.layers.includes('taxi') && isTaxi(it.type)) && !S.locked.has(it.id) && !S.locked.has('g:' + groupOf(it));

/* ---------- geometry ---------- */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function nearestOnSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy;
  const t = q ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q)) : 0;
  const c = lerp(a.slice(0, 3), b.slice(0, 3), t);
  return { t, p: c, d: dist(p, c) };
}
/* Smooth lines keep a few control points; pt[3] = 1 marks a hard corner, pt[4] = radius of a rounded corner,
   pt[5], pt[6] = pen handle (metres, forward along the line); pt[7], pt[8] = backward handle, its mirror image where they are missing. */
const curves = new WeakMap();
function path(it) {
  if (it.pts.length < 3 && !(it.smooth && it.pts.some(bent)) || !it.smooth && !it.pts.some(p => p[4])) return it.pts;
  let out = curves.get(it);
  if (!out) { out = rounded(it, it.smooth ? spline(it.pts) : { out: it.pts.map(p => p.slice(0, 3)), at: it.pts.map((_, i) => i) }); curves.set(it, out); }
  return out;
}
const isCorner = (it, i) => i > 0 && i < it.pts.length - 1 && !!(!it.smooth || it.pts[i][3]);
/* Turning angle at a point, and the unit direction into the inside of the bend. */
function bend(p, q, r) {
  const a = dist(p, q) || 1, b = dist(q, r) || 1, u = [(p[0] - q[0]) / a, (p[1] - q[1]) / a], v = [(r[0] - q[0]) / b, (r[1] - q[1]) / b];
  const l = Math.hypot(u[0] + v[0], u[1] + v[1]);
  return { turn: Math.PI - Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), dir: l > 1e-6 ? [(u[0] + v[0]) / l, (u[1] + v[1]) / l] : [0, 0] };
}
/* Replace each corner that has a radius by an arc. Two corners share the line between them. */
function rounded(it, { out, at }) {
  const cut = it.pts.map((p, i) => {
    if (!isCorner(it, i) || !p[4]) return 0;
    const turn = bend(out[at[i] - 1], out[at[i]], out[at[i] + 1]).turn;
    const room = j => lengthOf(out.slice(Math.min(at[i], at[j]), Math.max(at[i], at[j]) + 1)) * (isCorner(it, j) && it.pts[j][4] ? .5 : 1) * .98;
    return turn < .02 || turn > 3.1 ? 0 : Math.min(p[4] * Math.tan(turn / 2), room(i - 1), room(i + 1));
  });
  const walk = (k, dir, d) => {                                 // point at distance d along the line, and the next index after it
    for (;;) { const l = dist(out[k], out[k + dir]); if (l >= d || !out[k + 2 * dir]) return { p: lerp(out[k], out[k + dir], Math.min(1, d / (l || 1))), k: k + dir }; d -= l; k += dir; }
  };
  const res = []; let from = 0;
  cut.forEach((d, i) => {
    if (!d) return;
    const c = out[at[i]], a = walk(at[i], -1, d), b = walk(at[i], 1, d), w = Math.cos(bend(a.p, c, b.p).turn / 2);
    for (let k = from; k <= a.k; k++) res.push(out[k]);
    const n = Math.max(6, Math.min(60, Math.ceil(2 * d)));
    for (let s = 0; s <= n; s++) { const t = s / n, x = (1 - t) ** 2, y = 2 * t * (1 - t) * w, z = t * t; res.push(c.map((_, j) => (x * a.p[j] + y * c[j] + z * b.p[j]) / (x + y + z))); }
    from = b.k;
  });
  for (let k = from; k < out.length; k++) res.push(out[k]);
  return res;
}
/* c mirrored across the middle of a-b: it continues the circle through a, b and c, so ends keep curving. */
function mirrored(a, b, c) {
  const d = [b[0] - a[0], b[1] - a[1]], q = d[0] * d[0] + d[1] * d[1] || 1, t = 2 * ((c[0] - (a[0] + b[0]) / 2) * d[0] + (c[1] - (a[1] + b[1]) / 2) * d[1]) / q;
  return [c[0] - t * d[0], c[1] - t * d[1], a[2]];
}
const bent = p => !!(p[5] || p[6] || p[7] || p[8]);
/* Handles of point i as [forward, backward]. A curve point without its own handles gets the ones its neighbours suggest. */
function handlesOf(P, i) {
  const p = P[i], a = P[i - 1], b = P[i + 1];
  if (bent(p)) return [[p[5] || 0, p[6] || 0], p.length > 7 ? [p[7] || 0, p[8] || 0] : [-p[5], -p[6]]];
  if (p[3] || !a || !b) return [[0, 0], [0, 0]];
  const l = dist(a, b) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], f = dist(p, b) / 3, r = dist(p, a) / 3;
  return [[u[0] * f, u[1] * f], [-u[0] * r, -u[1] * r]];
}
const withHandles = (p, f, b) => f[0] || f[1] || b[0] || b[1] ? [p[0], p[1], p[2], 0, 0, ...f, ...b] : [p[0], p[1], p[2], 1, 0];
const flip = P => [...P].reverse().map(p => bent(p) ? withHandles(p, ...handlesOf([p], 0).reverse()) : p);
/* A finished pen drawing: without any curve it is a plain straight-line drawing. */
const penLine = P => P.some((p, i) => bent(p) || !p[3] && i > 0 && i < P.length - 1) ? { smooth: true, pts: P } : { smooth: false, pts: P.map(p => [p[0], p[1], p[2], 0, p[4] || 0]) };
function spline(P) {
  const out = [P[0].slice(0, 3)], at = [0];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1];
    if (bent(a) || bent(b)) {
      const f = handlesOf(P, i)[0], r = handlesOf(P, i + 1)[1], c = [a[0] + f[0], a[1] + f[1]], d = [b[0] + r[0], b[1] + r[1]];
      if (!f[0] && !f[1] && !r[0] && !r[1]) { out.push(b.slice(0, 3)); at.push(out.length - 1); continue; }
      const n = Math.max(6, Math.min(80, Math.ceil(dist(a, c) + dist(c, d) + dist(d, b))));
      for (let s = 1; s <= n; s++) { const t = s / n, u = 1 - t; out.push([0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * c[k] + 3 * u * t * t * d[k] + t * t * t * b[k]).concat(a[2] + (b[2] - a[2]) * t)); }
      at.push(out.length - 1); continue;
    }
    const before = i > 0 && !a[3], after = i + 2 < P.length && !b[3], straight = (u, v) => u.map((x, k) => 2 * x - v[k]);
    const p0 = before ? P[i - 1] : after ? mirrored(a, b, P[i + 2]) : straight(a, b);
    const p3 = after ? P[i + 2] : before ? mirrored(b, a, P[i - 1]) : straight(b, a);
    const t = [0]; [p0, a, b, p3].reduce((q, r) => (t.push(t[t.length - 1] + Math.max(1e-4, Math.sqrt(dist(q, r)))), r));
    const steps = Math.max(2, Math.min(60, Math.ceil(dist(a, b) / 1.0)));
    for (let s = 1; s <= steps; s++) {
      const u = t[1] + (t[2] - t[1]) * s / steps, mix = (x, y, ta, tb) => lerp(x, y, (u - ta) / (tb - ta));
      const A1 = mix(p0, a, t[0], t[1]), A2 = mix(a, b, t[1], t[2]), A3 = mix(b, p3, t[2], t[3]);
      out.push(mix(mix(A1, A2, t[0], t[2]), mix(A2, A3, t[1], t[3]), t[1], t[2]).slice(0, 3));
    }
    at.push(out.length - 1);
  }
  return { out, at };
}
const lengthOf = P => P.reduce((s, p, i) => i ? s + dist(p, P[i - 1]) : 0, 0);
function simplify(P, tol) {
  const keep = new Set([0, P.length - 1]), todo = [[0, P.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(); let worst = 0, k = -1;
    for (let i = a + 1; i < b; i++) { const d = nearestOnSegment(P[i], P[a], P[b]).d; if (d > worst) { worst = d; k = i; } }
    if (worst > tol) { keep.add(k); todo.push([a, k], [k, b]); }
  }
  return P.filter((_, i) => keep.has(i));
}
function parallel(P, d) {
  return P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
    let n = i === 0 ? [v[1] / lv, -v[0] / lv] : i === P.length - 1 ? [u[1] / lu, -u[0] / lu]
      : [u[1] / lu + v[1] / lv, -u[0] / lu - v[0] / lv];
    const l = Math.hypot(...n) || 1; n = [n[0] / l, n[1] / l];
    const m = i && i < P.length - 1 ? Math.min(2, 1 / Math.max(.3, n[0] * u[1] / lu - n[1] * u[0] / lu)) : 1;
    return [p[0] + n[0] * d * m, p[1] + n[1] * d * m, ...p.slice(2)];
  });
}
function centre(items) {
  const P = items.flatMap(i => i.pts || [i.at]), e = P.map(p => p[0]), n = P.map(p => p[1]);
  return [(Math.min(...e) + Math.max(...e)) / 2, (Math.min(...n) + Math.max(...n)) / 2];
}
function height(p) {
  let best = Infinity, up = 0;
  for (const it of S.items) {
    if (it.layer === 'taxi') continue;
    for (const q of it.pts || [it.at]) { const d = dist(p, q); if (d < best) { best = d; up = q[2]; } }
  }
  for (const q of S.ground) { const d = dist(p, q); if (d < best) { best = d; up = q[2]; } }      // heights known without any object
  return up;
}

/* ---------- map projection: UTM 32N <-> degrees (WGS84), Swiss grid for the readout ---------- */
const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F), EP = E2 / (1 - E2), K0 = .9996, L0 = 9 * Math.PI / 180;
function toUtm(lon, lat) {
  const s = Math.sin(lat), c = Math.cos(lat), t = Math.tan(lat), N = A / Math.sqrt(1 - E2 * s * s), T = t * t, C = EP * c * c, a = (lon - L0) * c;
  const M = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * lat - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * lat)
    + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * lat) - 35 * E2 ** 3 / 3072 * Math.sin(6 * lat));
  return [K0 * N * (a + (1 - T + C) * a ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP) * a ** 5 / 120) + 5e5,
    K0 * (M + N * t * (a * a / 2 + (5 - T + 9 * C + 4 * C * C) * a ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * EP) * a ** 6 / 720))];
}
function toLonLat(x, y) {
  let lat = y / K0 / 6367449, lon = L0;                       // Newton steps on the forward formula
  for (let i = 0; i < 6; i++) {
    const [e, n] = toUtm(lon, lat);
    lat += (y - n) / (K0 * 6367449); lon += (x - e) / (K0 * 6378137 * Math.cos(lat));
  }
  return [lon, lat];
}
function swissGrid(lon, lat) {
  const p = (lat * 648000 / Math.PI - 169028.66) / 1e4, l = (lon * 648000 / Math.PI - 26782.5) / 1e4;
  return [2600072.37 + 211455.93 * l - 10938.51 * l * p - .36 * l * p * p - 44.54 * l ** 3,
    1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3];
}

/* ---------- photo tiles: swisstopo SWISSIMAGE, and for Bellegarde in France the BD ORTHO of IGN (open licence, both in the same tile grid) ---------- */
const PHOTOS = {
  swiss: { by: 'swisstopo', credit: 'Photo © swisstopo', top: 20, url: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg` },
  french: { by: 'French (IGN)', credit: 'Photo: IGN', top: 19, url: (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM_0_19&TILEMATRIX=${z}&TILECOL=${x}&TILEROW=${y}` },
};
const photo = () => PHOTOS[S.code === 'LFHN' ? 'french' : 'swiss'];
const tiles = new Map();
const tileLL = (z, x, y) => [(x / 2 ** z * 2 - 1) * Math.PI, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z)))];
const tileLocal = (z, x, y) => { const [e, n] = toUtm(...tileLL(z, x, y)); return [e - ORIGIN_E, n - ORIGIN_N]; };
function tile(z, x, y) {
  const from = photo(), key = from.by + '/' + z + '/' + x + '/' + y;
  let t = tiles.get(key);
  if (!t) {
    const img = new Image();
    t = { img, ok: false, a: tileLocal(z, x, y), b: tileLocal(z, x + 1, y), c: tileLocal(z, x, y + 1) };
    img.onload = () => { t.ok = true; if (S.tileError) { S.tileError = false; message(''); } draw(); };
    img.onerror = () => { t.bad = true; if (!S.tileError) { S.tileError = true; message('The ' + from.by + ' photo is not loading. Check the internet connection. You can keep drawing.'); } };
    img.crossOrigin = 'anonymous'; img.src = from.url(z, x, y);
    tiles.set(key, t);
    if (tiles.size > 900) tiles.delete(tiles.keys().next().value);
  }
  return t;
}
/* Older photos: swisstopo "SWISSIMAGE Zeitreise". The years of each airport come from swisstopo's own list (29 Dec 2026): a = colour, 10 cm, b = colour, 25 cm, c = colour, 50 cm, no letter = black and white, 50 cm.
   Their tiles are complete only in the Swiss grid, so these are placed from Swiss coordinates. */
const OLD_YEARS = { LSMA: '1926 1944 1962 1969 1975 1976 1981 1987 1993 1998c 2000c 2004c 2007c 2010b 2013b 2016b 2018a 2021a 2024a', LSPM: '1942 1943 1961 1970 1975 1977 1983 1989 1995 1999c 2001 2005c 2006c 2009c 2012c 2015b 2018b 2021b', LSPA: '1935 1945 1954 1965 1972 1978 1984 1990 1996 1998c 2000c 2002c 2005b 2008b 2011b 2014b 2019a 2022a 2025a', LSZD: '1943 1945 1958 1962 1971 1974 1977 1983 1989 1995 1999c 2001 2004c 2006c 2009b 2012b 2015b 2018a 2021a 2024a', LSZE: '1940 1942 1954 1963 1967 1972 1978 1984 1989 1996 1998c 2002c 2005c 2008c 2011b 2014b 2019a 2022a 2025a', LSTB: '1937 1954 1968 1975 1981 1987 1993 1997 1998c 2000c 2004c 2007b 2010b 2011b 2013b 2016b 2017a 2018a 2020a 2023a 2024a', LSZB: '1931 1934 1938 1947 1953 1959 1963 1969 1972 1975 1981 1987 1993 1997 1998c 2000c 2004c 2007b 2010b 2013b 2016b 2018a 2021a 2024a', LSGB: '1935 1938 1943 1955 1956 1957 1969 1974 1980 1986 1992 1998c 2000c 2004c 2007c 2010b 2013b 2016b 2017a 2020a 2023a', LSZP: '1929 1937 1946 1951 1958 1959 1968 1976 1982 1987 1994 1998c 2000c 2004c 2005c 2007b 2011b 2014b 2018a 2021a 2024a', LSZF: '1930 1943 1952 1966 1970 1976 1982 1988 1994 1998c 2000c 2002c 2006b 2007c 2010b 2013b 2016b 2018a 2021a 2024a', LSZQ: '1936 1959 1970 1975 1981 1987 1994 1998c 2000c 2004c 2005c 2009b 2011b 2014b 2017a 2020a 2023a', LSZC: '1926 1943 1954 1956 1969 1975 1976 1981 1987 1993 1998c 2000c 2004c 2006b 2007c 2010b 2013b 2016b 2018a 2021a 2024a', LSZU: '1931 1943 1951 1962 1970 1976 1982 1987 1988 1994 1998c 2000c 2002c 2006b 2007c 2010b 2013b 2016b 2018a 2021a 2024a', LSZJ: '1936 1959 1970 1976 1982 1987 1994 1998c 2000c 2004c 2005c 2008b 2011b 2014b 2018a 2021a 2024a', LSPD: '1937 1949 1953 1959 1964 1970 1976 1982 1988 1994 1998c 2000c 2004c 2005c 2009b 2011b 2014b 2018a 2021a 2024a', LSMD: '1931 1932 1943 1944 1951 1954 1962 1966 1970 1972 1976 1978 1984 1987 1990 1994 1996 1998c 2000c 2002c 2006b 2007c 2010b 2013b 2016b 2019a 2022a 2025a', LSGE: '1929 1943 1952 1968 1972 1974 1981 1987 1993 1997 1998c 2000c 2004c 2007b 2010b 2013b 2016b 2017a 2020a 2023a', LSME: '1931 1951 1965 1971 1976 1982 1987 1994 1998c 2000c 2002c 2004c 2006b 2007c 2010b 2013b 2016b 2018a 2021a 2024a', LSZI: '1930 1942 1947 1953 1965 1969 1976 1982 1988 1994 1998c 2000c 2004c 2006b 2009b 2012b 2015b 2018a 2021a 2024a', LSFR: '1944 1960 1968 1969 1974 1975 1977 1981 1987 1993 1997 1998c 2000c 2004c 2007c 2009c 2010b 2011b 2012c 2013b 2015b 2016b 2018b 2021b 2024b', LSGG: '1932 1954 1957 1967 1973 1974 1980 1986 1991 1992 1998c 2004c 2006b 2009b 2012b 2015b 2017a 2020a 2023a 2026a', LSZG: '1929 1937 1947 1951 1958 1970 1976 1982 1987 1994 1998c 2004c 2005c 2008b 2011b 2014b 2018a 2021a 2024a', LSGT: '1930 1943 1952 1968 1974 1981 1987 1993 1997 1998c 2000c 2004c 2007c 2010b 2013b 2016b 2017a 2020a 2023a', LSZN: '1931 1943 1953 1962 1970 1976 1982 1987 1988 1994 1998c 2000c 2002c 2006b 2007c 2010b 2013b 2016b 2019a 2022a 2025a', LSMI: '1946 1960 1961 1970 1977 1981 1987 1993 1998c 2004c 2006c 2009b 2012b 2015b 2018a 2021a 2024a', LSPG: '1944 1962 1969 1975 1976 1981 1987 1993 1998c 2000c 2004c 2007c 2010b 2013b 2016b 2018a 2021a 2024a', LSGC: '1936 1955 1959 1968 1970 1974 1976 1982 1987 1994 1997 1998c 2000c 2004c 2005c 2008b 2011b 2014b 2017a 2020a 2023a', LSGP: '1933 1954 1963 1968 1973 1974 1980 1985 1991 1992 1998c 2000c 2004c 2006b 2009b 2012b 2015b 2017a 2020a 2023a 2026a', LSPL: '1930 1942 1951 1953 1958 1965 1970 1976 1981 1987 1994 1998c 2000c 2004c 2006c 2008b 2009b 2012b 2015b 2018a 2021a 2024a', LSGL: '1933 1944 1952 1957 1963 1968 1973 1974 1980 1986 1991 1992 1998c 2000c 2004c 2006b 2007b 2009b 2011b 2012b 2015b 2017a 2020a 2023a', LSZL: '1943 1948 1954 1958 1962 1967 1971 1977 1983 1989 1995 1999c 2001 2004c 2006c 2009b 2012b 2015b 2018a 2021a 2024a', LSML: '1934 1939 1948 1962 1965 1971 1977 1983 1989 1995 1999c 2001 2004c 2006c 2009b 2012b 2015b 2018b 2021b 2024b', LSZT: '1935 1945 1955 1966 1972 1978 1984 1990 1996 1998c 2000c 2002c 2005b 2008b 2011b 2014b 2019a 2022a 2025a', LSZA: '1933 1944 1945 1950 1958 1966 1977 1983 1989 1995 1999c 2001c 2004c 2006c 2009b 2012b 2015b 2018a 2021a 2024a', LSZO: '1931 1942 1953 1965 1971 1976 1982 1987 1994 1998c 2000c 2002c 2006b 2007c 2009b 2010b 2012b 2013b 2016b 2018a 2021a 2024a', LSMM: '1927 1940 1960 1961 1975 1976 1980 1981 1987 1993 1998c 2004c 2006c 2009b 2012b 2013b 2015b 2016b 2018a 2021a', LSZM: '1945 1954 1960 1963 1971 1972 1978 1983 1989 1996 1998c 2002c 2006b 2007c 2008c 2010b 2013b 2016b 2019a 2022a 2025a', LSTR: '1932 1953 1960 1968 1974 1980 1986 1990 1997 1998c 2000c 2004c 2005c 2007b 2009b 2011b 2014b 2017a 2020a 2023a', LSTO: '1934 1954 1968 1974 1979 1985 1990 1997 1998c 2000c 2004c 2005c 2008b 2011b 2014b 2017a 2020a 2023a', LSPU: '1960 1961 1968 1977 1981 1987 1994 1999c 2001 2005c 2006c 2009b 2012b 2015b 2017b 2020a 2023b', LSGN: '1935 1946 1953 1968 1975 1981 1987 1993 1997 1998c 2000c 2004c 2005c 2007b 2008b 2010b 2011b 2013b 2014b 2016b 2017a 2020a 2023a', LSPO: '1930 1939 1951 1964 1970 1976 1982 1987 1988 1994 1998c 2000c 2004c 2006b 2009b 2012b 2015b 2018a 2021a 2024a', LSMP: '1935 1954 1968 1975 1981 1987 1993 1997 1998c 2000c 2004c 2007b 2010b 2013b 2016b 2017a 2020a 2023a', LSTA: '1941 1958 1969 1972 1975 1981 1987 1993 1999c 2005c 2008c 2011b 2014b 2017a 2020a 2023a', LSGR: '1944 1958 1960 1969 1975 1977 1981 1987 1993 1997 1998c 2000c 2004c 2007c 2009c 2010b 2012b 2013b 2016b 2018b 2021b 2024b', LSGK: '1931 1939 1960 1965 1966 1969 1974 1980 1985 1992 1998 1999c 2000c 2004c 2007c 2010b 2013b 2016b 2017b 2018b 2021b 2024b', LSZS: '1954 1959 1971 1972 1978 1979 1985 1991 1998 2000c 2003c 2006c 2009c 2012b 2015b 2019b 2022b 2025b', LSXV: '1933 1938 1946 1948 1962 1968 1971 1977 1983 1989 1995 1999c 2001 2004c 2006c 2009b 2012c 2015b 2019b 2022b 2025b', LSPF: '1931 1945 1954 1966 1971 1976 1982 1988 1994 1998c 2000c 2002c 2005b 2007c 2008b 2010b 2013b 2016b 2019a 2022a 2025a', LSZX: '1932 1951 1954 1960 1971 1978 1983 1989 1996 1998c 2002c 2006b 2007c 2008c 2010b 2013b 2016b 2019a 2022a 2025a', LSGS: '1946 1958 1969 1974 1980 1986 1992 1998 1999c 2004c 2005c 2007c 2010b 2013b 2016b 2017a 2020a 2023a', LSZV: '1935 1945 1953 1960 1966 1972 1978 1984 1990 1996 1998c 2000c 2002c 2005b 2008b 2011b 2014b 2019a 2022a 2025a', LSZK: '1932 1944 1954 1966 1972 1978 1984 1990 1996 1998c 2000c 2002c 2006b 2007c 2010b 2013b 2016b 2019a 2022a 2025a', LSTS: '1939 1960 1965 1974 1980 1985 1992 1998 1999c 2000c 2004c 2007c 2010b 2013b 2016b 2018b 2021b 2024b', LSZR: '1935 1945 1957 1960 1966 1972 1978 1984 1990 1996 1998c 2002c 2005b 2008b 2011b 2014b 2019a 2022a 2025a', LSZW: '1927 1929 1936 1954 1961 1969 1975 1981 1987 1993 1997 1998c 2000c 2004c 2007c 2010b 2013b 2016b 2018a 2021a 2024a', LSPN: '1930 1942 1952 1964 1970 1976 1982 1987 1988 1994 1998c 2000c 2004c 2006b 2008b 2009b 2012b 2015b 2018a 2021a 2024a', LSMJ: '1941 1958 1959 1963 1969 1972 1974 1975 1981 1987 1992 1993 1998 1999c 2005c 2008c 2010c 2011b 2014b 2017a 2020a 2023a', LSMC: '1940 1941 1960 1961 1968 1981 1987 1994 1999c 2001 2005c 2006c 2009b 2012b 2015b 2017b 2020a 2023b', LSPV: '1932 1944 1951 1954 1960 1971 1972 1978 1983 1989 1996 1998c 2000c 2002c 2006b 2007c 2010b 2013b 2016b 2019a 2022a 2025a', LSPH: '1935 1945 1955 1966 1972 1978 1984 1990 1996 1998c 2000c 2002c 2005b 2008b 2011b 2014b 2019a 2022a 2025a', LSGY: '1934 1944 1952 1960 1968 1974 1980 1986 1990 1997 1998c 2000c 2004c 2005c 2007b 2011b 2014b 2017a 2020a 2023a', LSZH: '1931 1932 1936 1946 1954 1966 1970 1976 1982 1988 1994 1998c 2000c 2002c 2006b 2007c 2010b 2013b 2016b 2019a 2022a 2025a', LSTZ: '1939 1960 1965 1974 1980 1985 1992 1998 1999c 2000c 2004c 2007c 2010b 2013b 2016b 2018b 2021b 2024b' };
const SWISS_TILES = { 22: 2.5, 24: 1.5, 26: .5, 27: .25, 28: .1 }, oldTiles = new Map();
const yearsOf = code => (OLD_YEARS[code] || '').split(' ').filter(Boolean).map(t => ({ year: t.slice(0, 4), fine: { a: 28, b: 27, c: 26 }[t[4]] || 26, colour: !!t[4], cm: { a: 10, b: 25 }[t[4]] || 50 })).reverse();
const oldPhoto = () => S.year ? yearsOf(S.code).find(y => y.year === S.year) || null : null;
/* Swiss grid LV95 to our metres, exact: oblique Mercator, Bessel ellipsoid, shift to WGS84. */
function fromSwiss(E, N) {
  const a = 6377397.155, e2 = .006674372230614, e = Math.sqrt(e2), p0 = 46.95240555555556 * Math.PI / 180, l0 = 7.439583333333333 * Math.PI / 180, s0 = Math.sin(p0);
  const al = Math.sqrt(1 + e2 / (1 - e2) * Math.cos(p0) ** 4), R = a * Math.sqrt(1 - e2) / (1 - e2 * s0 * s0), b0 = Math.asin(s0 / al), iso = p => Math.log(Math.tan(Math.PI / 4 + p / 2)), K = iso(b0) - al * iso(p0) + al * e / 2 * Math.log((1 + e * s0) / (1 - e * s0));
  const l = (E - 2600000) / R, b = 2 * (Math.atan(Math.exp((N - 1200000) / R)) - Math.PI / 4), B = Math.asin(Math.cos(b0) * Math.sin(b) + Math.sin(b0) * Math.cos(b) * Math.cos(l)), I = Math.atan2(Math.sin(l), Math.cos(b0) * Math.cos(l) - Math.sin(b0) * Math.tan(b)), lon = l0 + I / al;
  let p = B; for (let i = 0; i < 8; i++) p = 2 * Math.atan(Math.exp((iso(B) - K) / al + e / 2 * Math.log((1 + e * Math.sin(p)) / (1 - e * Math.sin(p))))) - Math.PI / 2;
  const n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), h = 500, X = (n + h) * Math.cos(p) * Math.cos(lon) + 674.374, Y = (n + h) * Math.cos(p) * Math.sin(lon) + 15.056, Z = (n * (1 - e2) + h) * Math.sin(p) + 405.346, q = Math.hypot(X, Y);
  let f = Math.atan2(Z, q * (1 - E2)); for (let i = 0; i < 5; i++) f = Math.atan2(Z + E2 * A / Math.sqrt(1 - E2 * Math.sin(f) ** 2) * Math.sin(f), q);
  const u = toUtm(Math.atan2(Y, X), f); return [u[0] - ORIGIN_E, u[1] - ORIGIN_N];
}
function oldTile(year, z, x, y) {
  const key = year + '/' + z + '/' + x + '/' + y; let t = oldTiles.get(key); if (t) return t;
  const m = 256 * SWISS_TILES[z], at = (i, j) => fromSwiss(2420000 + i * m, 1350000 - j * m), img = new Image(); let again = 0;
  t = { img, ok: false, a: at(x, y), b: at(x + 1, y), c: at(x, y + 1) }; img.onload = () => { t.ok = true; draw(); };
  const load = () => { img.src = `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage-product/default/${year}/2056/${z}/${x}/${y}.jpeg${again ? '?again=' + again : ''}`; };
  img.onerror = () => { if (++again < 4) setTimeout(load, 1200 * again); else t.bad = true; };      // swisstopo makes some old pieces only when asked, the first try can fail
  load(); oldTiles.set(key, t); if (oldTiles.size > 700) oldTiles.delete(oldTiles.keys().next().value); return t;
}
function putTile(t) {
  const a = toScreen(t.a), b = toScreen(t.b), c = toScreen(t.c), s = 1 / 256, o = .4 / 256;
  ctx.save(); ctx.transform((b[0] - a[0]) * s, (b[1] - a[1]) * s, (c[0] - a[0]) * s, (c[1] - a[1]) * s, a[0], a[1]); ctx.drawImage(t.img, 0, 0, 256 * (1 + o), 256 * (1 + o)); ctx.restore();
}
function drawOld(old, W, H) {
  const want = 1.3 / (S.view.k * devicePixelRatio), all = Object.keys(SWISS_TILES).map(Number).filter(z => z <= old.fine), z = all.find(z => SWISS_TILES[z] <= want) || all[all.length - 1], i = all.indexOf(z);
  const G = [[0, 0], [W, 0], [0, H], [W, H]].map(p => { const w = toWorld(p); return swissGrid(...toLonLat(w[0] + ORIGIN_E, w[1] + ORIGIN_N)); }), E = G.map(g => g[0]), N = G.map(g => g[1]);
  for (const l of i ? [all[Math.max(0, i - 2)], z] : [z]) {
    const m = 256 * SWISS_TILES[l], x0 = Math.floor((Math.min(...E) - 2420005) / m), x1 = Math.floor((Math.max(...E) - 2419995) / m), y0 = Math.floor((1349995 - Math.max(...N)) / m), y1 = Math.floor((1350005 - Math.min(...N)) / m);
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) continue;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const t = oldTile(old.year, l, x, y); if (t.ok) putTile(t); }
  }
}
/* The year menu beside the photo slider: for each airport the years that exist there. Everybody chooses for himself; it changes nothing in the drawing. */
const yearBox = el('select', { id: 'year', title: 'Older air photos of this airport' }), yearLabel = el('label', {}, 'Year ', yearBox);
yearBox.style.cssText = 'max-width:170px'; $('photo').closest('label').after(yearLabel); document.head.append(el('style', { textContent: '@media (max-width:1180px) { header { flex-wrap:wrap; } }' }));      // narrow windows: a second row instead of buttons outside the page
yearBox.onchange = () => { S.year = yearBox.value; draw(); refresh(); canvas.focus(); };
function fillYears() {
  const Y = yearsOf(S.code); S.year = ''; yearLabel.hidden = !Y.length;
  yearBox.replaceChildren(el('option', { value: '', textContent: 'Newest photo' }), ...Y.map(y => el('option', { value: y.year, textContent: y.year + (y.colour ? '' : ', black and white') + (y.cm > 10 ? `, ${y.cm} cm` : '') })));
}
function drawPhoto(W, H) {
  const alpha = $('photo').value / 100;
  ctx.fillStyle = '#5c6b57'; ctx.fillRect(0, 0, W, H);
  if (!alpha || !S.code) return;
  ctx.globalAlpha = alpha; const old = oldPhoto(); if (old) { drawOld(old, W, H); ctx.globalAlpha = 1; return; }
  const best = Math.round(Math.log2(S.view.k * devicePixelRatio * 40075016 * .68 / 256));
  const zoom = Math.max(10, Math.min(photo().top, best));
  for (const z of zoom > 13 ? [zoom - 3, zoom] : [zoom]) {     // coarse tiles first, so there are no holes while loading
    const L = [[0, 0], [W, 0], [0, H], [W, H]].map(p => { const w = toWorld(p); return toLonLat(w[0] + ORIGIN_E, w[1] + ORIGIN_N); });
    const X = L.map(l => (l[0] / Math.PI + 1) / 2 * 2 ** z), Y = L.map(l => (1 - Math.asinh(Math.tan(l[1])) / Math.PI) / 2 * 2 ** z);
    const x0 = Math.floor(Math.min(...X)), x1 = Math.floor(Math.max(...X)), y0 = Math.floor(Math.min(...Y)), y1 = Math.floor(Math.max(...Y));
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) continue;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const t = tile(z, x, y);
      if (!t.ok) continue;
      const a = toScreen(t.a), b = toScreen(t.b), c = toScreen(t.c), s = 1 / 256, o = .4 / 256;
      ctx.save();
      ctx.transform((b[0] - a[0]) * s, (b[1] - a[1]) * s, (c[0] - a[0]) * s, (c[1] - a[1]) * s, a[0], a[1]);
      ctx.drawImage(t.img, 0, 0, 256 * (1 + o), 256 * (1 + o));
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

/* ---------- automatic lines: follow the paint in the photo ----------
   A picture sheet is { data: RGBA, W, H }, 10 pixels to a metre. Colours: 0 yellow, 1 white, 2 red. */
function paintSheet({ data, W, H }) {
  const n = W * H, tint = [0, 1, 2].map(() => new Float32Array(n)), green = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const r = data[j], g = data[j + 1], b = data[j + 2];
    tint[0][i] = Math.min(r, g) - b - Math.max(0, g - r - 6); tint[1][i] = Math.min(r, g, b); tint[2][i] = r - Math.max(g, b); green[i] = g - Math.max(r, b);
  }
  const blur = (a, r) => {                                  // mean over 2r+1 pixels, across and then down
    const q = 1 / (2 * r + 1), b = new Float32Array(n), sum = new Float32Array(W);
    for (let y = 0; y < H; y++) {
      const o = y * W; let v = a[o] * r; for (let i = 0; i <= r; i++) v += a[o + i];
      for (let x = 0; x < W; x++) { b[o + x] = v * q; v += a[o + (x + r + 1 < W ? x + r + 1 : W - 1)] - a[o + (x > r ? x - r : 0)]; }
    }
    for (let i = -r; i <= r; i++) { const o = Math.max(0, i) * W; for (let x = 0; x < W; x++) sum[x] += b[o + x]; }
    for (let y = 0; y < H; y++) {
      const o = y * W, p = Math.min(H - 1, y + r + 1) * W, m = Math.max(0, y - r) * W;
      for (let x = 0; x < W; x++) { a[o + x] = sum[x] * q; sum[x] += b[p + x] - b[m + x]; }
    }
    return a;
  };
  return { W, H, tint: tint.map(a => blur(a, 1)), green: blur(green, 6), used: tint.map(() => new Int32Array(n)), blur };
}
const SIDE = 6, AHEAD = 14, WEAK = [7, 22, 7];
function tintAt(s, a, x, y) {
  if (x < 1 || y < 1 || x > s.W - 2 || y > s.H - 2) return NaN;
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * s.W + i;
  return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + s.W] * (1 - u) + a[k + s.W + 1] * u) * v;
}
/* How much a stretch of line stands out from both sides. */
function stands(s, c, x, y, ang, from, to) {
  const a = s.tint[c], dx = Math.cos(ang), dy = Math.sin(ang); let m = 0, l = 0, r = 0, n = 0;
  for (let t = from; t <= to; t += 2) {
    const p = x + dx * t, q = y + dy * t; n++;
    m += tintAt(s, a, p, q); l += tintAt(s, a, p - dy * SIDE, q + dx * SIDE); r += tintAt(s, a, p + dy * SIDE, q - dx * SIDE);
  }
  const v = (m - Math.max(l, r)) / n; return v === v ? v : -99;
}
/* Best place across the line, within reach. */
function midline(s, c, x, y, ang, reach, half = 6) {
  let best = -99, at = 0; const nx = -Math.sin(ang), ny = Math.cos(ang), v = [];
  for (let o = -reach; o <= reach; o += .5) { const q = stands(s, c, x + nx * o, y + ny * o, ang, -half, half); v.push(q); if (q > best) { best = q; at = o; } }
  let w = 0, m = 0; v.forEach((q, i) => { const o = i * .5 - reach, k = Math.abs(o - at) <= 2.5 ? Math.max(0, q - best * .5) : 0; w += k; m += k * o; });
  if (w) at = m / w; return { x: x + nx * at, y: y + ny * at, v: best };
}
function bestAngle(s, c, x, y) {
  let v = -99, ang = 0; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 24, q = stands(s, c, x, y, a, -10, 10); if (q > v) { v = q; ang = a; } }
  return { v, ang };
}
const usedAt = (s, c, x, y) => s.used[c][Math.round(y) * s.W + Math.round(x)];
/* From one place on the line to its end. Returns the points after the first one. */
function follow(s, c, start, ang, level) {
  const P = []; let { x, y } = start, mean = level, end = '';
  const need = () => Math.max(WEAK[c] * .6, mean * .3);
  for (let i = 0; i < 3000; i++) {
    if (x < 24 || y < 24 || x > s.W - 24 || y > s.H - 24) { end = 'edge'; break; }
    let v = -99, best = 0;
    for (let k = -7; k <= 7; k++) { const q = stands(s, c, x, y, ang + k * .035, 2, AHEAD) * (1 - Math.abs(k) * .012); if (q > v) { v = q; best = ang + k * .035; } }
    if (v < need()) {
      let hop = null;                                         // worn paint: look a little further along the same direction
      for (let d = 8; d <= 14 && !hop; d += 3) for (const k of [0, -1, 1, -2, 2]) {
        const a = ang + k * .03, q = midline(s, c, x + Math.cos(a) * d, y + Math.sin(a) * d, a, 1.5);
        if (stands(s, c, q.x, q.y, a, 0, 20) > need() * 1.25) { hop = { ...q, a }; break; }
      }
      if (hop) { x = hop.x; y = hop.y; ang = hop.a; P.push([x, y]); continue; }
      let t = 0; while (t < AHEAD && stands(s, c, x + Math.cos(ang) * t, y + Math.sin(ang) * t, ang, 0, 2) > need()) t++;
      x += Math.cos(ang) * t; y += Math.sin(ang) * t; if (t > 1) P.push([x, y]);
      const turns = [];                                       // a sharp corner: exactly one way on
      for (let k = 5; k <= 31; k++) { const a = ang + k * Math.PI / 18, q = Math.max(...[-3, 0, 3].map(o => stands(s, c, x + Math.cos(ang) * o, y + Math.sin(ang) * o, a, 4, 26))); if (q > Math.max(WEAK[c], mean * .5)) { const l = turns[turns.length - 1]; if (l && k - l.k < 3) { if (q > l.q) Object.assign(l, { q, a }); l.k = k; } else turns.push({ k, q, a }); } }
      if (turns.length === 1 && !usedAt(s, c, x + Math.cos(turns[0].a) * 8, y + Math.sin(turns[0].a) * 8)) {
        const a = turns[0].a, q = midline(s, c, x + Math.cos(a) * 14, y + Math.sin(a) * 14, a, 4), det = Math.cos(ang) * Math.sin(a) - Math.sin(ang) * Math.cos(a);
        if (Math.abs(det) > .3) {
          const u = ((q.x - x) * Math.sin(a) - (q.y - y) * Math.cos(a)) / det;
          if (Math.abs(u) < 12) { P.push([x + Math.cos(ang) * u, y + Math.sin(ang) * u, 1], [q.x, q.y]); x = q.x; y = q.y; ang = a; continue; }
        }
      }
      end = 'end'; break;
    }
    mean = mean * .97 + v * .03; ang = best;
    const q = midline(s, c, x + Math.cos(ang) * 4, y + Math.sin(ang) * 4, ang, 1); x = q.x; y = q.y;
    const id = usedAt(s, c, x, y); if (id) { P.push([x, y]); end = id; break; }                      // runs into a line that is there already
    P.push([x, y]);
    if (P.length > 25 && Math.hypot(x - start.x, y - start.y) < 4) { end = 'closed'; break; }
  }
  return { P, end, ang, mean };
}
function widthOf(s, c, P) {
  const v = new Float64Array(33); let n = 0;
  for (let i = 2; i < P.length - 2; i += 2) {
    const a = Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0]), w = v.map((_, k) => tintAt(s, s.tint[c], P[i][0] - Math.sin(a) * (k - 16) * .5, P[i][1] + Math.cos(a) * (k - 16) * .5));
    if (w.every(q => q === q)) { w.forEach((q, k) => { v[k] += q; }); n++; }
  }
  if (!n) return .2;
  const low = (v[2] + v[3] + v[4] + v[28] + v[29] + v[30]) / 6, high = Math.max(...v.slice(13, 20)), half = (low + high) / 2, m = v.indexOf(high, 13); let k = 0;
  for (const d of [-1, 1]) { let i = m; while (i > 0 && i < 32 && v[i + d] > half) i += d; k += Math.abs(i - m) + (v[i] - half) / Math.max(.01, v[i] - v[i + d]); }
  return Math.max(.1, Math.sqrt(Math.max(1, k * k / 4 - 5)) / 10);
}
/* White between two different grounds is an edge, not paint. */
function uneven(s, P) {
  let d = 0, m = 0;
  for (let i = 1; i < P.length; i++) {
    const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), at = o => tintAt(s, s.tint[1], P[i][0] - Math.sin(a) * o, P[i][1] + Math.cos(a) * o), l = at(-7), r = at(7), q = at(0);
    if (l === l && r === r) { d += l - r; m += q - Math.max(l, r); }
  }
  return Math.abs(d) > m * .5;
}
function markUsed(s, c, P, id, r = 4) {
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]], l = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1;
    for (let k = 0; k <= l; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / l), y = Math.round(a[1] + (b[1] - a[1]) * k / l); for (let q = Math.max(0, y - r); q <= Math.min(s.H - 1, y + r); q++) for (let p = Math.max(0, x - r); p <= Math.min(s.W - 1, x + r); p++) s.used[c][q * s.W + p] = s.used[c][q * s.W + p] || id; }
  }
}
/* The whole line through a place, or null. */
function traceAt(s, x, y, colours, reach = 8) {
  let best = null;
  for (const c of colours) for (let i = -reach; i <= reach; i += 2) for (let j = -reach; j <= reach; j += 2) {
    if (i * i + j * j > reach * reach) continue;
    const q = bestAngle(s, c, x + i, y + j), v = q.v / WEAK[c] * (1 - Math.hypot(i, j) / reach * .3); if (!best || v > best.r) best = { r: v, c, x: x + i, y: y + j, ...q };
  }
  if (!best || best.r < 1) return null;
  const { c, ang, v } = best, p = midline(s, c, best.x, best.y, ang, 3), a = follow(s, c, p, ang, v), closed = a.end === 'closed', b = closed ? { P: [], end: '' } : follow(s, c, p, ang + Math.PI, v);
  const P = [...b.P.reverse(), [p.x, p.y], ...a.P]; if (closed) P.push(P[0].slice());
  let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  return { c, P, len: len / 10, closed, width: widthOf(s, c, P), ends: [b, a], v, from: [p.x, p.y] };
}
/* Every line in an area of the sheet, the clearest first. */
function traceAll(s, box, colours, shortest = 2.5) {
  const seeds = [], out = []; let n = 0;
  for (const c of colours) {
    const a = s.tint[c], soft = s.blur(a.slice(), 7);
    for (let y = Math.max(8, box[1]); y < Math.min(s.H - 8, box[3]); y += 3) for (let x = Math.max(8, box[0]); x < Math.min(s.W - 8, box[2]); x += 3) {
      const k = Math.floor(y) * s.W + Math.floor(x); let top = -99; for (const o of [0, 1, -1, s.W, -s.W]) top = Math.max(top, a[k + o]);
      if (top - soft[k] < WEAK[c] * .7 || s.green[k] > 9) continue;
      const q = bestAngle(s, c, x, y); if (q.v > WEAK[c] * 1.3) seeds.push([q.v / WEAK[c], x, y, c]);
    }
  }
  seeds.sort((p, q) => q[0] - p[0]);
  for (const [, x, y, c] of seeds) {
    if ([0, 1, 2].some(k => usedAt(s, k, x, y))) continue;
    const t = traceAt(s, x, y, [c], 2); if (!t) continue;
    markUsed(s, c, t.P, ++n);
    if (t.len < shortest) continue;
    let g = 0; t.P.forEach(p => { if (s.green[Math.round(p[1]) * s.W + Math.round(p[0])] > 9) g++; }); if (g > t.P.length / 3) continue;
    if (c === 1 && uneven(s, t.P)) continue;
    out.push(t);
  }
  return out;
}
/* The photo around a place as a sheet with north up: 10 pixels to a metre, [e, n] = its top left corner. */
async function photoSheet(e, n, w, h) {
  if (oldPhoto()) throw new Error('This tool follows the paint in the newest photo. Choose "Newest photo" at the top, then try again.');
  const z = photo().top, ll = [[e, n], [e + w, n], [e, n - h], [e + w, n - h]].map(p => toLonLat(p[0] + ORIGIN_E, p[1] + ORIGIN_N));
  const X = ll.map(l => (l[0] / Math.PI + 1) / 2 * 2 ** z), Y = ll.map(l => (1 - Math.asinh(Math.tan(l[1])) / Math.PI) / 2 * 2 ** z), T = [];
  for (let x = Math.floor(Math.min(...X)); x <= Math.max(...X); x++) for (let y = Math.floor(Math.min(...Y)); y <= Math.max(...Y); y++) T.push(tile(z, x, y));
  for (let i = 0; i < 200 && T.some(t => !t.ok && !t.bad); i++) await new Promise(f => setTimeout(f, 100));
  if (T.some(t => !t.ok)) throw new Error('Parts of the photo did not load here. Check the internet connection and try again.');
  const c = el('canvas', { width: Math.round(w * 10), height: Math.round(h * 10) }), x = c.getContext('2d', { willReadFrequently: true }), at = p => [(p[0] - e) * 10, (n - p[1]) * 10];
  for (const t of T) {
    const a = at(t.a), b = at(t.b), d = at(t.c); x.setTransform((b[0] - a[0]) / 256, (b[1] - a[1]) / 256, (d[0] - a[0]) / 256, (d[1] - a[1]) / 256, a[0], a[1]); x.drawImage(t.img, 0, 0, 256.4, 256.4);
  }
  const s = Object.assign(paintSheet({ data: x.getImageData(0, 0, c.width, c.height).data, W: c.width, H: c.height }), { e, n });
  for (const it of S.items) {                                 // lines that are drawn already
    const k = TINTS.indexOf(typeOf(it).fam === 'hold' ? 'yellow' : typeOf(it).fam); if (k < 0 || !it.pts) continue;
    const P = path(it).map(p => [(p[0] - e) * 10, (n - p[1]) * 10]); if (P.some((p, i) => i && Math.max(p[0], P[i - 1][0]) > 0 && Math.min(p[0], P[i - 1][0]) < s.W && Math.max(p[1], P[i - 1][1]) > 0 && Math.min(p[1], P[i - 1][1]) < s.H)) markUsed(s, k, P, 1, 5);
  }
  return s;
}
const TINTS = ['yellow', 'white', 'red'], toMap = (s, p) => [s.e + (p[0] + .5) / 10, s.n - (p[1] + .5) / 10, 0, 0, p[2] ? -1 : 0];
/* The kinds a traced line of one colour can become. */
const autoKinds = c => Object.entries(TYPES).filter(([id, o]) => o.fam === TINTS[c] && o.g === 'Taxi lines' && !o.tool && !orderOf(id)).sort((a, b) => !!a[1].sub - !!b[1].sub || a[1].w - b[1].w);
const autoBox = t => ['Yellow', 'White', 'Red'].flatMap((n, i) => {
  const kind = el('select', { onchange: e => { t.as[i] = e.target.value; canvas.focus(); } }, el('option', { value: '', textContent: 'Choose by itself' }), ...autoKinds(i).map(([id, o]) => el('option', { value: id, textContent: o.n + (o.sub ? '' : `, ${o.w} m`) }))); kind.value = t.as[i];
  return [row(n + ' lines', el('input', { type: 'checkbox', checked: t.colours[i], onchange: e => { t.colours[i] = e.target.checked; canvas.focus(); refresh(); } })), ...(t.colours[i] ? [row('Draw as', kind)] : [])];
});
/* A traced line as one of ours: few points, the right kind and thickness, its ends on the lines they run into. */
function tracedItem(c, P, width, ends, others) {
  const cuts = [0, ...P.flatMap((p, i) => p[4] === -1 && i && i < P.length - 1 ? [i] : []), P.length - 1];
  let Q = cuts.slice(1).flatMap((k, i) => simplify(P.slice(cuts[i], k + 1), .1).slice(i ? 1 : 0)).map(p => [p[0], p[1], 0, p[4] === -1 ? 1 : 0, 0]);
  for (const [i, joins] of [[0, ends[0]], [Q.length - 1, ends[1]]]) {
    if (!joins) continue; let best = 1.2, at = null;
    for (const L of others) for (let k = 1; k < L.length; k++) { const h = nearestOnSegment(Q[i], L[k - 1], L[k]); if (h.d < best) { best = h.d; at = h.p; } }
    if (at) Q[i] = [at[0], at[1], 0, 0, 0];
  }
  for (const i of [0, Q.length - 1]) {                        // paint gets unclear just before a junction: go on to the line ahead
    const a = Q[i], b = Q[i ? i - 1 : 1], l = dist(a, b); if (!l || ends[i ? 1 : 0]) continue;
    const u = [(a[0] - b[0]) / l, (a[1] - b[1]) / l]; let best = 2.2, at = null;
    for (const L of others) for (let k = 1; k < L.length; k++) {
      const p = L[k - 1], v = [L[k][0] - p[0], L[k][1] - p[1]], d = u[0] * v[1] - u[1] * v[0]; if (Math.abs(d) < 1e-6) continue;
      const x = p[0] - a[0], y = p[1] - a[1], t = (x * v[1] - y * v[0]) / d, q = (x * u[1] - y * u[0]) / d;
      if (t > 0 && t < best && q >= 0 && q <= 1) { best = t; at = [a[0] + u[0] * t, a[1] + u[1] * t]; }
    }
    if (at) Q[i] = [...at, 0, 0, 0];
  }
  Q = Q.filter((p, i) => !i || dist(p, Q[i - 1]) > .05); if (Q.length < 2) return null;
  const up = height(Q[0]); Q.forEach(p => { p[2] = up; });
  const long = Q.map((p, i) => i > 0 && dist(p, Q[i - 1]) > 6), smooth = Q.some((p, i) => i && i < Q.length - 1 && !p[3] && !long[i] && !long[i + 1]);
  if (smooth) Q = Q.map((p, i) => [p[0], p[1], p[2], p[3] || !i || i === Q.length - 1 || long[i] || long[i + 1] ? 1 : 0, 0]);
  else Q = Q.map(p => [p[0], p[1], p[2], 0, 0]);
  const near = WIDTHS.reduce((a, b) => Math.abs(b / 100 - width) < Math.abs(a / 100 - width) ? b : a);
  return { id: newId(), layer: 'markings', src: null, dirty: true, smooth, pts: Q, type: S.as ? S.as.type : TYPES.auto.as[c] ? TYPES.auto.as[c] : c === 0 && width < .62 ? 'marking_taxi' : c === 2 && width < .62 ? 'marking_taxi_red' : c === 1 && width < .28 ? 'marking_taxi_white' : `marking_line_${TINTS[c]}_${near}` };
}
const drawnLines = c => S.items.filter(i => i.pts && (typeOf(i).fam === 'hold' ? 'yellow' : typeOf(i).fam) === TINTS[c]).map(path);
/* One click: the whole line, also far outside the picture. */
async function traceLine(w) {
  const code = S.code, R = 60, want = S.as ? [S.as.c] : TYPES.auto.colours.flatMap((on, i) => on ? [i] : []);
  let s = await photoSheet(w[0] - R, w[1] + R, 2 * R, 2 * R); const t = traceAt(s, R * 10, R * 10, want, Math.max(6, Math.min(12, 80 / S.view.k)));
  if (!t) return 'No clear line in the photo here. Zoom in and click exactly on the paint.';
  if (usedAt(s, t.c, ...t.from)) return 'There is a line here already.';
  let P = t.P.map(p => toMap(s, p)); const joins = t.ends.map(f => typeof f.end === 'number');
  for (const side of [1, 0]) {
    let f = t.ends[side], from = s;
    for (let i = 0; i < 40 && f.end === 'edge'; i++) {
      const p = side ? P[P.length - 1] : P[0]; message(`Following the line, ${Math.round(lengthOf(P))} m …`);
      from = await photoSheet(p[0] - R, p[1] + R, 2 * R, 2 * R); f = follow(from, t.c, { x: R * 10 - .5, y: R * 10 - .5 }, f.ang, f.mean);
      const more = f.P.map(q => toMap(from, q)); if (!more.length) break; P = side ? [...P, ...more] : [...more.reverse(), ...P]; joins[side] = typeof f.end === 'number';
      if (dist(P[0], P[P.length - 1]) < .5) break;
    }
  }
  if (lengthOf(P) < .8) return 'No clear line in the photo here. Zoom in and click exactly on the paint.';
  const it = tracedItem(t.c, P, t.width, joins, drawnLines(t.c)); if (!it) return 'No clear line in the photo here.';
  if (code !== S.code) return ''; commit([...S.items, it], [it.id]); return `${typeOf(it).n}, ${lengthOf(path(it)).toFixed(1)} m. Not right? Undo takes it back.`;
}
/* A box: every line inside it. */
async function traceBox(a, b) {
  const code = S.code, x = Math.min(a[0], b[0]), y = Math.max(a[1], b[1]), w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]), m = 2.5;
  if (w > 260 || h > 260) return 'That box is too big. Up to 260 m by 260 m works at once.';
  const s = await photoSheet(x - m, y + m, w + 2 * m, h + 2 * m), found = traceAll(s, [m * 10, m * 10, (w + m) * 10, (h + m) * 10], S.as ? [S.as.c] : TYPES.auto.colours.flatMap((on, i) => on ? [i] : []));
  const lines = [0, 1, 2].map(c => drawnLines(c)), raw = found.map(t => t.P.map(p => toMap(s, p)));
  const made = found.map((t, i) => tracedItem(t.c, raw[i], t.width, t.ends.map(f => typeof f.end === 'number'), [...lines[t.c], ...raw.filter((_, k) => k !== i && found[k].c === t.c)])).filter(Boolean);
  if (!made.length) return 'No new lines found in this box.';
  if (code !== S.code) return ''; commit([...S.items, ...made], made.map(i => i.id)); return `${made.length} ${made.length === 1 ? 'line' : 'lines'} drawn. Check them against the photo and delete what is wrong. Undo takes all of them back.`;
}
/* ---------- missed lines: paint in the photo that has no drawing on it ----------
   S.missed = { code, list: [{ c, P, width, len, v }], i }, the clearest first. P is in map metres. */
const cellKey = (x, y) => Math.floor(x * 2) * 100003 + Math.floor(y * 2);
function drawnCells() {                                       // half-metre cells with a drawing on them or right beside them
  const out = new Set(), fill = (p, r) => { for (let x = -r; x <= r; x += .5) for (let y = -r; y <= r; y += .5) if (x * x + y * y <= r * r) out.add(cellKey(p[0] + x, p[1] + y)); };
  for (const it of S.items) {
    if (it.layer !== 'markings') continue; const o = typeOf(it);
    if (it.at) { fill(it.at, (o.size || 2) * (o.z || 1) * .6 + 1.2); continue; }
    const P = path(it), r = Math.min(8, (o.w || .3) / 2) + 1.2;
    for (let i = 1; i < P.length; i++) { const n = Math.ceil(dist(P[i - 1], P[i]) / .7) || 1; for (let k = 0; k <= n; k++) fill([P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k / n, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k / n], r); }
  }
  return out;
}
/* Paint lies on asphalt or concrete: grey on both sides, and about the same grey. Roofs, field tracks and road edges don't. */
function onPavement(s, P) {
  let good = 0, n = 0; const [y, w] = s.tint;
  for (let i = 1; i < P.length; i += 2) {
    const a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]), ok = o => { const x = P[i][0] - Math.sin(a) * o, z = P[i][1] + Math.cos(a) * o, l = tintAt(s, w, x, z); return l > 50 && tintAt(s, y, x, z) < 16 && tintAt(s, s.green, x, z) < 4 ? l : NaN; };
    const l = [ok(-9), ok(-14)], r = [ok(9), ok(14)]; n++; if (Math.abs(l[0] - r[0]) < 30 && l[1] === l[1] && r[1] === r[1]) good++;
  }
  return good > n * .6;
}
const missMark = m => { const q = m.P[Math.floor(m.P.length / 2)]; return [m.c, Math.round(q[0]), Math.round(q[1])]; };
const notLines = () => { try { return JSON.parse(localStorage['notlines:' + S.code] || '[]'); } catch (e) { return []; } };
/* The list without the lines that have been drawn since. */
function missedNow() {
  const M = S.missed; if (!M || M.code !== S.code) return [];
  if (M.items !== S.items) { M.items = S.items; if (M.list.length) { const D = drawnCells(); M.list = M.list.filter(m => m.P.filter(p => D.has(cellKey(p[0], p[1]))).length < m.P.length * .6); } M.i = Math.max(0, Math.min(M.i, M.list.length - 1)); }
  return M.list;
}
async function findMissed(a, b) {
  if (S.tracing) return; const code = S.code, C = 120, m = 4, cells = [], close = new Set(), want = TYPES.missed.colours.flatMap((on, i) => on ? [i] : []);
  if (a && b) {
    const x = Math.min(a[0], b[0]), X = Math.max(a[0], b[0]), y = Math.min(a[1], b[1]), Y = Math.max(a[1], b[1]);
    for (let e = x; e < X; e += C) for (let n = Y; n > y; n -= C) cells.push([e, n, Math.min(C, X - e), Math.min(C, n - y)]);
  } else {                                                    // everywhere within 30 m of a drawn line
    const near = new Set(); for (const it of S.items) if (it.layer === 'markings' && it.pts) { const P = path(it); P.forEach((p, i) => { const q = P[i - 1] || p, n = Math.ceil(dist(p, q) / 20) || 1; for (let k = 0; k <= n; k++) for (const u of [-30, 0, 30]) for (const v of [-30, 0, 30]) near.add(Math.floor((q[0] + (p[0] - q[0]) * k / n + u) / C) + ',' + Math.floor((q[1] + (p[1] - q[1]) * k / n + v) / C)), close.add(cellKey((q[0] + (p[0] - q[0]) * k / n + u) / 60, (q[1] + (p[1] - q[1]) * k / n + v) / 60)); }); }
    for (const k of near) { const [e, n] = k.split(',').map(Number); cells.push([e * C, (n + 1) * C, C, C]); }
  }
  if (!cells.length) return message('Nothing is drawn here yet. Drag a box around the place you want to check.');
  if (cells.length > 400) return message('That box is too big. Take a smaller one.');
  S.tracing = true; S.stop = false; const D = drawnCells(), parts = [], no = notLines(); let bad = 0, done = 0;
  try {
    for (const [e, n, w, h] of cells) {
      message(`Comparing the photo with your drawing, ${++done} of ${cells.length} … Esc: stop.`); await new Promise(f => setTimeout(f, 0));
      if (S.stop || S.code !== code) break;
      let s; try { s = await photoSheet(e - m, n + m, w + 2 * m, h + 2 * m); } catch (x) { bad++; continue; }
      for (const l of traceAll(s, [m * 10, m * 10, (w + m) * 10, (h + m) * 10], want, 4)) {
        if (l.v < WEAK[l.c] * 1.5) continue; let run = [], raw = [];
        const end = () => { if (run.length > 1 && lengthOf(run) > 3 && onPavement(s, raw)) parts.push({ c: l.c, P: run, width: l.width, v: l.v / WEAK[l.c] }); run = []; raw = []; };
        for (const q of l.P) { const p = toMap(s, q); if (p[0] < e - .3 || p[0] > e + w + .3 || p[1] > n + .3 || p[1] < n - h - .3 || D.has(cellKey(p[0], p[1])) || close.size && !close.has(cellKey(p[0] / 60, p[1] / 60))) end(); else { run.push(p); raw.push(q); } }
        end();
      }
    }
  } finally { S.tracing = false; }
  if (S.code !== code) return message('');
  for (let i = 0; i < parts.length; i++) for (let k = i + 1; k < parts.length; k++) {      // pieces of one line from two parts of the photo
    const A = parts[i], B = parts[k]; if (A.c !== B.c) continue; const [p, q, r, s] = [A.P[0], A.P.at(-1), B.P[0], B.P.at(-1)];
    const P = dist(q, r) < 1.5 ? [...A.P, ...B.P] : dist(q, s) < 1.5 ? [...A.P, ...B.P.slice().reverse()] : dist(p, s) < 1.5 ? [...B.P, ...A.P] : dist(p, r) < 1.5 ? [...B.P.slice().reverse(), ...A.P] : null;
    if (P) { A.P = P; A.v = Math.max(A.v, B.v); parts.splice(k, 1); k = i; }
  }
  const list = parts.map(p => ({ ...p, len: lengthOf(p.P) })).filter(p => p.len > 6 && !no.some(o => { const q = missMark(p); return o[0] === q[0] && Math.hypot(o[1] - q[1], o[2] - q[2]) < 4; })).sort((p, q) => q.len * Math.min(q.v, 4) - p.len * Math.min(p.v, 4));
  S.missed = { code, list, i: 0, items: null }; showMissed(0);
  message(`${list.length ? `${list.length} places with paint and no drawing.` : 'No missed lines found.'}${S.stop ? ' Stopped early.' : ''}${bad ? ` ${bad} parts of the photo did not load.` : ''}`);
}
function showMissed(i) {
  const L = missedNow(); if (!L.length) return refresh(); S.missed.i = (i + L.length) % L.length;
  const P = L[S.missed.i].P, x = P.map(p => p[0]), y = P.map(p => p[1]), [W, H] = size(), lo = v => Math.min(...v), hi = v => Math.max(...v);
  S.view = { ...S.view, e: (lo(x) + hi(x)) / 2, n: (lo(y) + hi(y)) / 2, k: Math.max(2, Math.min(14, .6 * W / (hi(x) - lo(x) + 1), .6 * H / (hi(y) - lo(y) + 1))) }; refresh();
}
function missedBox() {
  const L = missedNow(), M = S.missed, m = L[M && M.i], t = TYPES.missed;
  if (!m) return [el('p', { textContent: 'Compares the photo with your drawing and marks paint that is not drawn yet.' }), btn('Check the whole airport', () => findMissed()), el('p', { textContent: 'Or drag a box around the part you want to check.' }), ...outsideBox(), ...['Yellow', 'White', 'Red'].map((n, i) => row(n + ' lines', el('input', { type: 'checkbox', checked: t.colours[i], onchange: e => { t.colours[i] = e.target.checked; canvas.focus(); } })))];
  return [el('p', { textContent: `${M.i + 1} of ${L.length}: ${['yellow', 'white', 'red'][m.c]}, ${Math.round(m.len)} m` }), btn('Next', () => showMissed(M.i + 1)), btn('Back', () => showMissed(M.i - 1)),
    btn('Draw this line', () => { S.as = null; const it = tracedItem(m.c, m.P, m.width, [true, true], drawnLines(m.c)); L.splice(M.i, 1); if (it) commit([...S.items, it], [it.id]); showMissed(M.i); }),
    btn('Not a line', () => { localStorage['notlines:' + S.code] = JSON.stringify([...notLines(), missMark(m)]); L.splice(M.i, 1); showMissed(M.i); }),
    btn('Close the list', () => { S.missed = null; refresh(); }), el('p', { textContent: 'Pink marks stay while you draw with other tools, and go away when a line is drawn there. Roofs, roads and joints in the concrete can look like paint.' })];
}
function drawMissed() {
  const L = missedNow(); L.forEach((m, i) => { const P = m.P.map(toScreen), on = i === S.missed.i && S.tool === 'missed'; stroke(ctx, P, Math.max(on ? 9 : 6, .7 * S.view.k), on ? '#ff4fd8cc' : '#ff4fd877'); });
}

/* The paint colour that belongs to a line type: 0 yellow, 1 white, 2 red. Null where following paint makes no sense. */
function paintOf(id) {
  const t = TYPES[id]; if (!t || t.auto || t.size || t.write || t.pad || t.obj || t.cut || t.g === 'Lights' || t.tool) return null;
  const k = [YELLOW, WHITE, RED].indexOf(t.c); return k < 0 ? null : k;
}
async function trace(a, b, type) {
  if (S.tracing) return; const code = S.code; S.tracing = true; S.as = type ? { type, c: paintOf(type) } : null; message('Looking at the photo …'); await new Promise(f => setTimeout(f, 30));
  let text; try { text = await (b ? traceBox(a, b) : traceLine(a)); } catch (e) { text = e.message; }
  S.tracing = false; message(text); if (code === S.code) refresh();
}

/* ---------- drawing ---------- */
const size = () => [canvas.clientWidth, canvas.clientHeight];
const toScreen = p => { const [W, H] = size(); return [(p[0] - S.view.e) * S.view.k + W / 2, (S.view.n - p[1]) * S.view.k + H / 2]; };
const toWorld = p => { const [W, H] = size(); return [(p[0] - W / 2) / S.view.k + S.view.e, S.view.n - (p[1] - H / 2) / S.view.k]; };

function stroke(c, P, width, colour, dash = []) {
  c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
  c.lineWidth = width; c.strokeStyle = colour; c.setLineDash(dash); c.stroke(); c.setLineDash([]);
}
function along(P, gap, fn) {
  let left = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = dist(a, b);
    if (!l) continue;
    for (; left <= l; left += gap) fn(lerp(a, b, left / l), Math.atan2(b[1] - a[1], b[0] - a[0]));
    left -= l;
  }
}
/* Which way the lamps shine, as in ED's lamp models: [angle on the screen, colour], 0 = along the line (single lamps: along the heading), LEFT = to its left. */
const BEAMS = 'Light direction and colour', LEFT = -Math.PI / 2, GLOW = { white: '#fff', yellow: '#ffd21f', red: '#ff4136', green: '#27d17c', blue: '#3b82ff' };
function beamsOf(id) {
  const obj = /^obj:/.test(id), n = id.replace(/^obj:/, '').toLowerCase(), C = n.split('_').filter(w => GLOW[w]).map(w => GLOW[w]);
  if (/^papi(_set|system)/.test(n)) return [[0, GLOW.white], [0, GLOW.red]];
  if (!/^(emb_|afb_spot|app_|taxi_omni|taxi_spot|stop_spot)/.test(n) || !C.length) return [];
  if (/^taxi_omni/.test(n)) return [[null, C[0]]];
  if (n === 'taxi_spot_green') return [[0, C[0]], [Math.PI, C[0]]];
  if (/^emb_spot_/.test(n)) return obj ? [[0, C[0]], [Math.PI, C[1]]] : [[Math.PI, C[0]], [0, C[1]]];
  if (n === 'afb_spot_red_green') return obj ? [[0, GLOW.green], [Math.PI, GLOW.red]] : [[LEFT, GLOW.green], [-LEFT, GLOW.red]];
  return [[!obj && /^(emb_)?afb_|_inline$/.test(n) ? LEFT : 0, C[0]]];
}
for (const id in TYPES) if (TYPES[id].g === 'Lights') TYPES[id].beams = beamsOf(id);
/* The light of one lamp: an arrow in its colour, pointing to where it shines (a cone looked like an arrow the wrong way round). All around: a soft disc. */
function drawBeams(c, B, p, r, L) {
  for (const [a, col] of B) {
    c.beginPath();
    if (a === null) { c.arc(p[0], p[1], L * .45, 0, 7); c.fillStyle = col + '66'; c.fill(); continue; }
    const x = Math.cos(r + a), y = Math.sin(r + a), h = Math.max(6, L * .42), w = Math.max(1.3, L * .075), q = Math.max(4, L * .24);
    for (const [u, v] of [[0, w], [L - h, w], [L - h, q], [L, 0], [L - h, -q], [L - h, -w], [0, -w]]) c.lineTo(p[0] + u * x - v * y, p[1] + u * y + v * x);
    c.closePath(); c.lineJoin = 'round'; c.lineWidth = 2.2; c.strokeStyle = '#000c'; c.stroke(); c.fillStyle = col; c.fill();
  }
}
const beamLength = k => Math.max(15, Math.min(32, 2.6 * k)), beamsOn = () => !S.hidden.has('g:' + BEAMS);
/* A lamp seen from above: each half has the colour of its side. */
function drawLamp(c, B, p, a, r, own) {
  const two = B.length === 2 && B[0][0] !== B[1][0] && B[0][1] !== B[1][1];
  c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = two ? B[0][1] : own; c.fill();
  if (two) { const m = a + B[1][0]; c.beginPath(); c.arc(p[0], p[1], r, m - Math.PI / 2, m + Math.PI / 2); c.fillStyle = B[1][1]; c.fill(); }
  c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.lineWidth = 1; c.strokeStyle = '#0009'; c.stroke();
}
/* Draw a line of a type in screen space. k = pixels per metre. */
function drawLine(c, t, P, k) {
  const w = Math.max(1.2, (t.w || .3) * k);
  c.lineCap = 'butt'; c.lineJoin = 'round';
  if (t.icao) {
    const q = t.q; if (t.icao === 'ladder') { const s = q.w[1] / 2 - .15; for (const o of [-s, s]) stroke(c, parallel(P, o * k), Math.max(1, .3 * k), t.c); stroke(c, P, (q.w[1] - .6) * k, t.c, [.3, .3, .3, q.pair[1]].map(v => v * k)); }
    else if (t.icao === 'lamps') { const B = q.kind[1] === 'pair' ? [[0, GLOW.green], [Math.PI, GLOW.red]] : beamsOf(lampOf(q.kind[1])), g = (lampTurn(q.kind[1]) + (q.turn[1] ? 180 : 0)) * Math.PI / 180; stroke(c, P, 1, '#fff8'); along(P, Math.max(q.every[1] * k, 4), (p, a) => { if (k > .6 && beamsOn()) drawBeams(c, B, p, a + g, beamLength(k)); drawLamp(c, B, p, a + g, Math.max(1.8, Math.min(5, .35 * k)), B[0][1]); }); }
    else if (t.icao === 'dash') stroke(c, P, Math.max(1.2, q.w[1] * k), t.c, [q.dash[1] * k, q.gap[1] * k]);
  } else if (t.hold) {
    for (const [o, d] of holdRows(t)) stroke(c, o ? parallel(P, -o * k) : P, d === 'rungs' ? .52 * k : Math.max(1, TYPES[t.line].w * k), t.c, d === 'rungs' ? [.3 * k, .35 * k, .3 * k, 1.95 * k] : d ? t.cut.map(v => v * k) : undefined);
  } else if (t.comb) {
    const q = t.comb, half = q.side ? 0 : .5, W = (TYPES[t.line] || t).w * k, a = q.angle * Math.PI / 180;
    if (q.side) stroke(c, P, Math.max(1, W), t.c);
    along(P, Math.max(q.step * k, 3), (p, r) => { const u = r + a * (q.side || 1), l = q.len * k / Math.sin(a), d = [Math.cos(u) * l, Math.sin(u) * l]; stroke(c, [[p[0] - d[0] * half, p[1] - d[1] * half], [p[0] + d[0] * (1 - half), p[1] + d[1] * (1 - half)]], Math.max(1, W), t.c); });
  } else if (t.cut) {
    if (t.zip) stroke(c, P, w, t.c, [t.cut[0] * k, t.cut[0] * k]), stroke(c, parallel(P, t.cut[1] * k), w, t.c, [0, t.cut[0] * k, t.cut[0] * k, 0]);
    else stroke(c, P, w, t.c, t.cut.map(v => v * k));
  } else if (t.g === 'Lights') {
    stroke(c, P, 1, t.c + (t.c.length === 4 ? '8' : '88'));
    const r = Math.max(1.8, Math.min(5, .35 * k)), B = t.beams, step = t.gap ? Math.max(t.gap * k, 4) : Math.max(3 * k, 7), L = beamLength(k);
    if (B.length && k > (B[0][0] === null ? 1.4 : .6) && beamsOn()) along(P, step * Math.ceil(L * (B[0][0] === LEFT ? .7 : 1.5) / step), (p, a) => drawBeams(c, B, p, a, L));
    along(P, step, (p, a) => drawLamp(c, B, p, a, r, t.c));
  } else if (t.bands && w > 3) {
    for (const [o, b, col] of t.bands) stroke(c, parallel(P, -o * k), b * k, col);
  } else if (t.style === 'double' && w > 3) {
    stroke(c, P, w, t.c); stroke(c, P, w / 3, '#151515');
  } else if (t.style === 'dash') {
    stroke(c, P, w, '#222'); stroke(c, P, w, t.c, [Math.max(3, k), Math.max(3, k)]);
  } else if (t.style === 'ticks') {
    stroke(c, P, Math.max(1, .15 * k), t.c);
    if (k > 1.5) along(P, Math.max(2 * k, 5), (p, a) => stroke(c, [p, [p[0] - Math.sin(a) * k * 1, p[1] + Math.cos(a) * k * 1]], Math.max(1, .15 * k), t.c));
  } else if (t.style === 'arms') {                             // fence: the ticks are the side of the barbed wire, left of the drawing direction
    const W = Math.max(2, t.w * k), L = Math.max(7, .6 * k), tick = (b, col) => along(P, Math.max(2.7 * k, 14), (p, a) => stroke(c, [p, [p[0] + Math.sin(a) * L, p[1] - Math.cos(a) * L]], b, col));
    stroke(c, P, W + 2.5, '#101512'); tick(4, '#101512'); stroke(c, P, W, t.c); tick(1.8, '#ffe27a');
  } else if (t.style === 'hold' && w > 3) {                    // runway side is on the right of the drawing direction
    const Q = o => parallel(P, -o * w);
    stroke(c, P, w * 1.15, '#1c1c1c');
    stroke(c, Q(-.4), w * .17, t.c); stroke(c, Q(-.12), w * .17, t.c);
    stroke(c, Q(.15), w * .17, t.c, [w, w]); stroke(c, Q(.42), w * .17, t.c, [w, w]);
  } else if (t.style === 'ils' && w > 3) {
    stroke(c, P, w, '#1c1c1c'); stroke(c, P, w * .82, t.c); stroke(c, P, w * .5, '#1c1c1c', [w * .8, w * .5]);
  } else stroke(c, P, w, t.c);
}
/* The letters exactly as make_signs.py builds them for the map: strokes on a grid 4 wide and 6 high. */
const FONT = { "0": '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', "1": '1,5 2,6 2,0', "2": '0,5 1,6 3,6 4,5 4,4 0,0 4,0', "3": '0,5 1,6 3,6 4,5 4,4 3,3 4,2 4,1 3,0 1,0 0,1|3,3 1.5,3',
  "4": '3,0 3,6 0,2 4,2', "5": '4,6 0,6 0,3.5 3,3.5 4,2.5 4,1 3,0 1,0 0,1', "6": '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.5 3,3.5 0,3.5',
  "7": '0,6 4,6 1.5,0', "8": '1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3', "9": '0,1 1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,3.5 1,2.5 4,2.5',
  a: '0,0 2,6 4,0|.7,2 3.3,2', b: '0,3 3,3 4,4 4,5 3,6 0,6 0,0 3,0 4,1 4,2 3,3', c: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1',
  d: '0,0 0,6 3,6 4,5 4,1 3,0 0,0', e: '4,6 0,6 0,0 4,0|0,3 3,3', f: '4,6 0,6 0,0|0,3 3,3', g: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2.2,3',
  h: '0,0 0,6|4,0 4,6|0,3 4,3', i: '2,0 2,6', j: '4,6 4,1 3,0 1,0 0,1', k: '0,0 0,6|4,6 0,2.4|1.4,3.8 4,0',
  l: '0,6 0,0 4,0', m: '0,0 0,6 2,2.5 4,6 4,0', n: '0,0 0,6 4,0 4,6', o: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0',
  p: '0,0 0,6 3,6 4,5 4,3.8 3,2.8 0,2.8', q: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0|2.5,1.5 4.2,-.3', r: '0,0 0,6 3,6 4,5 4,3.8 3,2.8 0,2.8|2,2.8 4,0',
  s: '4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,2 4,1 3,0 1,0 0,1', t: '0,6 4,6|2,6 2,0', u: '0,6 0,1 1,0 3,0 4,1 4,6',
  v: '0,6 2,0 4,6', w: '0,6 0,0 2,3.5 4,0 4,6', x: '0,0 4,6|0,6 4,0', y: '0,6 2,3 4,6|2,3 2,0', z: '0,6 4,6 0,0 4,0',
  dot: '1.6,.3 2.4,.3', dash: '1,3 3,3', slash: '0,0 4,6', meter: '0,0 0,4|0,3.2 .7,4 1.4,4 2,3.2 2,0|2,3.2 2.7,4 3.4,4 4,3.2 4,0',
  up: '2,0.6 2,5.6|0.2,4 2,5.6 3.8,4', left: '0.2,3 4,3|2,3.9 0.2,3 2,2.1', right: '3.8,3 0,3|2,3.9 3.8,3 2,2.1', upright: '3.8,4.6 0,1.4|0.8,4.6 3.8,4.6 3.8,2.6', upleft: '0.2,4.6 4,1.4|3.2,4.6 0.2,4.6 0.2,2.6' };
/* What lies on top where paint crosses. The map decides this by the kind of line (priorBias), so the editor draws in the same order. */
const levelOf = it => { const t = typeOf(it), id = it.type; return /_top$/.test(id) ? 5 : /_low$/.test(id) ? 0 : t.sign ? 4 : !it.pts || /^marking_runway_(?!bound)|^marking_line_.*red/.test(id) ? 3 : /^marking_(yellow_03m|taxi_bound|runway_bound|ils_bound|line_yellow|line_black|line_hold)/.test(id) ? 1 : 2; };
/* Warning triangle for road users: red, white inside (0.7 of the side), a jet seen from above. Outline of its upper half as [right, up] with the outer side = 1; make_signs2.py has the same numbers. */
const JET = [[-.129, 0], [-.105, .012], [-.043, .013], [.015, .089], [.036, .089], [.008, .024], [.008, .013], [.091, .006], [.115, .031], [.122, .031], [.109, .004], [.129, .003]], WARN_SIDES = [150, 200, 250, 300, 400, 500];
for (const way of ['left', 'right']) for (const side of WARN_SIDES) { const id = `marking_warn_${way}_${side}`; TYPES[id] = { n: `Warning triangle, ${side / 100} m, plane flies ${way}`, g: 'Signs', c: TYPES.warn.c, size: 1.1, z: side / 100, zk: '', base: id, sign: 'entry', shape: 'warn', way, side, sub: true }; }
const isWarn = it => !!it.at && typeOf(it).shape === 'warn', warnType = o => `marking_warn_${o.way}_${o.side}`;
function drawWarn(c, t, k) {
  const tri = s => { c.beginPath(); c.moveTo(0, -s * .57735 * k); c.lineTo(s / 2 * k, s * .288675 * k); c.lineTo(-s / 2 * k, s * .288675 * k); c.closePath(); c.fill(); }, m = t.way === 'right' ? -1 : 1;
  tri(1); c.fillStyle = WHITE; tri(.7); c.fillStyle = BLACK; c.beginPath();
  for (const [x, y] of JET) c.lineTo(m * x * k, (.04 - y) * k); for (const [x, y] of JET.slice(1).reverse()) c.lineTo(m * x * k, (.04 + y) * k); c.closePath(); c.fill();
}
function warnBox(o, f) {
  const side = el('select', { onchange: e => f({ side: +e.target.value }) }, ...WARN_SIDES.map(v => el('option', { value: v, textContent: v / 100 + ' m' }))), way = el('select', { onchange: e => f({ way: e.target.value }) }, ...['left', 'right'].map(v => el('option', { value: v, textContent: v[0].toUpperCase() + v.slice(1) }))); side.value = o.side; way.value = o.way;
  return [row('Length of one side', side), row('Plane flies', way)];
}
/* Round road signs on blue: no stopping (red cross), no parking (one red bar, top left to bottom right). Widths with the diameter = 1, measured at Emmen; make_signs2.py has the same numbers. */
const HALT = [100, 150, 200, 250, 300, 350, 400], HALT_RING = .14, HALT_BAR = .095, HALT_N = { nostop: 'No stopping (cross)', nopark: 'No parking (one bar)' };
for (const kind in HALT_N) for (const cm of HALT) { const id = `marking_${kind}_${cm}`; TYPES[id] = { n: `${HALT_N[kind]}, ${cm / 100} m`, g: 'Signs', c: TYPES.halt.c, size: 1, round: true, z: cm / 100, zk: '', base: id, sign: 'entry', shape: 'halt', kind, cm, sub: true }; }
const isHalt = it => !!it.at && typeOf(it).shape === 'halt', haltType = o => `marking_${o.kind}_${o.size}`;
function drawHalt(c, t, k) {
  const disc = (r, f) => { c.fillStyle = f; c.beginPath(); c.arc(0, 0, r * k, 0, 7); c.fill(); }, a = (.5 - HALT_RING / 2) * Math.SQRT1_2 * k;
  disc(.5, TYPES.warn.c); disc(.5 - HALT_RING, t.c); c.strokeStyle = TYPES.warn.c; c.lineWidth = HALT_BAR * k;
  for (const m of t.kind === 'nostop' ? [1, -1] : [1]) { c.beginPath(); c.moveTo(-a, -m * a); c.lineTo(a, m * a); c.stroke(); }
}
function haltBox(o, f) {
  const kind = el('select', { onchange: e => f({ kind: e.target.value }) }, ...Object.keys(HALT_N).map(v => el('option', { value: v, textContent: HALT_N[v] }))), size = el('select', { onchange: e => f({ size: +e.target.value }) }, ...HALT.map(v => el('option', { value: v, textContent: v / 100 + ' m' }))); kind.value = o.kind; size.value = o.size;
  return [row('Sign', kind), row('Width', size)];
}
/* STOP sign (octagon, width across the flats = 1) and white road arrows ([right, forward] in metres at 6.4 m length, from the tail), measured at Emmen; make_signs2.py has the same numbers. */
const OCTAGON = [100, 150, 180, 210, 250, 300, 350, 400], OCT_EDGE = .08, OCT_LETTER = { w: .165, h: .34, b: .05, step: .2 }, ROAD = [300, 400, 500, 600, 640, 750], ROAD_N = { straight: 'Straight', left: 'Left', right: 'Right', straightleft: 'Straight + left', straightright: 'Straight + right' };
const ROAD_ARROWS = {
  straight: [[.09, 0], [.09, 4.75], [.28, 4], [.41, 4.1], [0, 6.4], [-.41, 4.1], [-.28, 4], [-.09, 4.75], [-.09, 0]],
  right: [[.09, 0], [.09, 3.9], [.3, 5], [.41, 3.83], [.58, 3.97], [.445, 6.4], [-.49, 5.3], [-.18, 5.1], [.15, 5.4], [-.09, 3.95], [-.09, 0]],
  straightright: [[.09, 0], [.09, 1.1], [1.05, 2.7], [1.16, 1.53], [1.33, 1.67], [1.195, 4.1], [.26, 3], [.57, 2.8], [.9, 3.1], [.09, 1.5], [.09, 4.75], [.28, 4], [.41, 4.1], [0, 6.4], [-.41, 4.1], [-.28, 4], [-.09, 4.75], [-.09, 0]],
};
for (const word of [true, false]) for (const cm of OCTAGON) { const id = `marking_octagon_${word ? 'stop' : 'plain'}_${cm}`; TYPES[id] = { n: `STOP sign${word ? '' : ' without the word'}, ${cm / 100} m`, g: 'Signs', c: TYPES.octagon.c, size: 1, z: cm / 100, zk: '', base: id, sign: 'entry', shape: 'octagon', word, cm, sub: true }; }
for (const way in ROAD_N) for (const cm of ROAD) { const id = `marking_roadarrow_${way}_${cm}`; TYPES[id] = { n: `Road arrow, ${ROAD_N[way].toLowerCase()}, ${cm / 100} m`, g: 'Signs', c: WHITE, size: 1, z: cm / 100, zk: '', base: id, sign: 'entry', shape: 'road', way, cm, sub: true }; }
const isOctagon = it => !!it.at && typeOf(it).shape === 'octagon', isRoad = it => !!it.at && typeOf(it).shape === 'road', octagonType = o => `marking_octagon_${o.word ? 'stop' : 'plain'}_${o.size}`, roadType = o => `marking_roadarrow_${o.way}_${o.size}`;
function drawOctagon(c, t, k) {
  const face = (a, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 8; i++) { const r = a / Math.cos(Math.PI / 8) * k, q = Math.PI / 8 + i * Math.PI / 4; c.lineTo(r * Math.cos(q), r * Math.sin(q)); } c.closePath(); c.fill(); }, { w, h, b, step } = OCT_LETTER;
  face(.5, WHITE); face(.5 - OCT_EDGE, t.c); if (!t.word) return;
  c.strokeStyle = WHITE; c.lineWidth = b * k; c.lineCap = 'square'; c.lineJoin = 'miter'; c.beginPath();
  [...'stop'].forEach((ch, n) => { for (const s of FONT[ch].split('|')) { const P = s.split(' ').map(q => q.split(',')); P.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](((n - 1.5) * step + (x / 4 - .5) * (w - b)) * k, (.5 - y / 6) * (h - b) * k)); } }); c.stroke();
}
function drawRoad(c, t, k) {
  const m = /left/.test(t.way) ? -1 : 1; c.fillStyle = WHITE; c.beginPath(); for (const [x, y] of ROAD_ARROWS[t.way.replace('left', 'right')]) c.lineTo(m * x / 6.4 * k, (.5 - y / 6.4) * k); c.closePath(); c.fill();
}
function octagonBox(o, f) {
  const size = el('select', { onchange: e => f({ size: +e.target.value }) }, ...OCTAGON.map(v => el('option', { value: v, textContent: v / 100 + ' m' }))); size.value = o.size;
  return [row('Width', size), row('Word STOP', el('input', { type: 'checkbox', checked: o.word, onchange: e => f({ word: e.target.checked }) }))];
}
function roadBox(o, f) {
  const way = el('select', { onchange: e => f({ way: e.target.value }) }, ...Object.keys(ROAD_N).map(v => el('option', { value: v, textContent: ROAD_N[v] }))), size = el('select', { onchange: e => f({ size: +e.target.value }) }, ...ROAD.map(v => el('option', { value: v, textContent: v / 100 + ' m' }))); way.value = o.way; size.value = o.size;
  return [row('Direction', way), row('Length', size)];
}
/* "Zutritt verboten": yellow frame, no-pedestrians sign, four lines of text; and the round sign alone. Height of the frame = 1. The next lines are the same text as in make_signs2.py. */
const SMALL = {
    "Z": "3.6|0,6 3.6,6 0,0 3.6,0", "D": "3.4|0,0 0,6 2.2,6 3.4,4.8 3.4,1.2 2.2,0 0,0", "T": "3.6|0,6 3.6,6|1.8,6 1.8,0", "a": "2.7|0.2,4 1.9,4 2.7,3.3 2.7,0|2.7,2.4 0.8,2.4 0,1.7 0,0.7 0.8,0 1.9,0 2.7,0.8",
    "b": "2.7|0,6 0,0|0,0.9 0.8,0 1.9,0 2.7,0.9 2.7,3.1 1.9,4 0.8,4 0,3.1", "c": "2.5|2.5,3.3 1.8,4 0.8,4 0,3.1 0,0.9 0.8,0 1.8,0 2.5,0.7", "d": "2.7|2.7,6 2.7,0|2.7,0.9 1.9,0 0.8,0 0,0.9 0,3.1 0.8,4 1.9,4 2.7,3.1",
    "e": "2.6|0,2.1 2.6,2.1 2.6,3.1 1.8,4 0.8,4 0,3.1 0,0.9 0.8,0 1.8,0 2.5,0.6", "é": "2.6|0,2.1 2.6,2.1 2.6,3.1 1.8,4 0.8,4 0,3.1 0,0.9 0.8,0 1.8,0 2.5,0.6|1,5.4 1.9,6.4", "f": "1.7|1.7,6 1.2,6 0.6,5.4 0.6,0|0,4 1.6,4",
    "g": "2.7|2.7,4 2.7,-0.9 1.9,-1.8 0.3,-1.8|2.7,0.9 1.9,0 0.8,0 0,0.9 0,3.1 0.8,4 1.9,4 2.7,3.1", "h": "2.6|0,6 0,0|0,3.1 0.9,4 1.8,4 2.6,3.2 2.6,0", "i": "0|0,4 0,0|0,5.7 0,6", "n": "2.6|0,4 0,0|0,3.1 0.9,4 1.8,4 2.6,3.2 2.6,0",
    "o": "2.7|0.8,0 1.9,0 2.7,0.9 2.7,3.1 1.9,4 0.8,4 0,3.1 0,0.9 0.8,0", "p": "2.7|0,4 0,-1.8|0,0.9 0.8,0 1.9,0 2.7,0.9 2.7,3.1 1.9,4 0.8,4 0,3.1", "r": "1.5|0,4 0,0|0,2.9 0.8,3.8 1.5,4", "s": "2.3|2.3,3.4 1.7,4 0.6,4 0,3.4 0,2.7 0.6,2.2 1.7,1.8 2.3,1.3 2.3,0.6 1.7,0 0.6,0 0,0.6",
    "t": "1.6|0.6,5.4 0.6,0.6 1.1,0 1.6,0|0,4 1.5,4", "u": "2.6|0,4 0,0.8 0.8,0 1.7,0 2.6,0.9|2.6,4 2.6,0", "v": "2.6|0,4 1.3,0 2.6,4", "'": "0|0,6 0,4.8", " ": "0.3|",
};
const ZUTRITT = {"w": 2.2, "line": .06, "x": 1.42, "cap": .12, "b": .9, "gap": 1.7, "ys": [.29, .46, .64, .82], "ws": [.84, .92, .92, 1.15], "at": [.45, .49], "d": .535, "rings": [.2575, .185]};
const ZUT_TEXT = {"a": ["Zutritt verboten", "Défense d'entrer", "Divieto d'accesso", "Trepassing prohibited"], "b": ["Zutritt verboten", "Défense d'entrer", "Divieto d'accesso", "Trespassing prohibited"]};
const WALKER = {"head": [-.012, -.116, .017], "lines": [[.05, [-.008, -.07], [.002, -.005]], [.026, [-.006, -.002], [-.026, .055], [-.066, .108]], [.026, [.01, -.002], [.024, .056], [.045, .108]], [.018, [-.02, -.076], [-.054, -.05], [-.074, -.012]], [.018, [.004, -.076], [.03, -.045], [.052, -.018]]]};
const ZUT_SIZES = [250, 300, 350, 370, 400, 450, 500, 600], WALK_SIZES = [80, 100, 150, 200, 250, 300], ZUT_N = { a: 'As painted (Trepassing)', b: 'Trespassing' };
for (const kind in ZUT_N) for (const cm of ZUT_SIZES) { const id = `marking_zutritt_${kind}_${cm}`; TYPES[id] = { n: `No entry, four languages, ${cm / 100} m${kind === 'b' ? ', Trespassing' : ''}`, g: 'Signs', c: YELLOW, size: 1, z: cm / 100, zk: '', base: id, sign: 'entry', shape: 'zutritt', kind, cm, sub: true }; }
for (const cm of WALK_SIZES) { const id = `marking_nowalk_${cm}`; TYPES[id] = { n: `No pedestrians, ${cm / 100} m`, g: 'Signs', c: TYPES.nowalk.c, size: 1, round: true, z: cm / 100, zk: '', base: id, sign: 'entry', shape: 'nowalk', cm, sub: true }; }
const isZutritt = it => !!it.at && typeOf(it).shape === 'zutritt', isNowalk = it => !!it.at && typeOf(it).shape === 'nowalk', zutrittType = o => `marking_zutritt_${o.kind}_${o.size}`, nowalkType = o => `marking_nowalk_${o.size}`;
/* The text as lines, middle of the stroke, [right, up] in heights of the frame from its middle. */
function smallText(text, y, wide) {
  const Z = ZUTRITT, unit = Z.cap / (6 + Z.b), L = []; let x = 0;
  for (const ch of text) { const [w, ...lines] = SMALL[ch].split('|'); for (const l of lines) if (l) L.push(l.split(' ').map(p => p.split(',')).map(([a, b]) => [x + +a, +b])); x += +w + Z.gap; }
  x -= Z.gap; const f = (wide / unit - Z.b) / x; return L.map(l => l.map(([a, b]) => [(a - x / 2) * f * unit + Z.x - Z.w / 2, (b + Z.b / 2) * unit + .5 - y]));
}
const ZUT_LINES = {}; for (const kind in ZUT_TEXT) ZUT_LINES[kind] = ZUT_TEXT[kind].flatMap((t, i) => smallText(t, ZUTRITT.ys[i], ZUTRITT.ws[i]));
function drawWalker(c, k, x0, y0) {                                   // k = pixels for one height of the frame
  const disc = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x0 + x * k, y0 + y * k, r * k, 0, 7); c.fill(); }, [a, b] = ZUTRITT.rings;
  disc(0, 0, ZUTRITT.d / 2, WHITE); disc(0, 0, a, TYPES.nowalk.c); disc(0, 0, b, WHITE); disc(...WALKER.head, BLACK);
  c.strokeStyle = BLACK; c.lineCap = 'square'; c.lineJoin = 'miter'; for (const [w, ...P] of WALKER.lines) { c.lineWidth = w * k; c.beginPath(); P.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x0 + x * k, y0 + y * k)); c.stroke(); }
}
function drawZutritt(c, t, k) {
  const Z = ZUTRITT, h = k / Z.w, l = Z.line; c.strokeStyle = t.c; c.lineCap = 'square'; c.lineJoin = 'miter'; c.lineWidth = l * h; c.strokeRect((l - Z.w) / 2 * h, (l - 1) / 2 * h, (Z.w - l) * h, (1 - l) * h);
  c.lineWidth = Z.b * Z.cap / (6 + Z.b) * h; c.beginPath(); for (const L of ZUT_LINES[t.kind]) L.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x * h, -y * h)); c.stroke();
  drawWalker(c, h, (Z.at[0] - Z.w / 2) * h, (Z.at[1] - .5) * h);
}
const sizeRow = (o, list, name, f) => { const s = el('select', { onchange: e => f({ size: +e.target.value }) }, ...list.map(v => el('option', { value: v, textContent: v / 100 + ' m' }))); s.value = o.size; return row(name, s); };
function zutrittBox(o, f) {
  const kind = el('select', { onchange: e => f({ kind: e.target.value }) }, ...Object.keys(ZUT_N).map(v => el('option', { value: v, textContent: ZUT_N[v] }))); kind.value = o.kind;
  return [sizeRow(o, ZUT_SIZES, 'Width', f), row('Spelling', kind)];
}
function drawSign(c, t, k) {
  if (t.shape === 'zutritt') return drawZutritt(c, t, k);
  if (t.shape === 'nowalk') return drawWalker(c, k / ZUTRITT.d, 0, 0);
  if (t.shape === 'octagon') return drawOctagon(c, t, k);
  if (t.shape === 'road') return drawRoad(c, t, k);
  if (t.shape === 'halt') return drawHalt(c, t, k);
  if (t.shape === 'warn') return drawWarn(c, t, k);
  const circle = (r, w) => { c.beginPath(); c.arc(0, 0, r * k, 0, 7); c.lineWidth = Math.max(1, w * k); c.strokeStyle = c.fillStyle; c.stroke(); };
  if (t.sign === 'ring') return circle(4.08, .55);
  if (t.shape) { c.beginPath(); if (t.shape === 'dot') { c.arc(0, 0, .575 * k, 0, 7); if (t.edge) { const ink = c.fillStyle; c.fillStyle = WHITE; c.fill(); c.fillStyle = ink; c.beginPath(); c.arc(0, 0, .35 * k, 0, 7); } } else { c.moveTo(-.5 * k, .5 * k); c.lineTo(.5 * k, .5 * k); c.lineTo(0, -.5 * k); } return c.fill(); }
  if (t.round) { circle(1.65, .8); c.fillStyle = WHITE; c.beginPath(); c.arc(0, 0, 1.25 * k, 0, 7); return c.fill(); }
  if (t.sign === 'roof') { const r = t.wide / 2 * k + .3; c.beginPath(); c.moveTo(-r, .25 * k + .3); c.lineTo(0, -.25 * k); c.lineTo(r, .25 * k + .3); return c.fill(); }
  if (t.sign === 'entry') { c.fillRect(-1.85 * k, -1.85 * k, 3.7 * k, 3.7 * k); c.fillStyle = WHITE; circle(1.28, .25); return c.fillRect(-.68 * k, -.14 * k, 1.35 * k, .27 * k); }
  const { w, h, b } = LETTERS[t.sign];
  if (!isOpen(t.sign)) { c.fillRect(-.21 * k - .3, -.8 * k, .42 * k + .6, 1.6 * k); c.fillStyle = { red: WHITE, black: YELLOW }[t.sign] || (WHITE_INK.includes(t.sign) ? WHITE : BLACK); }
  if (h * k < 4 || t.char === ' ') return;
  const seg = FONT[CHARS[t.char] || t.char.toLowerCase()]; if (!seg) return;
  c.strokeStyle = c.fillStyle; c.lineWidth = b * k; c.lineCap = 'square'; c.lineJoin = 'miter'; c.miterLimit = 1.42; c.beginPath();
  for (const s of seg.split('|')) {
    const P = s.split(' ').map(q => q.split(',')).map(([x, y]) => [(x / 4 - .5) * (w - b) * k, (.5 - y / 6) * (h - b) * k]), shut = s.split(' ')[0] === s.split(' ').at(-1);
    P.forEach((p, i) => shut && i === P.length - 1 ? c.closePath() : i ? c.lineTo(...p) : c.moveTo(...p));
  }
  c.stroke();
}
/* The letters of one sign. The text reads along the nearest yellow line, or along the runway where there is none. */
/* Distance between two lines of text at 100 %, in metres. */
const pitch = kind => (LETTERS[kind] || LETTERS.yellow).line;
/* A row of boxes in several colours. <C [B] C> : yellow outside, black in [ ], red in { }. */
/* Arrows that point down are the ones that point up, turned round: no new paint is needed. */
const DOWN = { '↙': '↗', '↘': '↖', '↓': '↑' }, UP = Object.fromEntries(Object.entries(DOWN).map(([d, u]) => [u, d])), turnOf = ch => DOWN[ch] ? 180 : 0, markName = (kind, ch) => `marking_${kind}_${CHARS[DOWN[ch] || ch] || ch.toLowerCase()}`;
const arrowsIn = s => s.replace(/<-+|←/g, '<').replace(/-+>|→/g, '>');      // <- and -> are arrows too
function mixedItems(text, p, rot, zk) {
  text = arrowsIn(text);
  const z = SIZES[zk][1], a = rot * Math.PI / 180, up = p[2] || height(p), all = [], cuts = [];
  for (const m of text.matchAll(/\[([^\]]*)\]?|\{([^}]*)\}?|([^\[{]+)/g)) {
    const kind = m[1] !== undefined ? 'black' : m[2] !== undefined ? 'red' : 'yellow', raw = m[1] ?? m[2] ?? m[3], words = raw.trim(), room = kind === 'black' && raw === words && m.index > 0 && m.index + m[0].length < text.length ? '' : ' '; if (!words) continue;      // a black box between two others is only as wide as its letter
    words.split(/\s*[|]\s*/).forEach((w, n) => { if (n) cuts.push(all.length); for (const ch of w === '' ? ' ' : room + w.replace(/[<>^()]/g, x => ({ '<': '←', '>': '→', '^': '↑', '(': '↖', ')': '↗' })[x]) + room) { const id = markName(kind, ch); if (TYPES[id]) all.push([id, turnOf(ch)]); } });
  }
  const spot = (i, y) => { const r = (i - (all.length - 1) / 2) * LETTERS.yellow.step * z; return [p[0] + r * Math.cos(a) + y * Math.sin(a), p[1] - r * Math.sin(a) + y * Math.cos(a), up]; }, base = { layer: 'markings', src: null, dirty: true };
  return [...all.map(([id, turn], i) => ({ ...base, id: newId(), type: id + (zk && '_' + zk), rot: (rot + turn) % 360, at: spot(i, 0) })), ...(READY.newer ? cuts : []).map(i => ({ ...base, id: newId(), type: 'marking_line_black_10_top', smooth: false, pts: [-.8 * z, .8 * z].map(y => [...spot(i - .5, y), 1, 0]) }))];
}
/* The red edge around white letters in red boxes: at least 0.5 m on every side of the text, as lines below the letters. */
function redEdge(letters) {
  const c = letters.filter(i => i.at); if (!c.length) return [];
  const a = c[0].rot * Math.PI / 180, z = typeOf(c[0]).z, R = c.map(i => i.at[0] * Math.cos(a) - i.at[1] * Math.sin(a)), O = c.map(i => i.at[0] * Math.sin(a) + i.at[1] * Math.cos(a)), r = [Math.min(...R), Math.max(...R)], o = [Math.min(...O), Math.max(...O)], x = (r[0] + r[1]) / 2, y = (o[0] + o[1]) / 2;
  return barOf([x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a), c[0].at[2]], c[0].rot, 0, 0, Math.max(o[1] - o[0] + LETTERS.red.h * z + 1, o[1] - o[0] + 1.6 * z), Math.max(r[1] - r[0] + LETTERS.red.w * z + 1, r[1] - r[0] + .42 * z), 'red', true);
}
function edgeOf(letters) {
  const want = redEdge(letters), got = want.map(e => S.items.find(i => i.type === e.type && i.pts && i.pts.length === 2 && (dist(i.pts[0], e.pts[0]) < .05 && dist(i.pts[1], e.pts[1]) < .05 || dist(i.pts[0], e.pts[1]) < .05 && dist(i.pts[1], e.pts[0]) < .05)));
  return got.every(Boolean) ? got : [];
}
function signItems(kind, p, rot, words = TYPES[kind].text + (TYPES[kind].text2 ? '\n' + TYPES[kind].text2 : ''), zk = S.signSize[kind], wide = S.wide[kind], roof = TYPES[kind].roof, edge = false) {
  if (edge && kind === 'red') { const n = signItems(kind, p, rot, words, zk, wide, roof); return [...n, ...redEdge(n)]; }
  if (kind === 'mixed') return mixedItems(TYPES.mixed.text, p, rot, zk);
  if (TYPES[kind].roof) kind = TYPES[kind].write; words = arrowsIn(words);
  const ring = kind === 'stand'; if (kind === 'paint' || ring) kind = wide ? 'wide' : 'stand';
  if (roof) words = words.split('\n')[0].trim().slice(0, 9);
  const pad = roof && (kind === 'yellow' || kind === 'red' || boxOf(kind) in PAINTS) && words.length < 3 ? ' ' : '';                     // short stand numbers have room on both sides
  const lines = words.replace(/[<>^()]/g, x => ({ '<': '←', '>': '→', '^': '↑', '(': '↖', ')': '↗' })[x]).replace(/[a-ln-z]|(?<!\d)m/g, x => x.toUpperCase()).split('\n').map(l => [...pad + (isOpen(kind) || roof ? l.trim() : l) + pad].filter(ch => ch === ' ' || TYPES[markName(kind, ch)])).filter(l => l.length), step = LETTERS[kind].step * SIZES[zk][1], a = rot * Math.PI / 180, up = p[2] || height(p);
  const put = (type, right, top = 0, turn = 0) => ({ id: newId(), layer: 'markings', src: null, dirty: true, type: 'marking_' + type + (zk && '_' + zk), rot: turn ? (rot + turn) % 360 : rot, at: [p[0] + right * Math.cos(a) + top * Math.sin(a), p[1] - right * Math.sin(a) + top * Math.cos(a), up] });
  return [...(ring ? [put('stand_circle', 0)] : []), ...lines.flatMap((l, n) => {
    const top = ((lines.length - 1) / 2 - n) * pitch(kind) * SIZES[zk][1];
    return l.map((ch, i) => put(markName(kind, ch).slice(8), (i - (l.length - 1) / 2) * step, top, turnOf(ch))).filter(i => TYPES[i.type]);
  }), ...(roof && lines.length ? [put(`roof_${boxOf(kind)}_${Math.min(9, lines[0].length)}`, 0, 1.05 * SIZES[zk][1])] : [])];
}
/* A helipad or a framed number: made of our own lines, so every size is possible. S.pad remembers the pieces placed last. */
function padItems(tool, p, rot) {
  const t = TYPES[tool], v = k => t.fields[k][1], a = rot * Math.PI / 180, up = p[2] || height(p), fam = paintName(t.c), inkWhite = fam !== 'yellow';
  const spot = (x, y) => [p[0] + x * Math.cos(a) + y * Math.sin(a), p[1] - x * Math.sin(a) + y * Math.cos(a), up, 0, 0];
  const line = (w, ...P) => ({ id: newId(), layer: 'markings', src: null, dirty: true, smooth: false, type: `marking_line_${fam}_${widthsOf(fam).reduce((b, x) => Math.abs(x / 100 - w) < Math.abs(b / 100 - w) ? x : b)}`, pts: P.map(q => spot(...q)) });
  if (t.pad === 'panel') {                                    // black boxes without a letter cover the whole panel, the text and the frame lie on top
    const x = (v('w') - v('line')) / 2, y = (v('h') - v('line')) / 2, ok = sizesOf('black').filter(([, q]) => q[1] * .42 <= 2 * x && q[1] * 1.6 <= 2 * y), [zk, [, z]] = ok.length ? ok[ok.length - 1] : sizesOf('black')[0];
    const nx = Math.ceil(2 * x / (z * .42) - .01), ny = Math.ceil(2 * y / (z * 1.6) - .01), step = (half, size, n, i) => n < 2 ? 0 : (half - size / 2) * (2 * i / (n - 1) - 1);
    const fill = [...Array(nx * ny)].map((_, i) => ({ id: newId(), layer: 'markings', src: null, dirty: true, type: 'marking_black_space' + (zk && '_' + zk), rot, at: spot(step(x, z * .42, nx, i % nx), step(y, z * 1.6, ny, Math.floor(i / nx))).slice(0, 3) }));
    const frame = line(v('line'), [-x, -y], [-x, y], [x, y], [x, -y], [-x, -y]); frame.type += '_top';
    return [frame, ...fill, ...signItems('black', [p[0], p[1], up], rot, [t.text, t.text2].filter(q => q.trim()).join('\n'), nearest('black', v('size') / 1.2), false)];
  }
  if (t.pad === 'square') {                                   // red strips side by side, the white number lies on top
    const w = v('w'), y = v('h') / 2, n = Math.ceil(w / 2 - .001), s = WIDTHS.find(q => q >= w / n * 100 - .1), one = Math.min(s / 100, w), L = LETTERS.white, words = t.text.trim();
    const red = [...Array(n)].map((_, i) => { const x = n < 2 ? 0 : (w - one) * (i / (n - 1) - .5); return { ...line(1, [x, -y], [x, y]), type: 'marking_line_red_' + s }; });
    const fits = sizesOf('white').filter(([, q]) => q[1] * ((words.length - 1) * L.step + L.w) <= w && q[1] * L.h <= 2 * y), want = v('size') / L.h, near = (fits.length ? fits : sizesOf('white').slice(0, 1)).reduce((a, b) => Math.abs(b[1][1] - want) < Math.abs(a[1][1] - want) ? b : a)[0];
    /* A long text, for example 08L-26R: the narrow letters of the red box, when the wide ones don't fit or come out much too small. */
    const slim = sizesOf('red').filter(([, q]) => q[1] * .42 * words.length <= w + .02 && q[1] * 1.6 <= v('h') + .02), S1 = LETTERS.red.h, tight = (slim.length ? slim : sizesOf('red').slice(0, 1)).reduce((a, b) => Math.abs(b[1][1] * S1 - v('size')) < Math.abs(a[1][1] * S1 - v('size')) ? b : a), high = fits.length ? SIZES[near][1] * L.h : 0;
    if (words.length > 2 && high < .75 * v('size') && tight[1][1] * S1 > high) return [...red, ...signItems('red', [p[0], p[1], up], rot, words, tight[0], false, false)];
    return [...red, ...(words ? signItems('white', [p[0], p[1], up], rot, words, near, false) : [])];
  }
  if (t.pad === 'ring') {                                     // the circle comes first: remakePad finds the middle and the heading in it
    const r = (v('circle') - v('line')) / 2, ring = line(v('line'), ...[...Array(41)].map((_, i) => { const g = 2 * Math.PI * i / 40; return [r * Math.sin(g), r * Math.cos(g)]; }));
    const words = [t.text, t.text2].filter(q => q && q.trim()).join('\n'), kind = inkWhite ? 'white' : 'wide';
    return [ring, ...(t.fields.across ? [line(v('line'), [0, -v('across') / 2], [0, v('across') / 2])] : []), ...(words ? signItems(inkWhite ? 'white' : 'paint', [p[0], p[1], up], rot, words, nearest(kind, v('size') / LETTERS[kind].h), true) : [])];
  }
  if (t.pad === 'circle') {
    const r = (v('circle') - v('line')) / 2, x = (v('w') - v('bar')) / 2, y = v('h') / 2, F = TYPES.frame, q = k => F.fields[k][1], edge = v('circle') / 2;
    const arc = (from, to, n) => line(v('line'), ...[...Array(n + 1)].map((_, i) => { const g = from + (to - from) * i / n; return [r * Math.sin(g), r * Math.cos(g)]; }));
    const N = Math.max(2, Math.min(90, Math.round(t.dashes.n[1]))), step = 2 * Math.PI / N, half = Math.min(step * .45, t.dashes.l[1] / r / 2);
    const ring = t.dashed ? [...Array(N)].map((_, i) => arc((i + .5) * step - half, (i + .5) * step + half, 4)) : [arc(0, 2 * Math.PI, 40)];
    let number = [];
    if (t.text.trim()) {
      const keep = [F.text, F.c]; Object.assign(F, { text: t.text, c: t.c }); number = padItems('frame', spot(0, edge + q('h') / 2 + (t.joined ? 0 : .1)), rot); [F.text, F.c] = keep;
      const fx = (q('w') - q('line')) / 2, top = edge + q('h') - q('line') / 2, low = fx < r ? Math.sqrt(r * r - fx * fx) : 0;
      if (t.joined) number[0] = line(q('line'), [-fx, low], [-fx, top], [fx, top], [fx, low]);
    }
    return [line(v('bar'), [-x, -y], [-x, y]), line(v('bar'), [x, -y], [x, y]), line(v('bar'), [-x, 0], [x, 0]), ...ring, ...number];
  }
  const x = (v('w') - v('line')) / 2, y = (v('h') - v('line')) / 2, n = Math.max(1, t.text.trim().length), room = Math.min((v('h') - 2.5 * v('line')) / 1.7, (v('w') - 2.5 * v('line')) / (n * 1.56 - .24));
  const zk = inkWhite ? nearest('white', room) : nearest('wide', room);
  return [line(v('line'), [-x, -y], [-x, y], [x, y], [x, -y], [-x, -y]), ...(t.text.trim() ? signItems(inkWhite ? 'white' : 'paint', [p[0], p[1], up], rot, t.text.trim(), zk, true) : [])];
}
const padTurn = t => TYPES[t].pad === 'ring' ? 265.5 : 0;       // the first of 40 pieces of a circle points 94.5 degrees to the right
const drawPad = (c, tool, p, rot, k, to) => padItems(tool, p, rot).forEach(i => i.pts ? drawLine(c, typeOf(i), i.pts.map(to), k) : drawSymbol(c, typeOf(i), to(i.at), i.rot, k));
const padChosen = c => S.pad && c.length === S.pad.ids.length && c.every(i => S.pad.ids.includes(i.id)) ? S.pad : null;
function placePad(tool, p, rot, old = []) { const n = padItems(tool, p, rot), ids = n.map(i => i.id); S.pad = { tool, ids, text: TYPES[tool].text, text2: TYPES[tool].text2 }; commit([...S.items.filter(i => !old.includes(i.id)), ...n], ids); }
/* New sizes for the pad placed last, where it stands now. */
function remakePad() {
  const t = S.pad.tool, all = S.pad.ids.map(byId), a = all[0].pts, P = TYPES[t].pad === 'circle' ? [...a, ...all[1].pts] : TYPES[t].pad === 'square' ? all.flatMap(i => i.pts || []) : a.slice(0, -1);
  placePad(t, [0, 1, 2].map(k => P.reduce((s, q) => s + q[k], 0) / P.length), (Math.atan2(a[1][0] - a[0][0], a[1][1] - a[0][1]) * 180 / Math.PI + 360 + padTurn(t)) % 360, S.pad.ids);
}
/* A second piece stands like the one before it, when that is near. */
function padRot(p) { const a = S.pad && byId(S.pad.ids[0]); if (!a || dist(a.pts[0], p) > 25) return lineRot(p); const [q, r] = a.pts; return (Math.atan2(r[0] - q[0], r[1] - q[1]) * 180 / Math.PI + 360 + padTurn(S.pad.tool)) % 360; }
/* Counting: every click places the next number, and the tool stays in the hand. */
const nextText = (text, step) => text.replace(/\d+(?=\D*$)/, d => String(Math.max(0, +d + step)).padStart(d[0] === '0' ? d.length : 1, '0'));
function countOn(tool) { const t = TYPES[tool]; if (!S.count || !t.text || !/\d/.test(t.text)) return null; t.text = nextText(t.text, S.count); return tool; }
const countBox = t => /\d/.test(t.text) ? [row('Count up with each click', el('input', { type: 'checkbox', checked: !!S.count, onchange: e => { S.count = e.target.checked ? 1 : 0; canvas.focus(); refresh(); } })),
  ...(S.count ? [row('Count in steps of', num(S.count, v => { S.count = Math.round(v) || 1; canvas.focus(); refresh(); })), el('p', { textContent: `The next click places ${t.text}. Then ${nextText(t.text, S.count)}, ${nextText(t.text, 2 * S.count)} and so on. Esc: stop.` })] : [])] : [];
function padBox(tool, f) {
  const t = TYPES[tool], colour = el('select', { onchange: e => { t.c = e.target.value; f(); } }, el('option', { value: YELLOW, textContent: 'Yellow' }), el('option', { value: WHITE, textContent: 'White' }), ...Object.entries(PAINTS).map(([k, v]) => el('option', { value: v, textContent: k[0].toUpperCase() + k.slice(1) + (t.text === undefined ? '' : ', white letters') }))); colour.value = t.c;
  const tick = (n, k) => row(n, el('input', { type: 'checkbox', checked: t[k], onchange: e => { t[k] = e.target.checked; f(); } })), wide = t.pad === 'circle' && t.text.trim();
  const all = [t.fields, ...(wide ? [TYPES.frame.fields] : []), ...(t.dashes ? [{ l: t.dashes.l }] : [])].flatMap(Object.values);
  return [...(t.text !== undefined ? [row(t.pad === 'circle' ? 'Number above it' : t.text2 !== undefined ? 'Text' : 'Number', el('input', { type: 'text', value: t.text, size: 14, maxLength: 24, onchange: e => { t.text = e.target.value; f(); } }))] : []),
    ...(t.text2 !== undefined ? [row('Second line', el('input', { type: 'text', value: t.text2, size: 14, maxLength: 24, onchange: e => { t.text2 = e.target.value; f(); } }))] : []),
    ...Object.values(t.fields).concat(t.pad === 'circle' && t.text.trim() ? Object.values(TYPES.frame.fields) : []).map(q => row(q[0], num(q[1], v => { if (v >= .1 && v <= 60) q[1] = v; f(); }, { min: .1 }))), ...(t.dashes ? [tick('Dashed circle', 'dashed'), ...(t.dashed ? Object.values(t.dashes).map(q => row(q[0], num(q[1], v => { if (v > 0) q[1] = v; f(); }))) : [])] : []), ...(wide ? [tick('Frame sits on the circle', 'joined')] : []),
    row('Everything bigger or smaller, %', num(100, v => { if (v >= 20 && v <= 500) all.forEach(q => { q[1] = +(q[1] * v / 100).toFixed(3); }); f(); })), ...(t.pad === 'square' ? [] : [row('Colour', colour)])];
}
/* Round dots, plain or with a white edge. At Emmen they stand where the blue and green lines end: 0.70 m of colour, 1.15 m with the edge. */
const DOTS = ['blue', 'green', 'orange', 'yellow', 'red', 'white', 'black'], isDot = it => !!it.at && typeOf(it).shape === 'dot';
const dotType = (colour, edge, zk) => 'marking_dot_' + colour + (edge && colour !== 'white' ? '_edge' : '') + (zk && '_' + zk);
const dotParts = type => { const t = TYPES[type]; return { colour: t.base.split('_')[2], edge: !!t.edge, zk: t.zk }; };
/* The colour of the line that ends within 3 m of this spot. */
function dotInk(p) {
  let best = 3, ink = null;
  for (const it of S.items) {
    const m = it.pts && it.pts.length > 1 && it.layer === 'markings' && visible(it) && /^marking_(?:line_)?(blue|green|orange|yellow|white|red|black|taxi$)/.exec(it.type); if (!m) continue;
    for (const q of [it.pts[0], it.pts.at(-1)]) { const d = dist(p, q); if (d < best) { best = d; ink = m[1] === 'taxi' ? 'yellow' : m[1]; } }
  }
  return ink;
}
const dotAt = p => { const o = TYPES.dot.dot; return dotType(o.auto && dotInk(p) || o.colour, o.edge, o.zk); };
function dotBox(o, f) {
  const colour = el('select', { onchange: e => f({ colour: e.target.value }) }, ...DOTS.map(k => el('option', { value: k, textContent: k[0].toUpperCase() + k.slice(1) })));
  const size = el('select', { onchange: e => f({ zk: e.target.value }) }, ...sizesOf('marking_dot_blue').map(([k, [, z]]) => el('option', { value: k, textContent: (1.15 * z).toFixed(2) + ' m' + (k ? '' : ', as at Emmen') }))); colour.value = o.colour; size.value = o.zk;
  return [row('Colour', colour), row('White edge', el('input', { type: 'checkbox', checked: o.edge, disabled: o.colour === 'white', onchange: e => f({ edge: e.target.checked }) })), row('Size', size)];
}
function lineRot(p) {
  let best = 20, v = null;
  for (const it of S.items) if (it.pts && it.layer === 'markings' && /marking_(taxi$|yellow|line_yellow|line_blue|line_green|line_orange)/.test(it.type)) { const P = path(it); for (let i = 1; i < P.length; i++) { const d = nearestOnSegment(p, P[i - 1], P[i]).d; if (d < best && dist(P[i - 1], P[i]) > .01) { best = d; v = [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]]; } } }
  return v ? (Math.atan2(v[0], v[1]) * 180 / Math.PI + 360) % 360 : numberRot(p);
}
/* All letters that belong to the same sign: neighbours with the same direction, close together. */
function wordOf(it) {
  const found = [it], reach = t => t.z * (t.sign === 'ring' ? 2.5 : t.sign === 'stand' ? 2.1 : t.sign === 'wide' ? 3.2 : t.sign === 'white' ? 2.1 : t.sign === 'roof' ? 1.2 : .55);
  const kin = t => t.kin || (t.sign === 'ring' || t.sign === 'wide' ? 'stand' : t.sign), same = (s, t) => (kin(s) === kin(t) || (s.kin || t.kin) && boxOf(kin(s)) === boxOf(kin(t))) && (s.z === t.z || kin(s) === 'stand');      // only parts of one kind and size make one sign
  const turn = it.rot * Math.PI / 180, sn = Math.sin(turn), cs = Math.cos(turn);
  const below = (a, b, t) => { const e = b.at[0] - a.at[0], n = b.at[1] - a.at[1], gap = pitch(t.sign) * t.z; return t.sign !== 'ring' && t.sign === typeOf(a).sign && t.z === typeOf(a).z && Math.abs(Math.abs(e * sn + n * cs) - gap) < .02 * t.z && Math.abs(e * cs - n * sn) < .6 * t.z; };
  for (const a of found) for (const b of S.items) { const t = typeOf(b); if (t.sign && t.sign !== 'entry' && same(typeOf(a), t) && !found.includes(b) && Math.abs(Math.cos((a.rot - b.rot) * Math.PI / 180)) > .99 && (dist(a.at, b.at) < Math.max(reach(t), reach(typeOf(a))) || below(a, b, t))) found.push(b); }
  return typeOf(it).sign === 'red' ? [...found, ...edgeOf(found)] : found;
}
/* The sign that the selection belongs to: its letters, text and centre. */
function signOf(c) {
  const all = c.length && typeOf(c[0]).sign && typeOf(c[0]).sign !== 'entry' ? wordOf(c[0]) : []; if (!all.length || !c.every(i => all.includes(i)) || !all.every(editable)) return null;
  const main = UP[typeOf(c[0]).char] && all.find(i => typeOf(i).char && !UP[typeOf(i).char]) || c[0], down = i => Math.cos((i.rot - main.rot) * Math.PI / 180) < 0;      // an arrow may be turned round, the letters give the direction
  const a = main.rot * Math.PI / 180, over = i => i.at[0] * Math.sin(a) + i.at[1] * Math.cos(a), right = i => i.at[0] * Math.cos(a) - i.at[1] * Math.sin(a), ring = all.find(i => typeOf(i).sign === 'ring'), chars = all.filter(i => typeOf(i).char).sort((p, q) => right(p) - right(q)), roof = all.find(i => typeOf(i).sign === 'roof'); if (!ring && !chars.length) return null;
  const look = chars.length ? typeOf(chars[0]).sign : 'stand', wide = look === 'wide', kind = ring || wide ? 'stand' : look, rows = [], z = typeOf(c[0]).z;
  for (const i of [...chars].sort((p, q) => over(q) - over(p))) { const r = rows.find(r => Math.abs(over(r[0]) - over(i)) < .7 * z); r ? r.push(i) : rows.push([i]); }
  const text = rows.map(r => r.sort((p, q) => right(p) - right(q)).map((i, n) => (n && isOpen(look) && right(i) - right(r[n - 1]) > 1.5 * LETTERS[look].step * z ? ' ' : '') + (down(i) && UP[typeOf(i).char] || typeOf(i).char)).join('')).map(l => roof ? l.trim() : l).join('\n');
  const R = chars.map(right), O = chars.map(over), r = chars.length && (Math.min(...R) + Math.max(...R)) / 2, o = chars.length && (Math.min(...O) + Math.max(...O)) / 2;
  return { all, edge: all.some(i => i.pts), kind, look, wide, ring, roof: !!roof, zk: typeOf(c[0]).zk, rot: main.rot, text, rows: rows.length, at: ring ? ring.at : [r * Math.cos(a) + o * Math.sin(a), -r * Math.sin(a) + o * Math.cos(a), chars[0].at[2]] };
}
/* Words in a circle, such as HOT REF, are painted in wide letters, numbers in tall ones. */
function rewrite(sign, text, zk = sign.zk, wide = sign.wide || !!sign.ring && /[a-z]{3}/i.test(text) && !/[a-z]{3}/i.test(sign.text)) {
  if (wide && !sizesOf('wide').some(([k]) => k === zk)) zk = nearest('wide', SIZES[zk][1]);
  const n = signItems(sign.kind, sign.at, sign.rot, text, zk, wide, sign.roof, sign.edge).filter(i => sign.ring || typeOf(i).sign !== 'ring'); if (!n.some(i => typeOf(i).char)) return refresh();
  commit([...S.items.filter(i => !sign.all.includes(i)), ...n], n.map(i => i.id));
}
/* From the middle of a sign to its right edge at 100 %, in metres. */
const halfOf = sign => sign.ring ? 4.35 : Math.max(...sign.text.split('\n').map(l => l.length)) * LETTERS[sign.look].step / 2;
const nearest = (id, want) => sizesOf(id).reduce((a, b) => Math.abs(b[1][1] - want) < Math.abs(a[1][1] - want) ? b : a)[0];
const letterBox = (now, f) => { const s = el('select', { onchange: e => f(e.target.value === 'wide') }, el('option', { value: 'tall', textContent: 'Tall and narrow' }), el('option', { value: 'wide', textContent: 'Wide and bold' })); s.value = now ? 'wide' : 'tall'; return row('Letters', s); };
const sizeBox = (now, f, id) => { const s = el('select', { onchange: e => f(e.target.value) }, ...sizesOf(id).map(([k, [n]]) => el('option', { value: k, textContent: n }))); s.value = now; return row('Size', s); };
function drawSymbol(c, t, p, rot, k) {
  const s = t.size || 9, px = Math.max(s * k, 5);
  c.save(); c.translate(p[0], p[1]); c.rotate(rot * Math.PI / 180); c.fillStyle = t.c;
  if (t.obj) {
    const B = t.beams || (t.beams = beamsOf('obj:' + t.obj.name)), L = beamLength(k);
    if (B.length && k > (B[0][0] === null ? 1.4 : .6) && beamsOn()) { if (/papi/i.test(t.obj.name)) for (const [i, [a, col]] of (/_l$/i.test(t.obj.name) ? [B[1], B[1], B[0], B[0]] : /set/i.test(t.obj.name) ? [B[0], B[0], B[1], B[1]] : B).entries()) drawBeams(c, [[a, col]], [(i - (/set/i.test(t.obj.name) ? 1.5 : .5)) * Math.max(L * .5, /set/i.test(t.obj.name) ? t.size * k / 4 : 0), 0], -Math.PI / 2, L); else drawBeams(c, B, [0, 0], -Math.PI / 2, L); }
    drawObject(c, t, k); return c.restore();
  }
  if (t.sign) { drawSign(c, t, k * t.z); return c.restore(); }
  if (DIGITS[t.text]) {
    c.beginPath(); for (const q of DIGITS[t.text].split('|')) { q.split(' ').forEach((v, i) => { const [x, y] = v.split(','); c[i ? 'lineTo' : 'moveTo'](x * px / s, y * px / s); }); c.closePath(); } c.fill();
  } else if (t.text) {
    c.font = `bold ${px / .72}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.scale(.62, 1); c.fillText(t.text, 0, px / 2);
  } else if (t.circle) {
    c.beginPath(); c.arc(0, 0, px / 2, 0, 7); c.fill(); c.lineWidth = Math.max(1, px * .05); c.strokeStyle = WHITE; c.stroke();
  } else if (t.arrow) {
    c.beginPath(); for (const [x, y] of [[-4.61, 0], [4.54, -1.52], [4.66, -.83], [-.35, 0], [4.66, .83], [4.54, 1.52]]) c.lineTo(x * px / s, y * px / s); c.fill();      // ED's shape: it points to the left of its heading
  } else { c.globalAlpha = .6; c.strokeStyle = t.c; c.lineWidth = 1.5; c.strokeRect(-px / 2, -px / 2, px, px); }
  c.restore();
}
/* The parked aircraft, seen from above: DCS parks it with the nose (red dot) towards the side where it drives in. Down = nose. */
const PLANE = [[0, .4], [.06, .27], [.08, .08], [.37, -.13], [.37, -.23], [.08, -.2], [.07, -.29], [.19, -.37], [.19, -.42], [0, -.4]];
function drawParked(c, w, l) {
  const u = Math.min(w, l); c.save(); c.globalAlpha *= .85; c.beginPath(); for (const [x, y] of PLANE) c.lineTo(x * u, y * l); for (const [x, y] of [...PLANE].reverse()) c.lineTo(-x * u, y * l); c.closePath(); c.fillStyle = '#eef1f4'; c.fill(); c.strokeStyle = '#1d2329'; c.lineWidth = 1; c.stroke();
  c.beginPath(); c.arc(0, .4 * l, Math.max(2, Math.min(6, u * .05)), 0, 7); c.fillStyle = '#ff2a2a'; c.fill(); c.restore();
}
function drawStand(it, p) {
  if (/^rwy_/.test(it.type)) {                                   // a bar across the runway; the aircraft starts here towards the other end
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate((it.rot + 90) * Math.PI / 180); ctx.strokeStyle = ctx.fillStyle = TYPES[it.type] ? TYPES[it.type].c : BLUE; ctx.lineWidth = 3; const s = Math.max(9, 4 * S.view.k);
    ctx.beginPath(); ctx.moveTo(-1.6 * s, 0); ctx.lineTo(1.6 * s, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-.5 * s, .3 * s); ctx.lineTo(.5 * s, .3 * s); ctx.lineTo(0, 1.3 * s); ctx.fill(); ctx.restore(); return;
  }
  const m = /_(\d+)(?:_(\d+))?x(\d+)(?:_(\d+))?m/.exec(it.type), k = S.view.k;
  const w = m ? (+m[1] + (m[2] || 0) / 10 ** (m[2] || '').length) * k : 6 * k, l = m ? (+m[3] + (m[4] || 0) / 10 ** (m[4] || '').length) * k : 6 * k;
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate((it.rot + 90) * Math.PI / 180); ctx.strokeStyle = BLUE; ctx.lineWidth = 1.2;      // up = the way the aircraft drives in
  ctx.strokeRect(-w / 2, -l / 2, w, l); drawParked(ctx, w, l); ctx.restore();
}
const inView = (P, W, H) => {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (const p of P) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }
  return c > -40 && a < W + 40 && d > -40 && b < H + 40;
};
let queued = false;
function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } }
function paint() {
  const [W, H] = size(), r = devicePixelRatio;
  if (canvas.width !== Math.round(W * r) || canvas.height !== Math.round(H * r)) { canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
  ctx.setTransform(r, 0, 0, r, 0, 0);
  drawPhoto(W, H); drawEdge(W, H); drawReal(W, H);
  const order = { taxi: 0, markings: 1, objects: 2, lights: 3 }, rank = i => i.layer === 'objects' && clearOf(typeOf(i)) ? -1 : order[i.layer];
  const rings = S.items.filter(i => S.sel.has(i.id) && typeOf(i).sign === 'ring'), whole = signOf(chosen());
  for (const it of [...S.items].sort((a, b) => rank(a) - rank(b) || (a.layer === 'markings' ? levelOf(a) - levelOf(b) : 0))) {
    if (!visible(it)) continue;
    const t = typeOf(it), P = (it.pts ? path(it) : [it.at]).map(toScreen);
    if (!inView(t.obj ? [-1, 1].flatMap(s => [[P[0][0] + s * t.size * S.view.k, P[0][1] + s * t.size * S.view.k]]) : P, W, H)) continue;
    if (S.sel.has(it.id) && t.obj) {
      const k = S.view.k, b = t.box; ctx.save(); ctx.translate(...P[0]); ctx.rotate(it.rot * Math.PI / 180); ctx.lineWidth = 3; ctx.strokeStyle = '#ff2fa8'; ctx.strokeRect(b[0] * k - 4, -b[3] * k - 4, (b[2] - b[0]) * k + 8, (b[3] - b[1]) * k + 8); ctx.restore();
    } else if (S.sel.has(it.id)) {
      if (it.pts) stroke(ctx, P, Math.max(5, (t.w || .3) * S.view.k + 5), '#ff2fa8aa');
      else if ((!whole || whole.ring) && !padChosen(chosen()) && (t.sign !== 'stand' && t.sign !== 'wide' || !rings.some(r => dist(r.at, it.at) < 4.35 * typeOf(r).z))) { ctx.beginPath(); ctx.arc(P[0][0], P[0][1], Math.max(12, t.sign === 'ring' ? 4.35 * t.z * S.view.k + 4 : (t.sign ? { stand: 1.5, wide: 1.3, entry: t.size * .75 }[t.sign] || 1 : 6.2) * (t.z || 1) * S.view.k), 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff2fa8'; ctx.stroke(); }
    }
    if (it.pts) it.layer === 'taxi' ? stroke(ctx, P, /^runway_/.test(it.type) ? 2 : 1.2, /^runway_/.test(it.type) ? '#ff9d3c' : '#5fd3e8', [7, 5]) : drawLine(ctx, t, P, S.view.k);
    else it.layer === 'taxi' ? drawStand(it, P[0]) : drawSymbol(ctx, t, P[0], it.rot, S.view.k);
  }
  if (!S.locked.has('g:' + TAXI) && !S.hidden.has('g:' + TAXI)) for (const s of overlaps()) { const q = cornersOf(s, 0).map(toScreen); ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff9d3c'; ctx.stroke(); }
  if (!S.locked.has('g:' + TAXI) && !S.hidden.has('g:' + TAXI)) for (const p of looseEnds()) { const q = toScreen(p); ctx.beginPath(); ctx.arc(q[0], q[1], 11, 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff5a3c'; ctx.stroke(); }
  if (whole && !whole.ring) { const q = toScreen(whole.at), z = SIZES[whole.zk][1] * S.view.k, x = halfOf(whole) * z + 3, y = ((whole.kind === 'stand' ? LETTERS[whole.look].h / 2 : whole.look === 'white' ? .85 : .8) + (whole.rows - 1) * pitch(whole.look) / 2) * z + 3; ctx.save(); ctx.translate(...q); ctx.rotate(whole.rot * Math.PI / 180); ctx.lineWidth = 2; ctx.strokeStyle = '#ff2fa8'; ctx.strokeRect(-x, -y, 2 * x, 2 * y); ctx.restore(); }
  drawMissed(); drawHandles(); drawDraft(); drawRealTip(W);
  if (S.drag && /box|auto/.test(S.drag.kind)) {
    const [a, b] = [S.drag.from, S.mouse]; ctx.strokeStyle = '#ff2fa8'; ctx.fillStyle = '#ff2fa822'; ctx.lineWidth = 1;
    ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  }
  $('scale').firstElementChild.style.width = scaleBar()[0] + 'px'; $('scale').lastElementChild.textContent = scaleBar()[1] + ' m';
}
function scaleBar() { for (const m of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) if (m * S.view.k > 45) return [m * S.view.k, m]; return [90, Math.round(90 / S.view.k)]; }

/* Handles of the one selected line: circles = points, small dots = bend, blue = round a corner, plus = continue the line. */
/* The green handle above the selection: drag it to turn everything that is selected. */
function turnHandle() {
  const c = chosen(); if (S.tool || !c.length || !c.every(editable)) return [];
  if (S.drag && S.drag.kind === 'turn' && S.drag.moved) return [{ kind: 'turn', p: S.mouse, from: S.drag.c, deg: S.drag.deg }];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity; const [W, H] = size();
  for (const i of c) { const t = typeOf(i), pad = i.pts ? 0 : (t.sign === 'ring' ? 4.35 : (t.size || 2) / 2) * (t.z || 1) * S.view.k; for (const p of (i.pts || [i.at]).map(toScreen)) { x0 = Math.min(x0, p[0] - pad); x1 = Math.max(x1, p[0] + pad); y0 = Math.min(y0, p[1] - pad); } }
  const x = (x0 + x1) / 2, q = [Math.max(16, Math.min(W - 16, x)), Math.max(16, Math.min(H - 16, y0 - 46))];
  return [{ kind: 'turn', p: q, from: [q[0], Math.max(q[1], y0 - 6)] }];
}
const handles = () => [...ownHandles(), ...turnHandle()];
function ownHandles() {
  const c = chosen(), sign = !S.tool && signOf(c);
  if (sign) { const q = toScreen(sign.at), r = halfOf(sign) * SIZES[sign.zk][1] * S.view.k, a = sign.ring ? 0 : sign.rot * Math.PI / 180; return r < 14 ? [] : [{ kind: 'size', p: [q[0] + r * Math.cos(a), q[1] + r * Math.sin(a)] }]; }
  if (c.length !== 1 || !c[0].pts || !editable(c[0]) || S.tool) return [];
  const it = c[0], P = it.pts.map(toScreen), out = [];
  let last = null;
  P.forEach((p, i) => {
    const end = i === 0 || i === P.length - 1;
    if (!end && last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 11) return;
    out.push({ kind: 'pt', i, p }); last = p;
  });
  for (let i = 1; i < P.length - 1; i++) {
    const near = Math.min(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), Math.hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]));
    if (near < 30 || !isCorner(it, i)) continue;
    const b = bend(P[i - 1], P[i], P[i + 1]), per = 1 / Math.cos(b.turn / 2) - 1;    // how far the arc is from the corner, per metre of radius
    if (b.turn < .15 || b.turn > 3) continue;
    const far = 20 + Math.min((it.pts[i][4] || 0) * S.view.k * per, near);
    out.push({ kind: 'round', i, per, dir: b.dir, p: [P[i][0] + b.dir[0] * far, P[i][1] + b.dir[1] * far] });
  }
  if (it.smooth && S.point !== null && it.pts[S.point] && !it.pts[S.point][3]) {
    const q = it.pts[S.point]; handlesOf(it.pts, S.point).forEach((h, side) => { if ((h[0] || h[1]) && it.pts[S.point + (side ? -1 : 1)]) out.push({ kind: 'ctl', i: S.point, side, p: toScreen([q[0] + h[0], q[1] + h[1]]) }); });
  }
  const mids = curveMids(it, P);
  for (let i = 1; i < P.length; i++) if (Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) > 34)
    out.push({ kind: 'mid', i, p: mids[i] });
  for (const [a, b, i] of [[P[0], P[1], 0], [P[P.length - 1], P[P.length - 2], P.length - 1]]) {
    const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    out.push({ kind: 'plus', i, p: [a[0] + (a[0] - b[0]) / l * 22, a[1] + (a[1] - b[1]) / l * 22] });
  }
  return out;
}
/* The spot in the middle of each stretch, on the drawn curve. */
function curveMids(it, P) {
  if (!it.smooth) return P.map((p, i) => i && [(p[0] + P[i - 1][0]) / 2, (p[1] + P[i - 1][1]) / 2]);
  const c = spline(it.pts); return P.map((_, i) => i && toScreen(c.out[Math.round((c.at[i] + c.at[i - 1]) / 2)]));
}
function drawControl(p, q) {
  ctx.beginPath(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#1e88ff'; ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
  ctx.beginPath(); ctx.rect(q[0] - 4, q[1] - 4, 8, 8); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
}
function drawHandles() {
  const it = chosen()[0];
  for (const h of handles()) {
    const [x, y] = h.p; ctx.lineWidth = 1.5; ctx.beginPath();
    if (h.kind === 'turn') {
      ctx.strokeStyle = '#fff'; ctx.moveTo(...h.from); ctx.lineTo(x, y); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fillStyle = '#12945a'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 3.8, -2.2, 2.4); ctx.stroke();
      if (h.deg !== undefined) { ctx.font = 'bold 14px Arial, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const t = h.deg.toFixed(1) + '°'; ctx.fillStyle = '#000b'; ctx.fillRect(x + 14, y - 11, ctx.measureText(t).width + 12, 22); ctx.fillStyle = '#fff'; ctx.fillText(t, x + 20, y); }
    } else if (h.kind === 'plus') {
      ctx.fillStyle = '#ff2fa8'; ctx.arc(x, y, 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); ctx.stroke();
    } else if (h.kind === 'mid') { ctx.arc(x, y, 3, 0, 7); ctx.fillStyle = '#ffffffcc'; ctx.fill(); ctx.strokeStyle = '#0008'; ctx.stroke(); }
    else if (h.kind === 'ctl') { drawControl(toScreen(it.pts[h.i]), h.p); }
    else if (h.kind === 'round') { ctx.arc(x, y, 6, 0, 7); ctx.fillStyle = '#1e88ff'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.stroke(); }
    else {
      if (it.smooth && it.pts[h.i][3]) ctx.rect(x - 5, y - 5, 10, 10); else ctx.arc(x, y, 5.5, 0, 7);
      ctx.fillStyle = S.point === h.i ? '#ff2fa8' : '#fff'; ctx.fill(); ctx.strokeStyle = '#7a0a4c'; ctx.stroke();
    }
  }
}
/* Pen: is this spot the first point of the drawing (closes the shape)? */
const closes = p => { const D = S.draft && S.draft.pts; return !!D && !S.draft.extend && D.length > 2 && dist(p, D[0]) * S.view.k < 9; };
/* Where the next pen point goes. With Shift: in steps of 45 degrees from the piece before. */
function penSpot(w, straight) {
  const D = S.draft ? S.draft.pts : [], a = D[D.length - 1], b = D[D.length - 2];
  if (!straight || !a) return S.snap || w;
  const base = a[5] || a[6] ? Math.atan2(a[6], a[5]) : b ? Math.atan2(a[1] - b[1], a[0] - b[0]) : 0, q = Math.PI / 4;
  const g = base + Math.round((Math.atan2(w[1] - a[1], w[0] - a[0]) - base) / q) * q, l = (w[0] - a[0]) * Math.cos(g) + (w[1] - a[1]) * Math.sin(g);
  return [a[0] + l * Math.cos(g), a[1] + l * Math.sin(g)];
}
function drawDraft() {
  for (const q of looseJoints()) { const p = toScreen(q); ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = '#ff9d3c'; ctx.stroke(); }
  if (S.snap && S.mouse) { const p = toScreen(S.snap); ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#00e5ff'; ctx.stroke(); }
  if (!S.tool || !S.mouse || TYPES[S.tool].auto) return;
  const t = TYPES[S.tool], pen = S.drag && S.drag.kind === 'pen', D = S.draft && S.draft.pts, here = pen ? D[S.drag.i] : S.draft ? penSpot(toWorld(S.mouse), S.shift) : S.snap || toWorld(S.mouse);
  ctx.globalAlpha = .85;
  if (S.draft) {
    const it = { smooth: true, pts: pen ? [...D] : [...D, [here[0], here[1], here[2] || 0, 1]] };
    if (it.pts.length > 1) { const Q = path(it).map(toScreen); drawLine(ctx, t, t.arms && (S.draft.extend ? S.draft.reverse : S.armsRight) ? Q.reverse() : Q, S.view.k); }
    const l = D[D.length - 1]; if (bent(l)) for (const h of handlesOf([l], 0)) if (h[0] || h[1]) drawControl(toScreen(l), toScreen([l[0] + h[0], l[1] + h[1]]));
    if (closes(here)) { const q = toScreen(D[0]); ctx.beginPath(); ctx.arc(q[0], q[1], 9, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#00e5ff'; ctx.stroke(); }
    for (const p of S.draft.pts) { const q = toScreen(p); ctx.beginPath(); ctx.arc(q[0], q[1], 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#7a0a4c'; ctx.stroke(); }
  } else if (S.tool === 'number') numberItems(here, numberRot(here)).forEach(i => drawSymbol(ctx, typeOf(i), toScreen(i.at), i.rot, S.view.k));
  else if (t.click) { const it = icaoPlace(S.tool, toWorld(S.mouse)); if (typeof it !== 'string') for (const i of icaoItems(it, t)) drawLine(ctx, typeOf(i), i.pts.map(toScreen), S.view.k); }
  else if (t.pad) drawPad(ctx, S.tool, here, padRot(here), S.view.k, toScreen);
  else if (t.write) signItems(S.tool, here, lineRot(here), undefined, undefined, undefined, undefined, S.redEdge).sort((a, b) => !a.pts - !b.pts).forEach(i => i.pts ? drawLine(ctx, typeOf(i), i.pts.map(toScreen), S.view.k) : drawSymbol(ctx, typeOf(i), toScreen(i.at), i.rot, S.view.k));
  else if (t.board) { const p = toWorld(S.mouse); for (const i of boardItems(p, litRot(p), t.board)) drawSymbol(ctx, typeOf(i), toScreen(i.at), i.rot, S.view.k); }
  else if (t.lit || t.papi) { for (const i of setOf(toWorld(S.mouse))) drawSymbol(ctx, typeOf(i), toScreen(i.at), i.rot, S.view.k); }
  else if (t.obj) { const p = toWorld(S.mouse), g = isGate({ type: S.tool }) && gateSpot(S.tool, p); drawSymbol(ctx, t, g ? toScreen(g.at) : S.mouse, g ? g.rot : objectRot(p), S.view.k); }
  else if (t.solo) { const i = soloSpot(toWorld(S.mouse)); ctx.beginPath(); for (const c of cornersOf(i, 0)) ctx.lineTo(...toScreen(c)); ctx.closePath(); ctx.lineWidth = 2; ctx.strokeStyle = t.c; ctx.stroke(); drawStand(i, toScreen(i.at)); const e = toScreen(entryOf(i)); ctx.beginPath(); ctx.arc(e[0], e[1], 4, 0, 7); ctx.fillStyle = t.c; ctx.fill(); }
  else if (t.zutritt || t.nowalk) drawSymbol(ctx, TYPES[t.zutritt ? zutrittType(t.zutritt) : nowalkType(t.nowalk)], toScreen(here), lineRot(here), S.view.k);
  else if (t.octagon || t.road) drawSymbol(ctx, TYPES[t.octagon ? octagonType(t.octagon) : roadType(t.road)], toScreen(here), lineRot(here), S.view.k);
  else if (t.halt) drawSymbol(ctx, TYPES[haltType(t.halt)], toScreen(here), lineRot(here), S.view.k);
  else if (t.warn) drawSymbol(ctx, TYPES[warnType(t.warn)], toScreen(here), lineRot(here), S.view.k);
  else if (t.dot) drawSymbol(ctx, TYPES[dotAt(here)], toScreen(here), 0, S.view.k);
  else if (t.size) drawSymbol(ctx, t.sign ? TYPES[S.tool + (S.signSize[S.tool] && '_' + S.signSize[S.tool])] : t, toScreen(here), t.sign ? lineRot(here) : t.arrow ? (numberRot(here) + 90) % 360 : 0, S.view.k);
  ctx.globalAlpha = 1;
}

/* ---------- editing ---------- */
function commit(items, sel) {
  S.undo.push(S.items); if (S.undo.length > 200) S.undo.shift();
  S.redo = []; S.items = followGates(S.items, followPlaces(S.items, items)); if (sel) S.sel = new Set(sel);
  changed();
}
function changed() {
  for (const id of S.sel) if (!byId(id)) S.sel.delete(id);
  const one = chosen(); if (one.length !== 1 || !one[0].pts || S.point >= one[0].pts.length) S.point = null;
  S.edits++; $('saved').textContent = 'Saving…'; clearTimeout(S.saveTimer); S.saveTimer = setTimeout(save, 700); refresh();
}
const withRadius = (it, i, r) => ({ pts: it.pts.map((p, k) => (i === null || k === i) && isCorner(it, k) ? [p[0], p[1], p[2], p[3] || 0, r] : p) });
const setRadius = (it, i, r) => { S.items = replace(new Map([[it.id, edit(it, withRadius(it, i, r))]])); };
const edit = (it, patch) => ({ ...it, ...patch, dirty: true });
const replace = map => S.items.map(i => map.has(i.id) ? map.get(i.id) : i);
function change(items, fn) {
  const ok = items.filter(editable);
  if (ok.length) commit(replace(new Map(ok.map(i => [i.id, edit(i, fn(i))]))));
}
function step(from, to) { if (S[from].length) { S[to].push(S.items); S.items = S[from].pop(); changed(); } }
/* The place where the route to a parking spot has to end. */
/* One parking spot by itself. Near the free end of a taxi route it joins that end exactly; elsewhere it stands along the yellow line. */
function soloSpot(p) {
  const t = TYPES.solo, T = S.items.filter(i => i.layer === 'taxi'), L = T.filter(i => i.pts && /^taxiway_/.test(i.type)).map(path), spots = T.filter(i => i.at && /^stand_/.test(i.type)).map(entryOf); let best = null, bd = Math.max(4, 14 / S.view.k);
  if ($('magnet').checked) for (const P of L) for (const Q of [P, [...P].reverse()]) {
    const z = Q[Q.length - 1], d = dist(p, z), b = [...Q].reverse().find(q => dist(q, z) > .3);
    if (d < bd && b && !spots.some(s => dist(s, z) < .6) && !L.some(o => o !== P && o.some((q, k) => k && nearestOnSegment(z, o[k - 1], q).d < .3))) { const l = dist(b, z); bd = d; best = { z, d: [(z[0] - b[0]) / l, (z[1] - b[1]) / l] }; }
  }
  const deg = v => (Math.atan2(v[0], v[1]) * 180 / Math.PI + 630) % 360, it = { id: newId(), layer: 'taxi', src: null, dirty: true, type: t.solo };
  if (best) return { ...it, rot: deg(best.d), at: [best.z[0] + best.d[0] * IN, best.z[1] + best.d[1] * IN, best.z[2] || height(p)] };
  return { ...it, rot: ((t.turn === null ? lineRot(p) : t.turn) + 270) % 360, at: [p[0], p[1], p[2] || height(p)] };
}
const entryOf = it => { const a = (it.rot + 90) * Math.PI / 180; return [it.at[0] - IN * Math.sin(a), it.at[1] - IN * Math.cos(a)]; };
/* A parking spot or a runway end takes the ends of its routes along when it is moved or turned. */
function followPlaces(before, after) {
  const old = new Map(before.map(i => [i.id, i])), moves = [];
  for (const b of after) { const a = b.layer === 'taxi' && b.at && old.get(b.id); if (a && a !== b && /^(stand|rwy)_/.test(b.type) && (dist(a.at, b.at) > .001 || a.rot !== b.rot)) moves.push([a, b]); }
  if (!moves.length) return after;
  return after.map(r => {
    if (r.layer !== 'taxi' || !r.pts || old.get(r.id) !== r) return r;
    let pts = r.pts; const Z = pts.length - 1;
    for (const k of [0, Z]) for (const [a, b] of moves) {
      const p = r.pts[k]; if (!(/^rwy_/.test(a.type) ? dist(p, a.at) < 2.5 : dist(p, entryOf(a)) < .6)) continue;
      const t = (b.rot - a.rot) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), e = p[0] - a.at[0], n = p[1] - a.at[1];
      if (pts === r.pts) pts = r.pts.slice(); pts[k] = [b.at[0] + e * c + n * s, b.at[1] - e * s + n * c, ...p.slice(2)]; break;
    }
    return pts === r.pts ? r : { ...r, pts, dirty: true };
  });
}
/* The short routes that lead only to the parking spots in this list: they go with them. */
function ownRoutes(spots) {
  const T = S.items.filter(i => i.layer === 'taxi'), L = T.filter(i => i.pts), rest = T.filter(i => i.at && !spots.includes(i));
  return L.filter(r => { const P = path(r), ends = [P[0], P[P.length - 1]];
    return spots.some(s => ends.some(p => dist(p, entryOf(s)) < .6)) && !rest.some(s => ends.some(p => dist(p, entryOf(s)) < .6 || /^rwy_/.test(s.type) && dist(p, s.at) < 2.5))
      && !L.some(o => o !== r && [o.pts[0], o.pts[o.pts.length - 1]].some(p => P.some((q, k) => k && nearestOnSegment(p, P[k - 1], q).d < .3) && !ends.some(q => dist(p, q) < .6))); });
}
/* The four corners of a parking spot; less = metres taken off at every side. */
function cornersOf(it, less) {
  const v = s => +s.replace('_', '.'), m = /^stand_([\d_]+)x([\d_]+)m/.exec(it.type), w = v(m[1]) / 2 - less, l = v(m[2]) / 2 - less, a = (it.rot + 90) * Math.PI / 180, f = [Math.sin(a), Math.cos(a)];
  return [[-w, -l], [-w, l], [w, l], [w, -l]].map(([x, y]) => [it.at[0] + x * f[1] + y * f[0], it.at[1] - x * f[0] + y * f[1]]);
}
/* The painted lines a taxi route may follow, as [{ P, ids }]: the yellow centre lines without bars and double lines, a plain yellow line that carries on a centre line, and a row of
   white dashes that leads on from one (a taxiway painted like a runway). */
function routeLines() {
  const way = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, turn = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) * 180 / Math.PI;
  const off = (p, P) => { let m = Infinity; for (let k = 1; k < P.length; k++) m = Math.min(m, nearestOnSegment(p, P[k - 1], P[k]).d); return m; };
  const paint = S.items.filter(i => i.layer === 'markings' && i.pts && visible(i)).map(i => ({ type: i.type, P: path(i), ids: [i.id] })).filter(o => o.P.length > 1).map(o => ({ ...o, l: lengthOf(o.P) }));
  const strips = S.items.filter(i => i.layer === 'taxi' && i.pts && /^runway_/.test(i.type)).map(i => path(i)), yes = new Set(S.items.filter(isCentre).map(i => i.id));
  const wide = paint.filter(o => /yellow/.test(o.type)), bar = o => o.type !== 'marking_taxi' && (o.l < 6 || wide.some(w => w !== o && w.l > .7 * o.l && [.2, .5, .8].every(f => { const d = off(lerp(o.P[0], o.P[o.P.length - 1], f), w.P); return d > .2 && d < 2.5; })));
  const spotBoxes = S.items.filter(i => i.layer === 'taxi' && i.at && /^stand_[\d_]+x[\d_]+m/.test(i.type)).map(i => ({ i, q: cornersOf(i, -1.5) })), inside = (p, q) => [0, 1].every(k => { const u = [q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1]], x = ((p[0] - q[k][0]) * u[0] + (p[1] - q[k][1]) * u[1]) / (u[0] * u[0] + u[1] * u[1]); return x >= 0 && x <= 1; });
  const along = (P, s) => { for (let k = 1; k < P.length; k++) { const l = dist(P[k - 1], P[k]); if (s <= l) return lerp(P[k - 1], P[k], l ? s / l : 0); s -= l; } return P[P.length - 1]; };
  const twin = o => o.type === 'marking_taxi' && o.l > 20 && wideTaxi.some(w => w !== o && Math.abs(w.l - o.l) < .3 * o.l && [.3, .5, .7, .95].every(f => { const d = off(along(o.P, f * o.l), w.P); return d > .5 && d < 2.5; })), wideTaxi = paint.filter(o => o.type === 'marking_taxi');
  const out = paint.filter(o => yes.has(o.ids[0]) && !bar(o) && !twin(o) && !spotBoxes.some(s => dist(s.i.at, o.P[0]) < 60 && (o.P.every(p => inside(p, s.q)) || o.l < 12 && inside(lerp(o.P[0], o.P[o.P.length - 1], .5), s.q)))), tips = () => out.flatMap(o => [[o.P[0], way(o.P[1], o.P[0])], [o.P[o.P.length - 1], way(o.P[o.P.length - 2], o.P[o.P.length - 1])]]);
  const leadsOn = (P, far, most) => { const T = tips(); return [[P[0], way(P[0], P[1])], [P[P.length - 1], way(P[P.length - 1], P[P.length - 2])]].some(([p, inward]) => T.some(([z, d]) => { const g = dist(p, z); return g < far && turn(d, inward) < most && (g < 1.5 || turn(d, way(z, p)) < most); })); };
  for (const o of paint.filter(o => /^marking_yellow_0\d+m/.test(o.type) && o.l > 25)) if (leadsOn(o.P, 20, 12)) out.push(o);
  const dash = paint.filter(o => /^marking_line_white_\d+$/.test(o.type) && o.l > 8 && o.l < 45 && o.l < 1.01 * dist(o.P[0], o.P[o.P.length - 1]) && !strips.some(s => off(o.P[0], s) < 8)), used = new Set();
  for (const a of dash) {
    if (used.has(a)) continue; const d = way(a.P[0], a.P[a.P.length - 1]), along = p => (p[0] - a.P[0][0]) * d[0] + (p[1] - a.P[0][1]) * d[1], row = [a]; used.add(a);
    for (let more = true; more;) { more = false; for (const b of dash) if (!used.has(b)) { const near = row.reduce((x, y) => dist(y.P[0], b.P[0]) < dist(x.P[0], b.P[0]) ? y : x), q = [near.P[0], near.P[near.P.length - 1]], p = [b.P[0], b.P[b.P.length - 1]], g = Math.min(...q.flatMap(x => p.map(y => dist(x, y)))), u = way(...q); if (g > 3 && g < 75 && p.every(y => Math.abs((y[0] - q[0][0]) * u[1] - (y[1] - q[0][1]) * u[0]) < 1.5)) { row.push(b); used.add(b); more = true; } } }
    if (row.length < 5) continue; const P = row.flatMap(o => [o.P[0], o.P[o.P.length - 1]]).sort((p, q) => along(p) - along(q)); if (leadsOn(P, 40, 12)) out.push({ type: a.type, P, ids: row.map(o => o.ids[0]), l: lengthOf(P) });
  }
  return out;
}
/* Bridges gaps between line ends that carry on in the same direction. Only for the routes: the painted lines stay as they are. */
function bridged(L) {
  const strips = S.items.filter(i => i.layer === 'taxi' && i.pts && /^runway_/.test(i.type)).map(i => path(i)), gaps = [];
  const turn = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) * 180 / Math.PI, way = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const back = (P, l = 4) => { const z = P[P.length - 1]; let s = 0; for (let k = P.length - 1; k > 0; k--) { s += dist(P[k], P[k - 1]); if (s >= l || k === 1) return way(P[k - 1], z); } }, sideOf = (p, s) => Math.sign((s[1][0] - s[0][0]) * (p[1] - s[0][1]) - (s[1][1] - s[0][1]) * (p[0] - s[0][0]));
  let A = L.map(o => ({ P: o.P, ids: o.ids }));
  for (;;) {
    let best = null; const E = A.flatMap(o => [{ o, P: [...o.P].reverse() }, { o, P: o.P }].map(e => ({ ...e, z: e.P[e.P.length - 1], d: back(e.P), far: back(e.P, 40) })));
    for (const a of E) for (const b of E) {
      if (a.o === b.o || a.z[0] > b.z[0]) continue; const g = dist(a.z, b.z); if (g > 25) continue;
      const w = turn(a.d, [-b.d[0], -b.d[1]]), v = g < 1 ? 0 : Math.max(turn(a.d, way(a.z, b.z)), turn(b.d, way(b.z, a.z))); if (w > 35 || v > (g < 3 ? 45 : 18)) continue;
      if (strips.some(s => sideOf(a.z, s) !== sideOf(b.z, s))) continue;
      const cost = g / 4 + (w + v) / 3 + turn(a.far, [-b.far[0], -b.far[1]]) / 2; if (!best || cost < best.cost) best = { cost, a, b, g };
    }
    if (!best) return { lines: A, gaps };
    if (best.g > .3) gaps.push({ a: best.a.z, b: best.b.z, g: best.g });
    A = [...A.filter(o => o !== best.a.o && o !== best.b.o), { P: [...best.a.P, ...[...best.b.P].reverse().slice(best.g < .05 ? 1 : 0)], ids: [...best.a.o.ids, ...best.b.o.ids] }];
  }
}
/* Taxi routes for AI planes from the yellow centre lines. The TDK builds every crossing and its curves itself, so a route is one line from joint to joint: it meets others at a
   real corner, two joints on one side are at least 25 m apart (11 m beside parking spots), and painted curves beside a joint that is already there are left out. Parts that already have a route, or that lie
   in a parking spot in front of its entry, are left out too. chosen: lines to use. */
/* Where the piece from p to q crosses the line T. */
const crossings = (p, q, T) => T.slice(1).flatMap((d, i) => { const c = T[i], r = [q[0] - p[0], q[1] - p[1]], u = [d[0] - c[0], d[1] - c[1]], k = r[0] * u[1] - r[1] * u[0]; if (Math.abs(k) < 1e-9) return []; const s = ((c[0] - p[0]) * u[1] - (c[1] - p[1]) * u[0]) / k, v = ((c[0] - p[0]) * r[1] - (c[1] - p[1]) * r[0]) / k; return s >= 0 && s <= 1 && v >= 0 && v <= 1 ? [[p[0] + s * r[0], p[1] + s * r[1]]] : []; });
function routesFrom(chosenLines) {
  const boxed = P => { const X = P.map(p => p[0]), Y = P.map(p => p[1]); return { P, b: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }; };
  const onto = (p, l, r) => { if (p[0] < l.b[0] - r || p[0] > l.b[2] + r || p[1] < l.b[1] - r || p[1] > l.b[3] + r) return null; let h = null, s = 0; for (let k = 1; k < l.P.length; k++) { const q = nearestOnSegment(p, l.P[k - 1], l.P[k]); if (q.d < (h ? h.d : r)) h = { ...q, k, s: s + dist(l.P[k - 1], q.p) }; s += dist(l.P[k - 1], l.P[k]); } return h; };
  const thin = P => { const out = [P[0]], cut = (i, j) => { let m = .06, k = 0; for (let q = i + 1; q < j; q++) { const d = nearestOnSegment(P[q], P[i], P[j]).d; if (d > m) { m = d; k = q; } } if (k) { cut(i, k); cut(k, j); } else out.push(P[j]); }; cut(0, P.length - 1); return out; };
  const fine = P => { const o = [P[0]]; for (let i = 1; i < P.length; i++) { const n = Math.ceil(dist(P[i - 1], P[i])); for (let k = 1; k <= n; k++) o.push(lerp(P[i - 1], P[i], k / n)); } return o; };
  const way = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, bend = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) * 180 / Math.PI, corner = (u, v) => { const w = bend(u, v); return Math.min(w, 180 - w); };
  const taxi = S.items.filter(i => i.layer === 'taxi'), lines = taxi.filter(i => i.pts), net = lines.map(i => ({ ...boxed(path(i)), type: i.type, strip: /^runway_/.test(i.type), old: true, J: [] }));
  const tips = net.flatMap(l => [l.P[0], l.P[l.P.length - 1]]), spots = taxi.filter(i => i.at && /^stand_[\d_]+x[\d_]+m/.test(i.type)), face = i => { const a = (i.rot + 90) * Math.PI / 180; return [Math.sin(a), Math.cos(a)]; };
  let free = spots.filter(i => !/_na$/.test(i.type)).map(i => ({ p: entryOf(i), w: /^stand_([\d_]+)x/.exec(i.type)[1] })).filter(e => !tips.some(p => dist(p, e.p) < .6));
  let gates = taxi.filter(i => i.at && /^rwy_/.test(i.type)).map(i => { const f = face(i); return [i.at[0] + 1.55 * f[0], i.at[1] + 1.55 * f[1]]; }).filter(g => !net.some(l => !l.strip && [l.P[0], l.P[l.P.length - 1]].some(p => dist(p, g) < 3)));
  const noses = spots.map(i => { const m = /^stand_([\d_]+)x([\d_]+)m/.exec(i.type).slice(1).map(v => +v.replace('_', '.')); return { p: entryOf(i), f: face(i), w: m[0] / 2, l: m[1] / 2 + 8 }; });
  const inNose = p => noses.some(o => { const x = p[0] - o.p[0], y = p[1] - o.p[1], a = x * o.f[0] + y * o.f[1]; return a > .3 && a < o.l && Math.abs(x * o.f[1] - y * o.f[0]) < o.w; });
  let A = [];
  for (const line of chosenLines.map(i => i.P || path(i)).filter(P => lengthOf(P) >= 6 && dist(P[0], P[P.length - 1]) > 2).sort((a, b) => lengthOf(b) - lengthOf(a))) {
    const Q = fine(line), on = Q.map(p => net.some(l => onto(p, l, l.strip ? 3 : 1.5)) || A.some(l => onto(p, l.T, 1.5)));
    for (let i = 0; i < Q.length;) { let j = i; while (j < Q.length && on[j] === on[i]) j++; if (on[i] && i && j < Q.length && j - i < 12) on.fill(false, i, j); i = j; }     // only crosses another route
    Q.forEach((p, i) => { if (inNose(p)) on[i] = true; });
    for (let i = 0; i < Q.length;) { let j = i; while (j < Q.length && on[j] === on[i]) j++; if (!on[i] && j - i > 6) A.push({ ...boxed(Q.slice(i, j)), T: boxed(thin(Q.slice(i, j))) }); i = j; }
  }
  for (;;) {                                                   // pieces that meet end to end are one route
    let best = null;
    for (let i = 0; i < A.length; i++) for (let j = 0; j < i; j++) for (const e of [0, 1]) for (const f of [0, 1]) {
      if (dist(A[i].P[e ? A[i].P.length - 1 : 0], A[j].P[f ? A[j].P.length - 1 : 0]) > 2.5) continue; const P = e ? A[i].P : [...A[i].P].reverse(), Q = f ? [...A[j].P].reverse() : A[j].P, z = P[P.length - 1];
      const w = bend(way(P[Math.max(0, P.length - 6)], z), way(Q[0], Q[Math.min(5, Q.length - 1)])); if (w < 50 && (!best || w < best.w)) best = { w, i, j, P, Q };
    }
    if (!best) break;
    A = [...A.filter((_, k) => k !== best.i && k !== best.j), boxed([...best.P, ...best.Q.slice(dist(best.P[best.P.length - 1], best.Q[0]) < .3 ? 1 : 0)])];
  }
  /* Where the ray from z in direction d first meets a route. */
  const ahead = (z, d, T, far) => { let best = null; for (const t of T) for (let k = 1; k < t.P.length; k++) { const q = t.P[k - 1], g = [t.P[k][0] - q[0], t.P[k][1] - q[1]], c = d[0] * g[1] - d[1] * g[0]; if (Math.abs(c) < 1e-6 * Math.hypot(...g)) continue; const o = [q[0] - z[0], q[1] - z[1]], m = (o[0] * g[1] - o[1] * g[0]) / c, u = (o[0] * d[1] - o[1] * d[0]) / c; if (u >= 0 && u <= 1 && m > 0 && m < far(t) && (!best || m < best.d)) best = { p: [z[0] + d[0] * m, z[1] + d[1] * m], d: m, t, a: corner(d, way(q, t.P[k])) }; } return best; };
  /* Ends the line P at a parking spot, a runway point or a route. */
  const lead = (P, reach = 20) => {
    const z = P[P.length - 1], d = way(P[Math.max(0, P.length - 6)], z), put = (P, p) => { const off = dist(P[P.length - 1], p), cut = Math.min(5, off * 5); if (off < .02) return P; while (P.length > 2 && dist(P[P.length - 1], p) < cut) P = P.slice(0, -1); return off > .02 ? [...P, [p[0], p[1], P[P.length - 1][2]]] : P; };
    const s = free.find(e => dist(e.p, z) < 3); if (s) return { P: put(P, s.p), spot: s };
    const g = gates.find(e => dist(e, z) < 12) || gates.find(e => dist(e, z) < 60 && bend(d, way(z, e)) < 25 && net.some(t => t.strip && [0, t.P.length - 1].some(k => dist(t.P[k], e) < 8 && bend(way(z, e), way(t.P[k], t.P[k ? k - 1 : 1])) < 12))); if (g) return { P: put(P, g), gate: g };
    let j = null; for (const t of net) { const h = onto(z, t, 4); if (h && (!j || h.d < j.d)) j = { p: h.p, d: h.d, t, a: corner(d, way(t.P[h.k - 1], t.P[h.k])) }; }
    if (!j) j = ahead(z, d, net, t => t.strip ? 35 : reach); if (!j) return { P };
    if (j.a < 35) for (let k = P.length - 4; k > 5 && dist(P[k], z) < 70; k -= 2) { const h = ahead(P[k], way(P[k - 5], P[k]), [j.t], () => 70); if (h && h.a >= 35) return { P: [...P.slice(0, k + 1), [h.p[0], h.p[1], z[2]]], t: h.t, a: h.a }; }      // a painted curve: straight on to a real corner
    return { P: put(P, j.p), t: j.t, a: j.a };
  };
  /* All joints of the lines c and t: how far along each of them, and on which side of it the other one lies (0 = it crosses). */
  const joints = (c, t) => {
    const r = [], side = (l, h, q) => { const u = way(l.P[h.k - 1], l.P[h.k]); return Math.sign(u[0] * (q[1] - h.p[1]) - u[1] * (q[0] - h.p[0])) || 1; };
    if (c.b[0] > t.b[2] + 1 || t.b[0] > c.b[2] + 1 || c.b[1] > t.b[3] + 1 || t.b[1] > c.b[3] + 1) return r;
    const tip = (l, m, own) => [0, l.P.length - 1].forEach(k => { const h = onto(l.P[k], m, .3); if (!h) return; const n = k ? k - 1 : 1, mine = k ? lengthOf(l.P) : 0, x = { a: corner(way(l.P[n], l.P[k]), way(m.P[h.k - 1], m.P[h.k])) }, q = side(m, h, l.P[n]); r.push(own ? { c: mine, cs: 0, t: h.s, ts: q, ...x } : { c: h.s, cs: q, t: mine, ts: 0, ...x }); });
    tip(c, t, true); tip(t, c, false); let s = 0;
    for (let i = 1; i < c.P.length; i++) { const a = c.P[i - 1], b = c.P[i], l = dist(a, b); let o = 0; for (let k = 1; k < t.P.length; k++) { const e = t.P[k - 1], f = t.P[k], m = dist(e, f), u = [b[0] - a[0], b[1] - a[1]], v = [f[0] - e[0], f[1] - e[1]], w = u[0] * v[1] - u[1] * v[0]; if (Math.abs(w) > 1e-9) { const g = [e[0] - a[0], e[1] - a[1]], x = (g[0] * v[1] - g[1] * v[0]) / w, y = (g[0] * u[1] - g[1] * u[0]) / w; if (x >= 0 && x <= 1 && y >= 0 && y <= 1 && !r.some(q => Math.abs(q.c - s - x * l) < 1 && Math.abs(q.t - o - y * m) < 1)) r.push({ c: s + x * l, cs: 0, t: o + y * m, ts: 0, a: corner(u.map(q => q / l), v.map(q => q / m)) }); } o += m; } s += l; }
    return r;
  };
  net.forEach((c, i) => net.slice(0, i).forEach(t => joints(c, t).forEach(j => { c.J.push({ s: j.c, side: j.cs, t, o: j.t }); t.J.push({ s: j.t, side: j.ts, t: c, o: j.c }); })));
  const tight = (a, b) => Math.abs(a.s - b.s) < (a.side && b.side && a.side !== b.side || a.spot || b.spot ? 11 : 25);
  /* Tries to add one line. Says 'far' (it reaches nothing yet), 'open' (one end is loose), 'double', 'close', or the new route. */
  const attempt = (a, loose, first) => {
    const e1 = lead(a.P), e0 = lead([...e1.P].reverse()), n = [e0, e1].filter(e => e.t || e.spot || e.gate).length; if (!n && net.length && !first) return 'far'; if (n < 2 && !loose) return 'open';
    const c = { ...boxed(thin([...e0.P].reverse())), J: [], ends: [e0, e1] }, L = lengthOf(c.P); if (L < 12) return 'close';
    if ([e0, e1].every(e => !e.spot && !e.gate)) {
      const beside = fine(c.P).every(p => net.some(t => onto(p, t, 30))), h = [e0, e1].map((e, k) => e.t && onto(k ? c.P[c.P.length - 1] : c.P[0], e.t, 1)), most = 2 * L + 60;
      if (beside && h[0] && h[1] && (e0.t === e1.t ? Math.abs(h[0].s - h[1].s) < most : e0.t.J.some(j => j.t === e1.t && Math.abs(j.s - h[0].s) + Math.abs(j.o - h[1].s) < most))) return 'double';
      if (n < 2 && L < 25) return 'double';
    }
    const all = net.flatMap(t => joints(c, t).map(j => ({ ...j, on: t }))).filter(j => !(j.on.strip && (e0.gate || e1.gate) && Math.min(j.t, lengthOf(j.on.P) - j.t) < 1)); if (all.some(j => j.a < 25)) return 'close';
    const spot = !!(e0.spot || e1.spot), mine = all.map(j => ({ s: j.c, side: j.cs })); if (mine.some((x, i) => mine.some((y, k) => k < i && tight(x, y)))) return 'close';
    if (all.some(j => j.on.J.some(o => tight({ s: j.t, side: j.ts, spot }, o)) || all.some(o => o !== j && o.on === j.on && tight({ s: j.t, side: j.ts }, { s: o.t, side: o.ts })))) return 'close';
    if (!spot && all.some(j => !j.on.strip && j.ts !== 0 && Math.min(j.t, lengthOf(j.on.P) - j.t) < 11)) return 'close';       // beside the end of another route
    all.forEach(j => { c.J.push({ s: j.c, side: j.cs, t: j.on, o: j.t }); j.on.J.push({ s: j.t, side: j.ts, t: c, o: j.c, spot }); });
    free = free.filter(e => e !== e0.spot && e !== e1.spot); gates = gates.filter(e => e !== e0.gate && e !== e1.gate); return c;
  };
  const made = [], count = { double: 0, close: 0 }; A.sort((a, b) => lengthOf(b.P) - lengthOf(a.P));
  /* The long ones first: the others join them. Where a long one ends in a painted curve that is too flat for a joint, it goes on straight instead. */
  const straight = P => { let s = 0, k = P.length - 1; const d = way(P[Math.max(0, k - 6)], P[k]); let best = null; for (; k > 8 && s < 90; k--) { s += dist(P[k], P[k - 1]); const u = way(P[k - 8], P[k]), v = way(P[Math.max(0, k - 30)], P[k - 8]); if (bend(u, d) > 12 && bend(u, v) < 3) { best = P.slice(0, k + 1); break; } } return best; };
  const atGate = a => [a.P, [...a.P].reverse()].some(P => lead(P).gate) ? 0 : 1;
  for (const a of A.filter(a => lengthOf(a.P) > 600 || lengthOf(a.P) > 60 && !atGate(a)).map(a => ({ a, g: atGate(a) })).sort((x, y) => x.g - y.g).map(x => x.a)) {
    const e = straight(a.P), s = straight([...a.P].reverse()), both = s && e && lengthOf(s) + lengthOf(e) - lengthOf(a.P) > 300 ? straight([...e].reverse()) : null, turns = [...(both ? [[[...both].reverse(), 0, 1]] : []), ...(e ? [[e, 1]] : []), ...(s ? [[[...s].reverse(), 0]] : []), [a.P]];
    const ends = P => [P, [...P].reverse()].filter(Q => { const e = lead(Q); return e.t || e.spot || e.gate; }).length;
    for (const [P, ...cut] of turns.map(t => ({ t, n: ends(t[0]) })).sort((x, y) => y.n - x.n).map(x => x.t)) { const r = attempt(boxed(P), true, true); if (typeof r === 'string') continue; r.cut = cut; net.push(r); made.push(r); A = A.filter(x => x !== a); break; }
  }
  for (let more = true; more;) {
    more = false;
    for (const loose of [false, true]) { for (const a of A) { const r = attempt(a, loose); if (r === 'far' || r === 'open') continue; A = A.filter(x => x !== a); if (typeof r === 'string') count[r]++; else { net.push(r); made.push(r); } more = true; break; } if (more) break; }
  }
  const linked = (a, k) => a.ends[k].t || a.ends[k].spot || a.ends[k].gate || net.some(t => t !== a && onto(a.P[k ? a.P.length - 1 : 0], t, .3));
  /* Ends that were loose when they were laid may reach a route by now. */
  for (const a of made) for (const k of [0, 1]) {
    if (linked(a, k)) continue; const others = net.splice(0), L = lengthOf(a.P); net.push(...others.filter(t => t !== a)); const e = lead(k ? [...a.P] : [...a.P].reverse(), a.cut && a.cut.includes(k) ? 60 : 20); net.splice(0); net.push(...others);
    if (!e.t && !e.gate) continue; const P = k ? e.P : [...e.P].reverse(), c = { ...boxed(thin(P)), J: [] }, shift = k ? 0 : lengthOf(P) - L, N = lengthOf(P);
    if (a.J.some(j => { const s = k ? j.s : L - j.s; return s > N - 11 && s > 1; })) continue;
    const at = e.t && others.filter(t => t !== a && !a.J.some(j => j.t === t)).flatMap(t => joints(c, t).map(j => ({ ...j, on: t }))); if (at && (at.some(j => j.a < 25 || j.on.J.some(o => tight({ s: j.t, side: j.ts }, o))) || !at.length)) continue;
    a.P = c.P; a.b = c.b; if (!k) a.J.forEach(j => { j.s += shift; }); a.ends[k] = e; if (e.gate) gates = gates.filter(g => g !== e.gate); (at || []).forEach(j => { a.J.push({ s: j.c, side: j.cs, t: j.on, o: j.t }); j.on.J.push({ s: j.t, side: j.ts, t: a, o: j.c }); });
  }
  /* A parking spot whose painted line reaches nothing gets another way out. */
  for (const a of [...made]) { const e = a.ends.find(q => q.spot); if (!e || a.J.length || a.ends.every((q, k) => linked(a, k))) continue; made.splice(made.indexOf(a), 1); net.splice(net.indexOf(a), 1); free.push(e.spot); }
  /* A parking spot without a painted line: straight back from its entry to the route behind it. */
  const drawn = made.length;
  for (const o of noses) { const e = free.find(f => dist(f.p, o.p) < .01); if (!e) continue; for (const w of [0, 15, -15, 30, -30, 45, -45]) { const c = Math.cos(w * Math.PI / 180), s = Math.sin(w * Math.PI / 180), d = [-o.f[0] * c + o.f[1] * s, -o.f[0] * s - o.f[1] * c], h = ahead(o.p, d, net.filter(t => !t.strip), () => 40); if (!h || h.d < 12 || h.a < 40) continue; const r = attempt(boxed(fine([[...o.p.slice(0, 2), 0], [h.p[0], h.p[1], 0]])), false); if (typeof r !== 'string') { net.push(r); made.push(r); break; } } }
  /* The rest of a route behind its last joint, when it is short and leads nowhere. */
  for (const a of made) for (const k of [0, 1]) { if (linked(a, k)) continue; const P = k ? a.P : [...a.P].reverse(); let s = 0, cut = null; for (let q = P.length - 1; q > 0 && !cut && s < 12; q--) { const l = dist(P[q], P[q - 1]); let m = Infinity; for (const t of net) if (t !== a) for (const z of [t.P[0], t.P[t.P.length - 1], ...crossings(P[q - 1], P[q], t.P)]) { const h = nearestOnSegment(z, P[q - 1], P[q]); if (h.d < .3 && dist(P[q], h.p) < m) { m = dist(P[q], h.p); cut = [...P.slice(0, q), [z[0], z[1], P[q][2]]]; } } if (cut && s + m > 12) { cut = null; break; } s += l; } if (cut) { a.P = k ? cut : cut.reverse(); a.ends[k] = { t: a }; } } /* Two ends that meet in a corner, with no third route there, become one route: ED's tools can't build a junction from two ends. */
  for (let again = true; again;) { again = false;
    for (const a of made) for (const b of made) { if (a === b || again) continue; const A = [0, 1].find(k => [b.P[0], b.P[b.P.length - 1]].some(p => dist(p, k ? a.P[a.P.length - 1] : a.P[0]) < .3)); if (A === undefined) continue;
      const c = A ? a.P[a.P.length - 1] : a.P[0], B = dist(b.P[0], c) < .3 ? 0 : 1; if (net.some(t => t !== a && t !== b && onto(c, t, .3))) continue;
      /* One of the two comes from a parking spot: it keeps its own width, so the other one goes on straight for 7 m and the parking spot's route joins it from the side. */
      const sa = a.ends.some(e => e.spot), sb = b.ends.some(e => e.spot);
      if (sa !== sb) { const m = sa ? b : a, o = sa ? a : b, k = sa ? B : A, M = k ? m.P : [...m.P].reverse(), O = (sa ? A : B) ? [...o.P].reverse() : o.P; let q = M.length - 2, w = 1; while (q > 0 && dist(M[q], c) < 2) q--; while (w < O.length - 1 && dist(O[w], c) < 2) w++; const d = way(M[q], c), x = bend(d, way(c, O[w]));
        if (x > 40 && x < 140) { const E = [c[0] + d[0] * 7, c[1] + d[1] * 7, c[2]]; m.P = k ? [...m.P, E] : [E, ...m.P]; again = true; continue; } }
      const P = A ? a.P : [...a.P].reverse(), Q = B ? [...b.P].reverse() : b.P, far = net.filter(t => t !== a && t !== b).flatMap(t => [t.P[0], t.P[t.P.length - 1]]).map(p => dist(p, c)), r = Math.min(12, lengthOf(P) / 2, lengthOf(Q) / 2, ...far.map(d => Math.max(1, d - 1)));
      const cut = (L, r) => { for (let k = L.length - 1, s = r; k > 0; k--) { const l = dist(L[k], L[k - 1]); if (l > s) return [...L.slice(0, k), lerp(L[k], L[k - 1], s / l)]; s -= l; } return L; }, U = cut(P, r), R = cut([...Q].reverse(), r).reverse(), u = U[U.length - 1], v = R[0];
      const arc = [1, 2, 3, 4, 5].map(k => { const f = k / 6, g = 1 - f; return [0, 1, 2].map(i => g * g * u[i] + 2 * f * g * c[i] + f * f * v[i]); });
      a.P = [...U, ...arc, ...R]; a.ends = [a.ends[1 - A], b.ends[1 - B]]; a.one = true; made.splice(made.indexOf(b), 1); net.splice(net.indexOf(b), 1); again = true; } }
  /* As wide as the parking spots beside it allow, but wide enough for the planes that park here. 15 m only where a parking spot has 15 m: ED's tools have no corner from 15 m to 22 m or 10.25 m. */
  const need = Math.max(0, ...spots.map(i => +/^stand_([\d_]+)x/.exec(i.type)[1].replace('_', '.')).filter(w => w < 23)), sorts = ['22', '15', '12_5', '10_25'], boxes = spots.map(i => cornersOf(i, 0));
  const room = a => { const F = fine(a.P); let m = Infinity; for (const B of boxes) { if (dist(B[0], F[0]) > 5000) continue; for (const p of F) for (let k = 0; k < 4; k++) { const d = nearestOnSegment(p, B[k], B[(k + 1) % 4]).d; if (d < m) m = d; } } return m; };
  const kindOf = a => { const main = a.ends.every(e => e.t) ? TYPES.net.net.main : TYPES.net.net.end, v = s => +s.replace('_', '.'), w = v(/_([\d_]+)m$/.exec(main)[1]), r = room(a); if (r >= w / 2 && (main !== 'taxiway_15m' || need > 12.5)) return main; const ok = sorts.filter(s => v(s) <= w && v(s) >= need && (s !== '15' || need > 12.5)); return ok.length ? 'taxiway_' + (ok.find(s => v(s) / 2 <= r) || ok[ok.length - 1]) + 'm' : main; };
  const items = made.map(a => { const s = a.ends.find(e => e.spot); return { id: newId(), layer: 'taxi', src: null, dirty: true, smooth: false, type: s && a.one ? ['taxiway_' + s.spot.w + 'm', kindOf(a)].sort((p, q) => parseFloat(q.slice(8).replace('_', '.')) - parseFloat(p.slice(8).replace('_', '.')))[0] : s ? 'taxiway_' + s.spot.w + 'm' : kindOf(a), pts: a.P.map(p => [p[0], p[1], p[2] || height(p), 1, 0]) }; });
  return { items, lone: A.length, open: made.reduce((s, a) => s + a.ends.filter((e, k) => { const p = k ? a.P[a.P.length - 1] : a.P[0]; return !e.t && !e.spot && !e.gate && !net.some(t => t !== a && onto(p, t, .3)); }).length, 0), ...count };
}
const isCentre = i => i.layer === 'markings' && i.pts && visible(i) && /^marking_(taxi$|line_yellow_(1[0-9]|2[0-9]|30)(_|$))/.test(i.type);
function makeRoutes(a, b) {
  const all = routeLines(); let L = all, gaps = 0;
  if (a && b) { const [x, X] = [a[0], b[0]].sort((p, q) => p - q), [y, Y] = [a[1], b[1]].sort((p, q) => p - q); L = all.filter(({ P }) => { return P.filter(p => p[0] > x && p[0] < X && p[1] > y && p[1] < Y).length * 2 >= P.length; }); }
  { const r = bridged(L); L = r.lines; gaps = r.gaps.length; }
  if (a && !b) L = L.map(i => ({ i, d: Math.min(...i.P.map((p, k, P) => k ? nearestOnSegment(a, P[k - 1], p).d : Infinity)) })).filter(o => o.d < 9 / S.view.k + .2).sort((p, q) => p.d - q.d).slice(0, 1).map(o => o.i);
  if (!L.length) return message('No yellow centre line here. Draw it first, or use "Automatic lines" on the photo.');
  const { items, lone, open } = routesFrom(L), left = lone ? ` ${lone} ${lone === 1 ? 'line was' : 'lines were'} left out: they reach no taxi route or runway.` : '';
  if (!items.length) return message('Nothing new: these lines already have a taxi route.' + left);
  S.tool = null; commit([...S.items, ...items], items.map(i => i.id));
  message(`${items.length} taxi routes made${!a && gaps ? `, ${gaps} gaps in the lines bridged` : ''}.${open ? ` ${open} open ends (red rings): click "Parking spot alone" there, or lead them on.` : ''}${left} Ctrl+Z takes it all back.`);
}
/* New or changed parking spots that lie on another one. */
function overlaps() {
  if (overlaps.items === S.items) return overlaps.out;
  const all = S.items.filter(i => i.layer === 'taxi' && i.at && /^stand_[\d_]+x[\d_]+m/.test(i.type)), out = new Set();
  const apart = (P, Q) => [P, Q].some(R => [0, 1].some(k => { const d = [R[k + 1][0] - R[k][0], R[k + 1][1] - R[k][1]], on = X => X.map(p => p[0] * d[0] + p[1] * d[1]), a = on(P), b = on(Q); return Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a); }));
  for (const a of all) if (a.dirty) for (const b of all) if (a !== b && dist(a.at, b.at) < 90 && !apart(cornersOf(a, .1), cornersOf(b, .1))) out.add(a).add(b);
  overlaps.items = S.items; return overlaps.out = [...out];
}
/* The runway for AI planes: a straight line, and at both ends the point where they start and land. */
function placeStrip(line) {
  const a = line.pts[0], b = line.pts[line.pts.length - 1], l = dist(a, b); if (l < 100) return message('Draw from one end of the runway to the other.');
  const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], end = (p, s) => ({ id: newId(), layer: 'taxi', src: null, dirty: true, type: 'rwy_point_takeoff_landing', rot: (Math.atan2(s * d[0], s * d[1]) * 180 / Math.PI + 630) % 360, at: p.slice(0, 3) });
  const n = [{ ...line, smooth: false, pts: [[a[0] + 1.55 * d[0], a[1] + 1.55 * d[1], a[2], 1, 0], [b[0] - 1.55 * d[0], b[1] - 1.55 * d[1], b[2], 1, 0]] }, end(a, -1), end(b, 1)];
  commit([...S.items, ...n], n.map(i => i.id));
}
/* Ends of new or changed routes that touch nothing, and parking spots without a route. */
function looseEnds() {
  if (looseEnds.items === S.items) return looseEnds.out;
  const T = S.items.filter(i => i.layer === 'taxi'), L = T.filter(i => i.pts && !(/^runway_/.test(i.type) && !i.dirty)).map(i => ({ i, P: path(i) })), spots = T.filter(i => i.at && /^stand_/.test(i.type)), out = [];
  const ends = L.flatMap(l => [l.P[0], l.P[l.P.length - 1]]);
  for (const s of spots) if (!/_na$/.test(s.type) && !ends.some(p => dist(p, entryOf(s)) < .6)) out.push(s.at);
  for (const l of L) if (l.i.dirty) for (const p of [l.P[0], l.P[l.P.length - 1]])
    if (!spots.some(s => dist(p, entryOf(s)) < .6) && !T.some(i => /^rwy_/.test(i.type) && i.at && dist(p, i.at) < 2.5) && !T.some(i => /^runway_/.test(i.type) && i.pts && !i.dirty && i.pts.some((q, k) => k && nearestOnSegment(p, i.pts[k - 1], q).d < .3)) && !L.some(o => o !== l && o.P.some((q, k) => k && nearestOnSegment(p, o.P[k - 1], q).d < .3))) out.push(p);
  looseEnds.items = S.items; return looseEnds.out = out;
}
/* Parking spots at the end of a drawn route. More than one: side by side along the taxi route where the first one starts. */
function parkItems(line) {
  const { stand, count, apart } = TYPES.spot.park, P = path(line), b = P[P.length - 1], a = P.slice(0, -1).reverse().find(p => dist(p, b) > .5) || P[0], l = dist(a, b) || 1, d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const roads = S.items.filter(i => i.layer === 'taxi' && i.pts && !(S.park && S.park.ids.includes(i.id))).map(path), start = P[0], out = []; let u = [d[1], -d[0]], best = 1;
  for (const R of roads) for (let i = 1; i < R.length; i++) { const h = nearestOnSegment(start, R[i - 1], R[i]).d, m = dist(R[i - 1], R[i]); if (h < best && m > .01) { best = h; const v = [(R[i][0] - R[i - 1][0]) / m, (R[i][1] - R[i - 1][1]) / m], s = v[0] * u[0] + v[1] * u[1]; if (Math.abs(s) > .3) u = v.map(x => x * Math.sign(s)); } }
  for (let n = 0; n < count; n++) {
    const e = u[0] * apart * n, f = u[1] * apart * n, pts = line.pts.map(p => [p[0] + e, p[1] + f, ...p.slice(2)]), z = pts.length - 1, at = pts[z].slice(0, 3);
    pts[z] = [at[0] - d[0] * IN, at[1] - d[1] * IN, ...pts[z].slice(2)];
    if (n) {                                                   // the taxi route may bend: start exactly on it again
      const q = pts[0], r = pts[1], m = dist(q, r) || 1, w = [(r[0] - q[0]) / m, (r[1] - q[1]) / m]; let t = 40, hit = null;
      for (const R of roads) for (let i = 1; i < R.length; i++) {
        const g = [R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]], c = w[0] * g[1] - w[1] * g[0]; if (Math.abs(c) < 1e-6) continue;
        const o = [R[i - 1][0] - q[0], R[i - 1][1] - q[1]], k = (o[0] * g[1] - o[1] * g[0]) / c, j = (o[0] * w[1] - o[1] * w[0]) / c;
        if (j >= -.001 && j <= 1.001 && k < m && Math.abs(k) < Math.abs(t)) { t = k; hit = [q[0] + w[0] * k, q[1] + w[1] * k]; }
      }
      if (hit && best < 1) pts[0] = [...hit, ...q.slice(2)];
    }
    out.push({ ...line, id: newId(), layer: 'taxi', src: null, dirty: true, type: routeOf(stand), pts },
      { id: newId(), layer: 'taxi', src: null, dirty: true, type: stand, rot: (Math.atan2(d[0], d[1]) * 180 / Math.PI + 270) % 360, at });
  }
  return out;
}
function placeSpots(line) {
  const n = parkItems(line), ids = n.map(i => i.id), old = S.park ? S.park.ids : [];
  S.park = { line, ids, items: n }; commit([...S.items.filter(i => !old.includes(i.id)), ...n], ids);
}
const NOSE = 'Red dot = nose of the parked plane. It must look towards the taxi lane, so that the plane can taxi straight out.';
const spotSize = (now, f) => { const s = el('select', { onchange: e => f(e.target.value) }, ...SPOTS.map(v => el('option', { value: 'stand_' + v, textContent: metres(v) }))); s.value = now; return row('Size', s); };
const routeSize = (now, f) => { const s = el('select', { onchange: e => f(e.target.value) }, ...(/^runway/.test(now) ? RUNWAYS : ROUTES).map(v => el('option', { value: v, textContent: metres(v.replace(/^[a-z]+_/, '')) }))); s.value = now; return row('Width', s); };
function parkBox(f) {
  const p = TYPES.spot.park, width = s => +/^stand_([\d_]+)x/.exec(s)[1].replace('_', '.');
  return [spotSize(p.stand, v => { p.stand = v; p.apart = Math.sign(p.apart) * Math.ceil(width(v) + 1); f(); }), row('How many', num(p.count, v => { p.count = Math.min(40, Math.max(1, Math.round(v))); f(); }, { min: 1, max: 40, step: 1 })),
    row('Metres apart', num(p.apart, v => { p.apart = v || p.apart; f(); }, { title: 'From middle to middle. With minus: on the other side.' })), ...(Math.abs(p.apart) < width(p.stand) ? [el('p', { textContent: `Closer than ${width(p.stand)} m: the spots overlap, and the TDK reports a collision.` })] : [])];
}
const sent = () => S.items.filter(i => i.layer !== 'taxi' || S.layers.includes('taxi'));
const payload = () => sent().map(i => i.dirty && i.pts ? { ...i, geo: path(i).map(p => p.slice(0, 3)) } : i);

function removeSelected() {
  if (S.tool === 'real') return realDelete();
  const it = chosen()[0];
  if (S.point !== null && S.sel.size === 1 && it && it.pts && editable(it) && it.pts.length > 2) {
    const i = S.point; S.point = null; return change([it], x => ({ pts: x.pts.filter((_, k) => k !== i) }));
  }
  const gone = new Set(chosen().filter(editable).map(i => i.id));
  const spots = chosen().filter(i => i.layer === 'taxi' && i.at && /^stand_/.test(i.type) && editable(i)); if (spots.length) for (const r of ownRoutes(spots)) if (editable(r)) gone.add(r.id);
  if (gone.size) commit(S.items.filter(i => !gone.has(i.id)), []);
}
const copies = (items, move) => items.filter(i => i.layer !== 'taxi' || editable(i)).map(i => ({ ...i, id: newId(), src: null, dirty: true, ...move(i) }));
function duplicate(items, move, times = 1) {
  const add = Array.from({ length: times }, (_, n) => copies(items, i => move(i, n + 1))).flat();
  if (add.length) commit([...S.items, ...add], add.map(i => i.id));
}
const shift = (i, de, dn) => i.pts ? { pts: i.pts.map(p => [p[0] + de, p[1] + dn, ...p.slice(2)]) } : { at: [i.at[0] + de, i.at[1] + dn, i.at[2]] };
/* The point a selection turns around: the middle of a sign, otherwise the middle of everything. */
const pivot = items => { const g = signOf(items); return g ? g.at : centre(items); };
function turned(items, deg, scale, mirror) {
  const c = pivot(items), a = -deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a);
  const turn = (x, y) => [x * cs - y * sn, x * sn + y * cs];
  const f = p => { const x = (p[0] - c[0]) * scale * (mirror ? -1 : 1), y = (p[1] - c[1]) * scale; return [c[0] + x * cs - y * sn, c[1] + x * sn + y * cs, ...p.slice(2, 4), ...(p[4] || bent(p) ? [(p[4] || 0) * scale] : []), ...(bent(p) ? handlesOf([p], 0).flatMap(h => turn(h[0] * scale * (mirror ? -1 : 1), h[1] * scale)) : [])]; };
  return i => i.pts ? { pts: i.pts.map(f) } : { at: f(i.at), rot: ((mirror ? (typeOf(i).arrow ? 180 : 0) - i.rot : i.rot) + deg + 720) % 360 };
}
const transform = (items, ...how) => change(items, turned(items, ...how));

/* Magnet: ends and points first, then the nearest spot on a line. */
function snap(p, skip) {
  if (!$('magnet').checked) return null;
  const R = 11 / S.view.k; let best = null, bd = R, on = null, od = R * .7; const own = isTaxi(S.tool || (byId(skip) || {}).type);      // routes join routes, paint joins paint
  for (const it of S.items) {
    if (it.id === skip || !it.pts || !visible(it) || own !== (it.layer === 'taxi')) continue;
    const P = path(it);
    if (it.smooth) for (const q of it.pts) { const d = dist(p, q); if (d < bd) { bd = d; best = q; } }
    for (let i = 0; i < P.length; i++) {
      if (!it.smooth) { const d = dist(p, P[i]); if (d < bd) { bd = d; best = P[i]; } }
      if (i) { const h = nearestOnSegment(p, P[i - 1], P[i]); if (h.d < od) { od = h.d; on = h.p; } }
    }
  }
  if (isFence({ pts: [], layer: 'markings', type: S.tool || (byId(skip) || {}).type || '' })) { let gd = R * 1.6; for (const g of S.items) if (isGate(g) && visible(g)) for (const q of postsOf(g)) { const d = dist(p, q); if (d < gd) { gd = d; best = q; } } }      // a fence ends at the post of a gate
  const s = best || on; return s && s.slice(0, 3);
}
function hit(s) {
  const p = toWorld(s), tol = 7 / S.view.k; let best = null, bd = Infinity;
  for (const it of S.items) {
    if (!visible(it) || S.locked.has('g:' + groupOf(it)) || S.locked.has(it.id)) continue;
    let d = Infinity;
    if (it.pts) { const P = path(it); for (let i = 1; i < P.length; i++) d = Math.min(d, nearestOnSegment(p, P[i - 1], P[i]).d); d = Math.max(0, d - (typeOf(it).w || .3) / 2); }
    else if (typeOf(it).obj) { if (inBox(it, p, tol / 2)) d = tol * (clearOf(typeOf(it)) ? .999 : .5); }
    else { const g = typeOf(it).sign, l = dist(p, it.at) / (typeOf(it).z || 1); d = g === 'ring' ? Math.max(0, Math.abs(l - 4.08) - .4) : Math.max(0, l - (g ? (g === 'entry' ? typeOf(it).size * .51 : isOpen(g) ? .9 : .5) : Math.max(3.5, 4 / S.view.k))); if (g && !d) d = -1; }
    if (d < tol && d < bd) { bd = d; best = it; }
  }
  if (best && /^marking_line_red_\d+$/.test(best.type)) return S.items.find(i => typeOf(i).sign === 'red' && i.at && dist(i.at, p) < 15 && wordOf(i).includes(best)) || best;      // the red edge of a sign belongs to its letters
  return best;
}
/* Runway numbers read towards the middle of the runway, along the nearest runway line. */
function numberRot(p) {
  let near = null, nd = Infinity, all = [];
  for (const it of S.items) if (/runway_(center|border)/.test(it.type) && it.pts) for (let i = 1; i < it.pts.length; i++) {
    const a = it.pts[i - 1], b = it.pts[i]; all.push(a);
    const d = nearestOnSegment(p, a, b).d; if (d < nd && dist(a, b) > 5) { nd = d; near = [a, b]; }
  }
  if (!near) { const r = runwayAt(p, 3000, 3000); return r ? r.rot : 0; }
  const m = [all.reduce((s, q) => s + q[0], 0) / all.length - p[0], all.reduce((s, q) => s + q[1], 0) / all.length - p[1]];
  let v = [near[1][0] - near[0][0], near[1][1] - near[0][1]]; if (v[0] * m[0] + v[1] * m[1] < 0) v = [-v[0], -v[1]];
  return (Math.atan2(v[0], v[1]) * 180 / Math.PI + 360) % 360;
}
/* The runway number that the selection belongs to: digits side by side, and L, R or C behind them. */
function numberOf(c) {
  const is = i => /^marking_[0-9lrc]$/.test(i.type), it = c[0]; if (!it || !c.every(i => is(i) && editable(i))) return null;
  const a = it.rot * Math.PI / 180, from = (p, q) => [(q[0] - p[0]) * Math.cos(a) - (q[1] - p[1]) * Math.sin(a), (q[0] - p[0]) * Math.sin(a) + (q[1] - p[1]) * Math.cos(a)];
  const near = S.items.filter(i => is(i) && editable(i) && Math.cos((i.rot - it.rot) * Math.PI / 180) > .99), digit = i => /\d$/.test(i.type);
  const first = digit(it) ? it : near.filter(i => digit(i) && Math.abs(from(it.at, i.at)[0]) < 6 && Math.abs(from(it.at, i.at)[1] - 18.4) < 6)[0]; if (!first) return null;
  const row = near.filter(i => digit(i) && Math.abs(from(first.at, i.at)[0]) < 9 && Math.abs(from(first.at, i.at)[1]) < 1.5).sort((p, q) => from(first.at, p.at)[0] - from(first.at, q.at)[0]);
  const at = [0, 1, 2].map(k => row.reduce((s, i) => s + i.at[k], 0) / row.length), side = near.filter(i => !digit(i) && Math.abs(from(at, i.at)[0]) < 3 && Math.abs(from(at, i.at)[1] + 18.4) < 6).slice(0, 1), all = [...row, ...side];
  return row.length < 3 && c.every(i => all.includes(i)) ? { all, gap: row.length > 1 ? dist(row[0].at, row[1].at) : 5.5, at, rot: it.rot, text: all.map(i => i.type.at(-1).toUpperCase()).join('') } : null;
}
function numberItems(p, rot, text = S.number, gap = 5.5) {
  const m = /^(\d{1,2})([LRC]?)$/i.exec(text) || ['', '04', ''], d = m[1].split(''), a = rot * Math.PI / 180, up = p[2] || height(p);
  const put = (ch, right, fwd) => ({ id: newId(), layer: 'markings', src: null, dirty: true, type: 'marking_' + ch.toLowerCase(), rot,
    at: [p[0] + right * Math.cos(a) + fwd * Math.sin(a), p[1] - right * Math.sin(a) + fwd * Math.cos(a), up] });
  return [...d.map((ch, i) => put(ch, (i - (d.length - 1) / 2) * gap, 0)), ...(m[2] ? [put(m[2], 0, -18.4)] : [])];
}
const zipped = (it, l, d) => dashes(it, path(it), l, 1e-6).map((q, k) => ({ ...q, pts: parallel(q.pts, k % 2 ? d / 2 : -d / 2) }));
/* Dashed shapes with straight sides: every side starts and ends with a dash, so each corner is closed. The gaps change a little to fit. */
const cornered = it => it.pts.length > 2 && !it.pts.some(p => bent(p) || p[4]) && !(it.smooth && it.pts.some(p => !p[3]));
function boxDashes(it, on, off) {
  const w = (typeOf(it).w || .3) / 2, P = it.pts, ring = dist(P[0], P[P.length - 1]) < .05, out = [];
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], l = dist(a, b); if (l < .05) continue;
    const from = i > 1 || ring ? -w : 0, to = l + (i < P.length - 1 || ring ? w : 0), n = Math.max(1, Math.round((to - from + off) / (on + off))), d = n > 1 ? Math.min(on, (to - from) / n) : to - from, step = n > 1 ? (to - from - d) / (n - 1) : 0;
    const at = q => [...[0, 1, 2].map(k => a[k] + (b[k] - a[k]) * q / l), 1, 0];
    for (let k = 0; k < n; k++) out.push({ id: newId(), layer: it.layer, src: null, dirty: true, type: it.type, pts: [at(from + k * step), at(from + k * step + d)] });
  }
  return out;
}
/* A square, a box or right angles for the line that was cut into dashes. */
function cutShape() {
  if (TYPES[S.cut.tool].icao) return [];
  const { it, tool, ids } = S.cut, side = it.side || (it.pts.length === 2 && !it.pts.some(bent) ? it.pts : null);
  if (TYPES[tool].zip || TYPES[tool].comb || TYPES[tool].hold) return [];
  if (!side) return it.pts.length > 2 ? [btn('Make rectangular', () => cutLine({ ...it, smooth: false, pts: squared([it])[0] }, tool, ids), { title: 'All corners become exactly 90°.' })] : [];
  const l = dist(...side), make = v => cutLine({ ...it, smooth: false, side, depth: v, pts: boxFrom({ pts: side }, Math.abs(Math.abs(v) - l) < .006 ? Math.sign(v) * l : v) }, tool, ids);
  const depth = num(+Math.abs(it.depth || l).toFixed(2), v => v > 0 && it.depth && make(Math.sign(it.depth) * v), { min: .1, title: 'As long as the line: a square' }), go = k => depth.valueAsNumber > 0 && make(k * depth.valueAsNumber);
  return [row('Square or box, m', depth), el('div', { className: 'grid' }, btn('Box to the left', () => go(-1)), btn('Box to the right', () => go(1)))];
}
/* Rows of a hold line: [metres to the right of the drawn line, solid / dashed / rungs]. */
const holdRows = t => { const h = t.hold, u = h.u / 100; return h.ils ? [[-.41, 0], [.41, 0], [0, 'rungs']] : [[-3 * u * h.side, 0], [-u * h.side, 0], [u * h.side, 1], [3 * u * h.side, 1]]; };
function holdLines(it, t) {
  const P = path(it), L = lengthOf(P), out = [], make = pts => out.push({ id: newId(), layer: 'markings', src: null, dirty: true, type: t.line, pts: pts.map(p => [p[0], p[1], P[0][2], 1, 0]) });
  const [dash, gap] = t.cut, n = Math.max(1, Math.round((L + gap) / (dash + gap))), z = L / (n * dash + (n - 1) * gap), pairs = Math.max(1, Math.round(L / dash));
  const spot = (Q, m) => { let i = 1, before = 0; while (i < Q.length - 1 && before + dist(Q[i - 1], Q[i]) < m) before += dist(Q[i - 1], Q[i++]); const l = dist(Q[i - 1], Q[i]) || 1, d = [(Q[i][0] - Q[i - 1][0]) / l, (Q[i][1] - Q[i - 1][1]) / l]; return [Q[i - 1][0] + d[0] * (m - before), Q[i - 1][1] + d[1] * (m - before), ...d]; };
  for (const [o, kind] of holdRows(t)) {
    const Q = o ? parallel(P, o) : P, l = lengthOf(Q) / L;
    if (!kind) make(Q);
    else if (kind === 'rungs') for (let i = 0; i < 2 * pairs; i++) { const p = spot(P, (Math.floor(i / 2) + .5) * L / pairs + (i % 2 ? .5 : -.5) * gap); make([[p[0] + p[3] * .26, p[1] - p[2] * .26], [p[0] - p[3] * .26, p[1] + p[2] * .26]]); }
    else for (let i = 0; i < n; i++) { const a = i * (dash + gap) * z * l; make([spot(Q, a), spot(Q, a + dash * z * l)]); }
  }
  return out;
}
function holdBox(t, f) {
  const h = t.hold; if (h.ils) return [];
  const size = el('select', { onchange: e => { h.u = +e.target.value; t.line = 'marking_line_yellow_' + h.u; t.w = h.u * .07; f(); } }, ...[10, 15, 20, 25, 30].map(u => el('option', { value: u, textContent: (u * .07).toFixed(2) + ' m' }))); size.value = h.u;
  const set = (i, v) => { if (v >= .1) { t.cut[i] = v; f(); } };
  return [row('Width', size), row('Dash, m', num(t.cut[0], v => set(0, v), { min: .1 })), row('Gap, m', num(t.cut[1], v => set(1, v), { min: .1 })), btn('Dashes on the other side', () => { h.side = -h.side; f(); }, { title: 'The dashed side faces the runway.' })];
}
/* The black and yellow hold lines from ED, painted like the real ones. */
function realHold(lines, tool) {
  const n = lines.map(i => holdLines(i, TYPES[tool])).flat(), old = new Set(lines.map(i => i.id)); S.cut = null;
  commit([...S.items.filter(i => !old.has(i.id)), ...n], n.map(i => i.id));
}
/* Equal stripes across a drawn line: a crossing, car park bays or a hatched area. The distance changes a little, so that a stripe stands at both ends. */
function combLines(it, t) {
  const q = t.comb, P = path(it), L = lengthOf(P), w = TYPES[t.line].w, inset = q.side ? 0 : w / 2, n = Math.max(1, Math.round((L - 2 * inset) / q.step)), gap = (L - 2 * inset) / n, a = q.angle * Math.PI / 180, l = q.len / Math.sin(a), out = [];
  if (q.check) {                                              // every second square, row by row
    const cell = q.step, cols = Math.max(1, Math.round(L / cell)), rows = Math.max(1, Math.round(q.len / cell)); if (cols * rows > 1200) { message('That checkerboard is too long. Draw it in two parts.'); return out; }
    const spotAt = m => { let i = 1, b = 0; while (i < P.length - 1 && b + dist(P[i - 1], P[i]) < m) b += dist(P[i - 1], P[i++]); const e = dist(P[i - 1], P[i]) || 1, d = [(P[i][0] - P[i - 1][0]) / e, (P[i][1] - P[i - 1][1]) / e]; return { p: [P[i - 1][0] + d[0] * (m - b), P[i - 1][1] + d[1] * (m - b)], d }; };
    for (let c = 0; c < cols; c++) { const s = spotAt((c + .5) * L / cols), h = cell / 2; for (let r = c % 2; r < rows; r += 2) { const o = (r - (rows - 1) / 2) * cell, x = s.p[0] + s.d[1] * o, y = s.p[1] - s.d[0] * o; out.push({ id: newId(), layer: 'markings', src: null, dirty: true, type: t.line, pts: [[x - s.d[0] * h, y - s.d[1] * h, P[0][2], 1, 0], [x + s.d[0] * h, y + s.d[1] * h, P[0][2], 1, 0]] }); } }
    return out;
  }
  const make = pts => out.push({ id: newId(), layer: 'markings', src: null, dirty: true, type: t.line, pts: pts.map(p => [p[0], p[1], P[0][2], 1, 0]) });
  let i = 1, before = 0;
  for (let k = 0; k <= n; k++) {
    const at = inset + k * gap; while (i < P.length - 1 && before + dist(P[i - 1], P[i]) < at) before += dist(P[i - 1], P[i++]);
    const m = dist(P[i - 1], P[i]) || 1, d = [(P[i][0] - P[i - 1][0]) / m, (P[i][1] - P[i - 1][1]) / m], p = [P[i - 1][0] + d[0] * (at - before), P[i - 1][1] + d[1] * (at - before)], b = -(q.side || 1) * a, u = [(d[0] * Math.cos(b) - d[1] * Math.sin(b)) * l, (d[0] * Math.sin(b) + d[1] * Math.cos(b)) * l], h = q.side ? 0 : .5;
    if (q.tri) { const [zk, [, z]] = sizesOf('marking_tri_white').reduce((a, b) => Math.abs(b[1][1] - q.len) < Math.abs(a[1][1] - q.len) ? b : a); out.push({ id: newId(), layer: 'markings', src: null, dirty: true, type: 'marking_tri_' + (t.c === WHITE ? 'white' : 'yellow') + (zk && '_' + zk), rot: (Math.atan2(u[0], u[1]) * 180 / Math.PI + 360) % 360, at: [p[0] + u[0] / l * z / 2, p[1] + u[1] / l * z / 2, P[0][2]] }); continue; }
    make([[p[0] - u[0] * h, p[1] - u[1] * h], [p[0] + u[0] * (1 - h), p[1] + u[1] * (1 - h)]]);
  }
  if (q.base) out.push({ ...it, id: newId(), layer: 'markings', src: null, dirty: true, type: t.line });
  return out;
}
function combBox(t, f) {
  const q = t.comb, set = (k, v, lo, hi) => { if (v >= lo && v <= hi) q[k] = v; f(); }, w = () => TYPES[t.line].w;
  const colour = el('select', { onchange: e => { t.c = e.target.value; t.line = t.line.replace(/white|yellow|red/, t.c === WHITE ? 'white' : t.c === RED ? 'red' : 'yellow'); f(); } }, ...[['White', WHITE], ['Yellow', YELLOW], ...(q.tri ? [] : [['Red', RED]])].map(([textContent, value]) => el('option', { value, textContent }))); colour.value = t.c;
  const thick = el('select', { onchange: e => { const g = q.step - w(); t.line = t.line.replace(/\d+$/, e.target.value); if (!q.base) q.step = +(g + w()).toFixed(3); f(); } }, ...WIDTHS.map(v => el('option', { value: v, textContent: v / 100 + ' m' }))); thick.value = Math.round(w() * 100);
  const side = el('select', { onchange: e => { q.side = +e.target.value; f(); } }, ...[['Right of the line', 1], ['Left of the line', -1], ['On both sides', 0]].map(([textContent, value]) => el('option', { value, textContent }))); side.value = q.side;
  if (q.check) { const s = el('select', { onchange: e => { q.step = +e.target.value; t.line = t.line.replace(/\d+$/, Math.round(q.step * 100)); f(); } }, ...[30, 40, 50, 60, 75, 100].map(v => el('option', { value: v / 100, textContent: v / 100 + ' m' }))); s.value = q.step; return [row('Square, m', s), row('Width, m', num(q.len, v => { t.w = Math.min(20, Math.max(.3, v)); set('len', v, .3, 20); }, { min: .3 })), row('Colour', colour)]; }
  if (q.tri) { const s = el('select', { onchange: e => { q.len = +e.target.value; f(); } }, ...sizesOf('marking_tri_white').map(([, [, z]]) => el('option', { value: z, textContent: z + ' m' }))), d = el('select', { onchange: e => { q.side = +e.target.value; f(); } }, el('option', { value: 1, textContent: 'To the right' }), el('option', { value: -1, textContent: 'To the left' })); s.value = q.len; d.value = q.side; return [row('Tooth, m', s), row('One every, m', num(q.step, v => set('step', v, .3, 10), { min: .3 })), row('They point', d), row('Colour', colour)]; }
  return [...(q.base ? [row('Bay width, m', num(q.step, v => set('step', v, .5, 30), { min: .5 })), row('Bay length, m', num(q.len, v => set('len', v, .5, 60), { min: .5 }))]
    : [row('Gap, m', num(+(q.step - w()).toFixed(2), v => set('step', v + w(), w() + .05, 30), { min: .05 })), row(q.angle === 90 ? 'Stripe length, m' : 'Area width, m', num(q.len, v => set('len', v, .3, 60), { min: .3 }))]),
    row(q.base ? 'Line, m' : 'Stripe width, m', thick), row('Angle °', num(q.angle, v => set('angle', v, 20, 160), { min: 20, max: 160 })), row('Side', side), ...(q.base === undefined ? [] : [row('Line along it', el('input', { type: 'checkbox', checked: q.base, onchange: e => { q.base = e.target.checked; f(); } }))]), row('Colour', colour)];
}
/* ---------- ICAO marks ---------- */
/* The part of a path from a to b metres. */
function pieceOf(P, a, b) {
  const out = []; let s = 0;
  for (let i = 1; i < P.length; i++) {
    const l = dist(P[i - 1], P[i]); if (l < 1e-9) continue; const u = Math.max(0, (a - s) / l), v = Math.min(1, (b - s) / l);
    if (u < v) { if (!out.length) out.push(lerp(P[i - 1], P[i], u).slice(0, 3)); out.push(lerp(P[i - 1], P[i], v).slice(0, 3)); }
    s += l;
  }
  return out;
}
const inkLine = (type, P) => ({ id: newId(), layer: 'markings', src: null, dirty: true, smooth: false, type, pts: simplify(P, .02).map(p => [p[0], p[1], p[2] || 0, 1, 0]) });
/* A filled bar around the middle (x, y) of a place: lines side by side, exactly w wide and l long. */
function barOf(at, rot, x, y, w, l, ink, turned) {
  const a = rot * Math.PI / 180, n = Math.max(1, Math.ceil(w / 2 - .001)), one = WIDTHS.find(q => q >= w / n * 100 - .1), W = Math.min(one / 100, w);
  const spot = (u, v) => { const [r, f] = turned ? [x + v, y + u] : [x + u, y + v]; return [at[0] + r * Math.cos(a) + f * Math.sin(a), at[1] - r * Math.sin(a) + f * Math.cos(a), at[2]]; };
  return [...Array(n)].map((_, i) => { const u = n < 2 ? 0 : (w - W) * (i / (n - 1) - .5); return inkLine(`marking_line_${ink}_${one}`, [spot(u, -l / 2), spot(u, l / 2)]); });
}
/* The outer edge of the airport's ground on the map and the real holes in it. Whole centimetres, each point as the step from the one before. Only shown: never part of the drawing. */
const OUTLINES = {
  LFHN: [[-17880271,-6418700,71,0,200,600,350,175,3050,-432,0,-943,408,-76,-820,-6612,2667,-313,-55,-449,2400,0,120,550,816,0,563,3838,89,840,448,-100,215,1772,349,0,734,5231,749,-150,532,3457,-1557,173,-1558,189,-1900,150,-350,-3100,-250,0,-1,-50,-699,100,300,3250,-600,0,-300,-3200,-100,-900,1368,-283,-18,-617,-150,-800,-400,-600,-650,-250,-750,0,-700,200,-300,250,-400,0,-140,-839,-3210,489,-230,553,4756,34340,-1832,254,-9130,-65920,1832,-254]],
  LSGB: [[-8723893,-5219016,2409,-4035,1219,728,-3650,6114,-1438,-859,438,-734,219,131],[-8726919,-5214064,1254,748,-3334,5584,537,320,-1223,2048,-81,-49,-476,826,-1363,-785,488,-847,-61,-37,1167,-1955,-296,-177],[-8715372,-5232592,-160,-102,1069,-1670,2362,1512,-1068,1670,-132,-84,-564,881,-2071,-1326],[-8708197,-5241130,-340,-218,1372,-2143,66,42,973,-1520,202,129,2163,-3379,1073,686,-5644,8817,49,31,-1148,1794,-957,-612,719,-1123,-92,-60,412,-643,-379,-243,816,-1274,378,242],[-8711213,-5233724,-1250,-800,936,-1462,1250,800],[-8711117,-5236813,-1035,-662,914,-1428,1035,662],[-8719603,-5213965,4783,-7676,6539,-10415,5341,-8586,2734,1698,-5504,8552,-11060,17728,-7650,12060,-2389,-1736]],
  LSGC: [[-9993902,3963760,248,-149,321,-114,335,-19,589,84,1710,434,1423,462,1051,470,10360,7029,8221,5539,3801,2595,13650,9216,5501,3747,4395,2919,1587,-2164,207,-226,209,-85,285,31,385,125,497,241,2578,1740,519,-772,12117,8155,-111,166,604,406,-277,412,2015,1400,-934,1387,965,634,-177,269,670,475,107,-158,66,45,206,-304,609,412,713,-1054,1393,943,-186,274,750,508,-715,1058,-820,-554,-316,467,1178,811,434,468,538,285,306,-525,3232,1925,138,423,-555,1049,3376,2313,9492,8399,3702,3237,1954,1336,-2212,3131,-1449,-943,-11836,-8005,-22289,-15127,-13840,-9338,-8527,-5807,-12389,-8338,-27627,-18758,1650,-2426],[-9989319,3965691,-424,182,-289,260,-89,229,-21,198,8903,5990,2108,1438,314,-15,238,-126,211,-177,114,-297,19,-375,-208,-370,-10044,-6806,-417,-126],[-9976674,3974157,-278,126,-196,218,-87,363,32,253,194,317,9475,6435,388,14,240,-58,251,-152,142,-244,60,-375,-156,-412,-9325,-6272,-392,-220],[-9928616,4006855,-1077,-1048,-6685,-4600,-792,1179,7876,5339],[-9965001,3982108,-251,152,-143,217,-75,282,48,387,206,295,8557,5793,2885,1928,360,-19,226,-71,197,-151,168,-298,46,-362,-154,-358,-3892,-2703,-6181,-4156,-1300,-856,-404,-113],[-9925561,4005324,247,-367,-334,-241,-280,346],[-9950681,3991410,-336,-101,-361,48,-289,220,-182,271,6,334,115,359,12308,8325,886,-1141,-8257,-5678],[-9914611,4015950,-822,1163,11678,7892,337,-771,-7848,-7001,-958,-644]],
  LSGE: [[-7922214,284483,1070,-136,249,2300,98,104,107,39,1233,-130,140,-50,123,-146,56,-101,-12,-318,-57,-118,-90,-101,-114,-68,-127,-39,-126,11,-195,-1691,-1178,127,-120,-1084,1170,-124,-45,-602,1909,-192,-13,-113,3337,-371,13,121,2737,-339,-12,-104,3325,-376,11,100,1545,-181,1246,-153,-12,-108,3362,-375,89,783,2755,-237,-184,-635,981,-283,221,765,-980,284,249,2050,817,-233,-16,-109,-300,-1053,4077,-1163,-176,-596,2311,-660,330,1158,3196,-895,-330,-1137,521,-153,-62,-213,1229,-354,63,220,738,-213,369,1279,-1570,452,86,300,-818,236,547,2140,145,449,217,265,265,162,270,86,222,16,2231,-237,2492,-297,331,-93,148,-176,162,-267,59,-265,-19,-551,-214,-1783,-2230,604,-139,-512,2301,-623,-161,-1460,-105,11,-130,-1201,3735,-415,1097,-96,64,612,993,-112,55,487,666,-51,286,2547,208,27,200,706,469,1169,174,509,2267,-228,4873,-573,9054,-1005,4054,-420,892,-48,319,45,290,126,358,242,284,309,167,296,96,272,571,4189,-15089,1688,-24656,2871,-7683,853,-8540,990,-7894,858,-7339,859,-8329,946,-233,-2286,-468,-3907,-81,-160,-186,-168,-534,-186,-197,-130,-135,-153,-78,-154,-45,-157,-2,-277,100,-286,185,-231,284,-161,185,-41,158,-10,174,33,306,149,99,99,170,318,117,683,84,164,340,557,265,350,114,61,152,27,5412,-644,43,-39,18,-51,-130,-858,-348,25,-173,-1165,1103,-144,170,1185,-365,47,110,870,42,50,83,17,2423,-280,125,-54,96,-116,32,-103,-86,-718,-1515,144,-143,-1460],[-7914411,285167,9,81,-3516,391,-80,66,-61,152,5,254,59,173,97,101,232,91,135,13,4340,-523,116,-137,52,-199,4,-191,-75,-181,-73,-94,-137,-76,-183,-37],[-7907495,284316,-850,121,13,116,-3579,405,-87,108,-27,218,25,228,63,146,190,123,4511,-505,229,-156,133,-170,62,-184,6,-214,-114,-155,-215,-80],[-7905894,284250,-53,77,-32,168,28,152,99,176,134,129,204,98,725,-65,2519,-297,188,-157,95,-217,25,-284,-10,-224],[-7906900,286053,-124,-21,-17680,1983,-4866,566,-385,94,-227,113,-182,167,-151,217,-109,274,-43,280,23,335,148,564,187,282,391,266,472,75,22817,-2634,74,-113,11,-126,-35,-176,-288,-678,-26,-247,-7,-255,37,-292,80,-290,20,-174,-40,-121],[-7903113,285566,-1817,209,-239,48,-206,79,-232,148,-171,156,-130,166,-119,217,-92,226,-28,207,-1,238,29,216,79,226,129,197,242,276,235,144,288,118,12969,-1496,19261,-2188,269,-208,222,-233,157,-252,71,-234,35,-301,-37,-329,-137,-296,-198,-301,-266,-188,-290,-141,-344,-64,-11507,1271],[-7878133,280211,27,493,62,354,117,297,145,210,241,173,274,81,1510,-177,282,-82,138,-124,48,-138,-14,-198,-147,-591,-130,-428,-146,-226,-556,41,12,105],[-7857009,280318,-5052,562,-5951,706,-3570,390,-175,90,-73,128,9,178,267,512,87,349,36,303,-19,316,-97,458,23,157,89,125,7611,-876,10556,-1187,199,-125,228,-208,143,-206,85,-270,25,-280,-60,-522,-56,-247,-280,-411,-216,-178,-229,-102,-212,-37]],
  LSGG: [[-15613843,-5391208,102,-168,2591,-1129,-20,-45,8316,-3621,666,1531,-625,272,1486,3413,675,-293,641,1384,2520,-1086,400,-114,319,79,280,227,693,791,3978,-3291,-69,-82,6165,-5149,1901,2275,974,-807,3128,3677,4233,5110,-931,777,-150,40,-190,75,-144,69,-312,182,-237,180,-1689,1448,140,163,-3492,2917,1784,1716,3227,-2721,-638,-756,-807,681,-507,-599,866,-731,77,90,952,-814,5584,6619,1433,-1209,12630,14969,-5663,4777,898,1064,-5761,4613,607,1285,866,962,993,722,1174,480,1049,333,8453,7643,12829,11495,-177,211,193,215,4184,3807,806,-328,979,-680,980,-615,1279,-587,1949,-137,1461,269,1477,-1650,862,-546,894,-309,3899,83,2131,1976,559,-614,-2245,-2046,-3845,173,-137,-2600,2530,1003,17,-73,1816,756,886,520,505,392,1212,1063,293,-321,6477,5900,1129,-1239,4647,4234,263,-288,4960,4514,74,-81,590,537,557,-612,2083,1898,-558,612,1202,1095,-229,251,6248,5692,2445,-2684,1223,1115,464,-509,4276,3897,-1692,1858,-36,-33,-1303,1431,184,168,-174,191,462,421,-403,442,4,299,-261,286,1895,1728,-1475,1637,35529,32388,-1651,1821,1321,1212,-2045,2228,806,731,49,-54,491,414,7117,6492,-2747,3011,1552,1381,2408,-2621,2329,2139,-6829,7432,1577,1448,6602,-7258,1885,1715,-1983,2179,694,646,-1361,1461,-676,-630,-3284,3610,719,661,-334,483,18786,16814,-6011,6654,-9593,-8758,-828,-381,-658,145,-390,405,15736,14329,12100,11118,1096,561,5309,4873,11989,10829,-126,346,20022,18322,11749,10728,580,-117,2482,-2624,-5601,-4919,-376,-1661,3610,-15385,839,-160,1187,-181,1254,-9,653,98,1135,375,417,199,641,321,706,367,5125,4648,3428,3173,632,655,570,687,310,471,512,974,161,427,141,409,159,854,99,983,-110,1955,-396,3846,4,1094,51,942,74,596,291,1001,287,928,-649,351,-546,265,-607,351,-204,128,846,1630,-1335,3329,-4471,-762,-6869,-6138,-2598,3100,16430,15011,2205,2085,1689,1984,1550,2354,1145,2288,1281,3643,586,1822,1090,1373,1043,786,6811,3242,672,2481,264,2232,-36,1945,-297,1656,-515,1844,-806,1923,-963,1376,-6594,-1486,-1031,936,918,832,-3867,4110,-22769,-20682,-12253,-11185,-9005,-4062,1310,-2962,-14041,-12818,-41195,-37753,-36541,-33106,-4115,-3738,-1718,474,-2850,3179,-820,1366,-453,1226,593,544,-551,3190,-3903,4014,-2219,192,-366,-311,-597,582,-666,-582,-204,227,-227,-204,-5393,5941,-8579,-7813,-5472,-4999,-3878,338,-5060,-4282,148,-3299,-1440,-2056,-3412,-3179,-1764,-1600,-442,36,-702,795,-9,351,1720,1593,-1216,1331,-10444,-8817,1565,-1739,958,874,430,-8,686,-795,16,-372,-5848,-5350,-918,1015,864,3869,-63,14,15,64,-2504,567,521,526,-889,985,-140,-130,-5574,6158,-1670,-1511,-716,794,155,142,-1435,1572,-6508,-5918,1412,-1548,-1458,-1303,-1137,1243,-6594,-6020,2012,-2213,738,116,230,-407,4956,-5358,156,-420,-83,-415,-201,-398,-4830,-4645,-615,677,509,467,-85,93,259,238,-85,94,264,242,-81,89,106,97,-389,425,533,488,149,-162,433,397,-77,83,262,241,-88,96,263,240,-78,85,273,250,-90,98,257,235,-75,83,127,117,-5814,6349,-126,-114,-1154,1260,-3220,-2911,34,-37,-1274,-1222,-69,75,-5471,-5019,69,-75,-826,-724,-127,141,-636,-541,135,-150,-1464,-1282,2819,-3514,4935,-5368,1031,-338,1633,-1711,684,-73,118,-126,-1935,-1769,613,-669,2131,1949,537,95,2012,-2168,3742,3351,4402,-4850,1325,-1500,-156,-398,-1667,-1472,-7737,-6968,-437,-289,-403,-52,-370,112,-765,806,-151,643,1289,1211,-1092,1272,610,3025,-3261,3755,-67,-60,-1479,1628,-7649,-6950,1503,-1654,101,91,1323,-1463,1212,1108,1770,-1961,-1681,-1911,1340,-1515,206,-248,-791,-739,-5580,-4855,-234,-1393,1117,-240,1880,-2062,6563,5976,8017,7273,4364,3935,593,387,5104,-5631,2877,-3139,1629,1437,714,-27,2233,-2022,64,-538,-43,-1441,-38793,-35598,-44849,-40849,3779,-4107,1043,962,708,-810,-2066,-6841,1383,-1033,1675,-959,1839,-724,1553,-427,1716,-219,4097,-265,879,2974,444,1103,706,912,861,725,1042,482,1115,190,5526,-319,3209,-345,4687,-679,2827,-2421,-3839,-4567,-2718,441,-4133,-1943,-2608,-1252,-982,422,-170,-397,-3493,-392,-1092,-2543,2923,-1254],[-15611122,-5387353,233,543,802,-348,-237,-543],[-15607741,-5365140,-1279,-452,-2470,-455,-2041,-145,-2299,177,-3715,893,-2179,2266,1345,3307,39206,35832,13525,-4832,447,-301,176,-453,-88,-449,-8569,-7852,-20344,-18554,-6117,-5598,-2339,-1833,-1979,-1100],[-15559475,-5322754,-3892,-3577,-992,-642,-716,-66,-819,69,-9172,3328,-733,438,-622,648,-380,880,-113,982,512,1333,26429,24132,864,-228,-2429,-7866,-909,-3185,-395,-1236,-105,-2645,298,-1038,-41,-2090,-136,-1559,-723,-1786,-736,-1123],[-15535989,-5301308,-4123,-3747,-4960,-3291,-958,-219,-1054,206,-757,543,-410,723,-143,797,555,2689,641,2978,1457,4153,2530,4900,2349,3713,2828,3518,32430,29569,958,439,617,-22,788,-280,704,-543,386,-590,264,-1408,-1353,-6908,-1638,-5288,-1871,-3669,-1201,-1882,-2384,-2812,-3264,-3139,-255,-868,-19052,-17468,-336,404],[-15485642,-5255497,-2683,-2477,-6575,-4635,-1037,-218,-1157,366,-933,1024,-243,1090,773,4352,707,2368,1224,3020,1818,3670,1886,3086,7988,8914,5202,4749,1086,404,875,89,924,-124,815,-280,730,-544,595,-700,380,-881,1052,-7113,28,-1324,-236,-1239,-502,-1314,-3326,-3614],[-15457380,-5236052,1322,1152,500,-521,-2035,-1848,-368,-660,-741,726],[-15347749,-5129703,-1429,-1375,-28429,-25966,-21853,-19927,-1841,1942,-1441,769,-1343,344,-2117,15,-3635,-485,-8331,-884,-411,-86,23791,21746,10427,9518,9996,4400,-2004,2084,587,564,-377,438,15529,14174,14473,13103,2314,749,2254,-2452,26,-1403,-109,-468,-814,292,-1433,-4098,892,-388,352,-100,-390,-1667,-1097,-3340,-1179,-3470,-611,-1444,-794,-1361],[-15491763,-5214278,8883,-9884,506,-1713,-30100,-27683,-33362,-30323,-2269,526,-9955,10941,3113,2877,-175,222,3718,3361,-558,580,-2722,-2527,-4115,-3725,-4839,5315,-606,842,259,1054,16787,15288,14712,13450,29689,27037,2265,2055,1800,-13,800,-865,4248,-4804,-2077,-1842,-881,1006,-701,-636,801,-965,-458,-434,-3259,-2996,578,-689,6588,6025],[-15430228,-5204996,-36678,-33545,-987,972,-987,6345,-270,2467,74,2433,467,2267,593,1868,797,1519,1758,2341,29114,26732,4795,4383,434,-468,1077,972,1077,905,1309,1000,1779,1289,1573,929,1506,726,1069,472,1668,703,2149,644,10049,2415,899,-18,526,-169,758,-517,750,-888,535,-1043,84,-1140,-4877,-4457,-18107,-16453],[-15450609,-5238709,1139,-1229,-3233,-2892,-3213,3817,3030,2762],[-15487962,-5296576,-1054,-960,-367,405,2127,1932,347,-416],[-15467175,-5249057,-54,668,270,172,735,97,1522,-1740,-1109,-1045,-951,263,-412,497,476,502],[-15553768,-5343719,2080,-2273,-76,-69,2301,-2515,6162,5640,423,-463,1756,1608,-285,312,4681,4286,293,-320,872,798,871,798,-429,468,605,554,917,-1002,1840,1684,-917,1002,2290,2100,-823,899,-143,-130,-1060,-45,-171,187,-731,-669,-1366,448,-4689,-4292,-2080,2272],[-15534274,-5235683,-537,-503,-399,19,-764,730,42,411,533,513,415,8,749,-796],[-15533349,-5234856,-429,56,-624,714,8,430,3313,3108,430,-9,734,-763,-56,-414]],
  LSGK: [[-6698058,-2749686,1043,-81,1982,1,1931,191,3814,640,3570,549,380,-167,399,-290,208,-285,140,-340,229,-1524,-509,-676,-533,-97,337,-1825,1119,-400,3710,-1112,249,-59,-269,-1418,2208,-420,232,1220,374,203,450,666,-269,1753,-863,-102,-691,470,-718,4208,4,228,74,311,113,200,200,283,257,198,396,239,8869,1479,572,-108,335,-167,256,-250,214,-317,110,-365,327,-1854,790,-4877,-665,-729,-550,-99,391,-2278,644,119,353,-1691,2070,432,-343,1643,1415,262,-55,353,4430,1013,117,-650,757,179,402,-1559,2261,583,-165,642,996,-273,216,788,-862,237,-106,724,1016,166,431,33,2621,43,587,87,190,-741,583,201,506,-1360,2022,752,-491,1321,782,294,487,479,1544,279,608,-577,798,217,-268,952,2231,783,2109,921,3702,1658,3850,1486,691,308,888,-1485,1718,1027,-761,1272,6163,2552,2537,865,3100,849,2824,652,2499,535,268,-1230,1182,257,-272,1253,1065,254,1800,540,1101,434,1118,587,702,-1331,1827,963,-645,1224,-369,-195,-157,239,-592,1236,-124,376,36,293,75,241,139,239,2174,369,4263,641,1335,255,3362,564,1427,302,1825,444,1762,586,1507,544,2640,1219,9207,4448,7572,3624,1568,779,753,484,518,460,423,472,378,557,311,520,-719,4169,-21711,-3678,-12153,-2002,-291,71,-163,99,-63,77,-95,198,-86,478,-108,939,4,206,83,173,145,108,1003,139,-138,929,-1023,-120,113,432,-150,510,454,-25,64,1153,-4733,261,-64,-1153,19,-1265,222,-394,-450,-54,209,-1087,254,11,142,-34,140,-162,106,-240,112,-780,63,-811,-67,-173,-130,-172,-199,-98,-22623,-3763,-11983,-2017,-453,299,-181,1527,89,231,183,145,2155,349,-743,4475,-4680,-765,-479,2894,-2453,-406,-164,989,-377,39,-7243,-1199,306,-1853,-2573,-426,-107,644,-3915,-648,454,-2740,-2682,-438,195,-1205,140,-438,462,-2918,2039,341,241,-122,143,-214,219,-1413,-55,-198,-147,-221,-27849,-4631,-10901,-1833,-6541,-1077,-6938,-1103,681,-4075,324,-1765,135,-676,219,-503,473,-603,851,-610,1255,-631,1791,-764,1660,-585,1650,-424,2097,-311],[-6698759,-2748654,-2070,297,-2052,539,-1659,626,-1497,650,-1214,671,-464,373,-381,533,-138,502,-31,499,106,577,211,441,529,582,9649,1662,285,-91,106,-97,91,-177,709,-4355,498,-2759,-31,-242,-153,-213,-218,-117,-445,-18],[-6691404,-2748247,-1339,-216,-593,-15,-442,157,-561,281,-531,415,-326,559,-225,867,-411,2407,-152,1176,9,472,131,496,558,933,410,302,644,307,43673,7303,1309,-7891,10,-189,-85,-200,-219,-158,-839,-172,-25617,-4293,-9480,-1539,-3246,-569],[-6683363,-2751400,-328,2201,39,278,134,368,165,267,232,206,231,148,267,106,734,133,454,-82,318,-133,249,-199,265,-284,153,-340,408,-2414,-512,-724,-1735,-261],[-6662436,-2754933,-1405,-331,-247,1575,-1162,-199,-858,466,-813,4751,-339,2083,5,253,73,294,132,267,191,275,283,231,288,183,6147,1047,504,-73,268,-90,300,-191,232,-241,145,-315,112,-348,970,-6442,-511,-648,-1499,-266,201,-1346,-208,-274],[-6654468,-2753285,-225,148,-203,1253,-1109,-181,-698,537,-996,6425,-1,355,84,403,165,275,242,257,214,156,319,185,4012,680,395,-99,321,-178,274,-266,155,-345,187,-1030,1038,-6232,-555,-745,-1120,-167,159,-1111,-213,-265,-655,-40],[-6663884,-2747173,1660,273,-233,1416,-1660,-274],[-6649448,-2750491,-668,4037,12,135,101,115,5418,856,439,-2752,-523,-720,-1879,-308,472,-2933,-957,-152,-233,1445,-1472,-232],[-6649466,-2745449,-286,86,-310,232,-230,220,-147,300,-179,994,15,278,105,332,195,293,248,220,300,201,3326,552,666,-192,237,-158,226,-245,168,-262,118,-319,307,-1807,-4525,-748],[-6644460,-2725486,3499,593,278,-162,120,-192,212,-1435,-115,-237,-168,-203,-8691,-1463,-217,149,-166,308,-235,1313,95,286,140,154],[-6656847,-2727640,188,102,3769,614,158,-17,182,-175,49,-186,264,-1394,-56,-145,-217,-273,-3938,-645,-187,117,-180,255,-251,1381,71,224],[-6644321,-2740397,-3668,-618,-337,6,-226,153,-225,234,-166,475,-1251,7406,15075,2544,33604,5583,21967,3680,565,-122,373,-195,361,-290,321,-392,217,-446,83,-567,-97,-619,-304,-671,-438,-698,-453,-546,-660,-570,-525,-329,-6004,-2883,-2535,-1117,-1962,-733,-1818,-529,-2239,-473,-10521,-1716,-6938,-1218,-6308,-1067,-18555,-3047],[-6642540,-2748430,-729,524,-447,2727,3663,628,1505,-616,52,-279,591,89,21,-138,1247,191,-184,1203,2391,332,-7,115,2716,401,102,-585,-1275,-201,176,-1095,190,-1350,-3851,-1533,-3776,-1689,-304,179,-212,1397],[-6641996,-2744288,-1821,-305,-302,1764,-2,403,74,325,199,342,245,264,214,149,274,145,6260,1020,3612,621,355,-124,273,-147,187,-180,136,-229,108,-256,76,-439,82,-618,-25,-310,-61,-253,-194,-278,-306,-267,-370,-125,-4844,-801,-495,182,-1387,-222,-468,-355],[-6629118,-2744895,-235,1435,-756,-126,-743,495,-433,2860,24,234,99,262,194,269,172,175,243,194,13691,2298,7932,1298,1094,-1887,333,-543,6,-232,-84,-161,-246,-136,-529,-222,-233,1314,-1671,-297,279,-1570,-666,-201,-2092,-494,-2518,-537,-2905,-660,-3071,-900,-2595,-859],[-6636537,-2741602,221,-1120,1162,230,-221,1120],[-6624370,-2738761,-1271,-218,213,-1236,1271,218],[-6601882,-2737704,-230,950,-1282,-310,230,-950],[-6603081,-2735450,124,-1023,1289,156,-124,1024],[-6597537,-2735702,2913,356,-161,1321,-2913,-356],[-6575847,-2723800,-278,222,-183,258,-116,322,-12,339,73,836,119,337,195,326,357,444,374,332,462,227,5750,964,405,-155,260,-184,183,-258,79,-293,-54,-338,-117,-223,-287,-230,-3364,-1646,-2479,-1184,-550,-206,-283,-41,-272,62]],
  LSGL: [[-11471126,-1992707,-86,510,768,7527,792,8765,766,7431,244,313,289,185,257,106,286,10,301,-22,252,-100,251,-164,216,-290,105,-303,-1490,-16023,-840,-7939,-231,-456,-322,-247,-368,-120,-491,41,-455,279],[-11471678,-1997385,5751,-603,205,2527,-318,-436,-225,-128,-175,-39,-164,13,-252,85,-139,193,395,3914,832,1936,2037,1072,337,152,174,-4,252,-132,265,-227,2091,1340,691,-84,-6,-72,2166,-208,239,2088,81,213,1572,16341,647,-44,298,-212,182,-417,73,-350,-67,-952,-798,-8272,-486,-4516,600,-59,-63,-552,622,-41,357,3449,1240,-3169,-320,-104,240,-704,352,120,271,-751,-119,-368,-2271,-840,-116,-1871,1242,462,635,-1734,4044,1481,-39,106,380,139,-604,1652,90,34,-757,1523,-1619,-577,-165,367,-105,29,-193,586,319,113,-237,712,-380,-125,-1728,4599,327,3693,875,8969,-1949,166,-588,-585,1016,10396,-2282,223,-7,-70,-6756,667,-971,-9809,-164,-251,-271,-74,-270,37,-187,147,-89,335,681,7148,2362,23976,958,1393,333,125,243,-4,274,-102,206,-198,74,-207,-1680,-17071,538,-47,-355,-3741,1459,-155,135,1381,-1060,88,242,2390,2643,-232,680,-855,-285,-3653,1393,-227,-13,-136,2094,-203,1665,17117,-2095,203,-7,-75,-1472,134,-32,-562,-2006,129,-68,-1352,1950,-193,-281,-2755,-156,-127,-200,-83,-200,-51,-232,3,-196,122,-2082,2695,716,7423,-59,423,-202,382,-325,395,-402,309,-450,180,-472,83,-820,1523,766,8257,918,9508,97,339,66,136,127,8,157,-77,103,-171,546,-1292,48,-276,2,-392,-472,-4627,203,-470,-288,-3307,174,-25,-182,-1997,1379,-122,178,1922,3301,-325,292,2955,-412,394,-210,20,203,2060,-981,97,291,2950,-2066,204,-18,905,-67,256,-584,948,-235,584,348,4075,-4485,438,-2283,188,-1766,-18717,-1446,-14548,-681,-7147,-4836,-49602],[-11467389,-1985159,-75,255,554,6357,946,9301,100,268,163,172,159,44,270,11,173,-99,138,-257,-47,-761,-328,-2931,-559,-5832,-631,-6227,-100,-268,-147,-188,-270,-26,-190,35],[-11468292,-1966501,-218,227,-137,288,914,9287,861,9081,714,7178,660,6910,310,454,210,171,256,90,302,10,474,-105,314,-197,186,-194,91,-224,72,-398,-1614,-16608,-827,-8161,-716,-7290,-198,-408,-130,-157,-258,-201,-303,-58,-333,23,-347,118],[-11459505,-1945077,-391,-4004,-913,94,-97,121,-20,119,350,3598,102,139,122,31],[-11465057,-1931284,-167,401,2061,21568,296,518,274,217,303,89,318,26,395,-103,315,-165,185,-242,121,-336,26,-302,-2073,-21362,-296,-503,-225,-154,-351,-104,-239,-27,-332,54,-362,182],[-11456888,-1929189,2187,-202,187,2344,367,-35,243,2550,-612,58,53,560,-324,-82,-97,-3,-1228,132,-43,-451,-1119,107,-247,-2550,824,-78,-54,-667,1768,-922,-332,-638,-1500,781],[-11454997,-1936406,-167,-1776,1413,-141,611,6533,-1285,114,-1219,59,-88,-1024,962,-104,108,-110]],
  LSGN: [[-9436843,2606446,208,17,340,-346,-59,-58,377,-383,378,373,1802,-1843,-735,-835,487,-521,4,-217,-639,-637,-207,4,-2015,2272,-1069,1261,909,895],[-9444323,2578465,145,-158,438,-235,475,-141,246,-200,385,-545,-6267,-4740,-6046,-4494,-14833,-11166,-1264,282,-1547,-1080,1719,-2573,2975,2284,10224,7730,18550,13937,13272,10025,4262,3174,4511,3437,1375,-222,1562,1177,-1712,2317,-8794,-6553,-285,28,-213,117,-1299,1511,897,665,82,657,-722,892,-905,-732,-591,-103,-3435,3915,-1414,1639,101,388,478,465,200,94,222,0,696,-698,848,807,1307,-1301,1218,1224,-849,845,-379,-381,-611,609,393,383,-3662,3754,-143,-139,-431,442,-273,248,-831,842,-265,-262,-434,440,421,414,-2289,2325,-156,-154,-272,276,-1034,-1017,-77,79,-2295,-2327,-1396,-1449,1183,-1269,1196,1246,735,-66,1360,-1553,592,-720,-131,-481,-1334,-1351,-687,-656,-245,-39,-205,54,-1822,1823,-754,-769,-473,480,-1242,-1220,1749,-1780,-226,-222,2515,-2560,-29,-28,2547,-2596,695,682,1325,-1446,748,642,136,840,2610,2546,219,-53,3096,-3582,2013,-2261,450,-537,96,-176,1,-353,-15623,-11827,-417,555,-151,316,-21,390,-77,337,-142,290,-244,269,-324,193,-256,84,-252,6,-257,-41,-246,-106,-202,-140,-170,-166,-144,-239,-67,-204,-31,-299,36,-314,51,-245],[-9443213,2599161,-2311,2277,-569,-577,289,-284,-525,-532,1254,-1234,-111,-118,812,-765],[-9438714,2599516,-37,131,3,134,47,107,1937,1935,272,117,314,11,2076,-2373,-2219,-2120,-350,-89],[-9435199,2595868,-789,800,-49,110,8,80,86,125,2039,1962,355,-28,1299,-1486,35,-81,-1,-58,-58,-122,-2137,-2102],[-9433319,2600173,-822,992,13,218,593,647,121,37,124,-3,851,-851,46,-161,-25,-203,-581,-567],[-9464391,2557841,1713,-2269,44236,33296,-1646,2333]],
  LSGP: [[-14266847,-3413523,816,913,-1399,1250,-816,-913],[-14264263,-3411019,-465,-481,1341,-1299,932,961,-1354,1289],[-14280743,-3399152,892,-632,2945,4158,-893,632],[-14264552,-3409901,3161,3490,-869,787,-4215,-4653,869,-787],[-14261768,-3410274,738,881,-799,670,-738,-882],[-14260377,-3403370,-85,-93,402,-366,1229,1349,-1072,976,-1127,-1238],[-14258968,-3401981,860,-783,4438,4872,-1097,1000,-2009,-2204,238,-217],[-14253857,-3396380,879,-800,2331,2559,-312,319,76,83,329,-300,2350,2580,-330,301,258,283,-549,500],[-14289289,-3421737,-1320,-1464,2129,-2153,38353,42461,-2199,2154]],
  LSGR: [[-3376672,-1436181,-16,-785,505,-743,767,-291,1038,170,499,280,332,602,105,632,-351,42,-427,114,262,514,542,709,451,394,1955,1059,1179,560,625,234,332,-804,-463,-198,108,-666,473,-626,857,-273,783,246,710,775,219,530,-112,678,-307,561,-303,-184,-303,-129,-322,919,2768,1495,4311,2215,677,-862,-67,-53,726,-919,419,331,-1351,1711,6039,3155,4690,2404,4542,2422,449,283,131,-3,150,-63,48,-92,-231,-1919,459,-378,254,-31,864,585,312,167,126,1314,188,1532,136,270,3543,1943,3720,2088,1957,1197,981,692,1327,1262,5834,5779,1071,1201,5305,6863,12923,16610,2750,3591,2790,3580,162,47,201,-24,478,-251,336,-339,65,-253,-55,-221,-362,-447,590,-440,406,-536,711,-332,884,161,577,584,264,1017,-54,571,-417,547,-534,352,-27,-46,-591,390,-383,-472,-274,-116,-242,-5,-269,136,-217,216,-185,316,-65,313,34,151,111,176,3433,4388,1390,1866,909,133,924,-622,1426,1810,1603,-740,289,371,190,-142,1700,2273,68,1012,-1942,1049,-318,228,-117,224,-15,212,96,270,1261,1686,1127,1458,549,251,347,-281,-178,-226,86,-68,-118,-151,1514,-1187,119,151,74,-57,1451,1852,-215,168,523,725,-2074,1571,3803,4879,261,468,110,472,85,723,25,765,-1213,-248,164,-356,81,-475,-29,-432,-173,-621,-302,-508,-953,-1330,-3555,-4562,-4526,-5881,-4340,-5584,-458,-557,-145,-88,-189,-27,-211,42,-6123,5733,15790,18994,174,147,213,87,252,25,294,-18,-872,836,-3348,-4124,-2700,2154,-9961,-12155,-5501,-6578,-4582,-5575,-9696,-11676,-9740,-11770,-11913,-14452,-5899,-7040,-2871,-3469,1191,-909,2409,-1891,1128,-826,216,-293,87,-213,6,-211,-25,-232,-146,-269,-357,-234,-1944,-999,-3124,-1660,-525,-90,-310,137,-5582,4884,-147,224,-26,192,35,241,-955,-709,396,-45,209,-115,257,-247,5057,-4470,126,-255,5,-241,-115,-220,-296,-215,-2583,-1299,-4936,-2600,-4395,-2280,-4030,-2125,-2463,-1331,-419,-108,-1516,-208,35,-341,-590,-800,-523,140],[-3374423,-1434165,3516,2232,-228,219,572,630,-1202,1119,-3441,-3487],[-3345662,-1419794,-364,-53,-371,58,-331,107,-3333,2543,-990,825,-146,295,-34,273,14,241,66,241,145,198,1831,2186,2588,-2167,13205,15916,7992,9683,12655,15257,6645,8072,3573,4300,3079,-2856,2363,-2313,719,-671,66,-122,27,-167,-49,-203,-180,-276,-2502,-3182,-3956,-5130,-2430,-3195,-3326,-4254,-7161,-9233,-2354,-3085,-3251,-4165,-1187,-1628,-1320,-1584,-1072,-1215,-3573,-3500,-2137,-2146,-1346,-1256,-933,-693,-1905,-1164,-7167,-3926,-1443,-834],[-3286238,-1359084,-681,493,-880,-1216,681,-492]],
  LSGS: [[-6193378,-5751811,248,-739,236,79,211,-741,775,221,720,-2368,3987,1179,4357,1216,-983,3391,-1014,331,-749,310,-232,197,-200,374,-280,804,-138,505,-67,342,94,294,153,233,196,204,284,142,9014,2603,22434,6345,444,7,309,-80,263,-183,142,-269,236,-818,893,-2925,486,147,801,-2837,4186,1180,-823,2918,540,164,456,126,271,-103,164,-208,171,-490,193,-684,314,-583,392,-377,541,-307,383,-66,429,-9,18557,5309,459,169,357,154,228,189,372,533,435,1189,528,-1874,4187,1181,-843,2988,840,244,-1312,4714,-37,593,239,355,536,307,6235,1719,552,116,444,-51,397,-261,266,-471,186,-566,-6675,-1918,847,-4988,294,82,1246,-4366,9865,2815,15,-49,857,244,95,-334,7706,2200,82,-285,20335,5804,-1277,4471,1191,341,-1052,5379,-6086,-1766,-174,714,-34,403,69,295,217,292,429,287,746,261,1760,511,8294,2353,2668,681,366,26,331,-84,351,-162,381,-373,184,-236,22,-1142,-65,-1616,-1086,21,-489,508,-606,178,-612,-165,-485,-411,-190,-662,176,-635,436,-428,-1,-2772,2390,-38,7,-542,2184,-54,-2,-112,1953,-36,16,819,259,-5,40,2123,389,-12,66,4135,-3411,52,7,1123,83,471,232,513,317,378,433,228,5913,1656,1976,597,474,64,220,-78,203,-211,127,-313,-43,-1402,1610,-47,22,1861,26,606,64,205,239,158,6207,1726,4057,1173,456,80,365,-30,329,-161,283,-250,204,-336,69,-456,-66,-530,-85,-117,-363,-126,-2190,-370,-291,-127,-226,-218,-150,-296,-95,-353,-19,-963,-68,-1148,-57,-184,-244,-313,1257,2,371,32,-157,123,-141,214,-86,306,-32,397,54,531,34,609,115,241,205,273,180,152,245,61,1367,-67,-73,-1981,1757,-65,73,1960,1027,-50,488,-1661,5606,1619,7744,2186,689,141,733,52,1196,-12,2488,-100,847,-26,-45,-2062,1362,-30,-2,-132,3512,-57,-3,-229,1000,-13,30,2437,348,3,765,-2677,4997,1427,1657,502,3477,993,-759,2657,1127,317,1751,-6135,3522,936,-432,1500,1607,445,5114,1451,947,236,199,7,143,-69,75,-146,364,-1226,631,-1728,1014,304,-754,2183,5600,1929,-1447,5403,-110,-32,-209,562,1238,534,-352,815,-698,-301,-745,2580,2616,812,969,236,434,80,519,-54,397,-119,634,-422,217,215,788,-473,334,-317,157,-299,538,-1854,-157,-44,573,-2045,-111,-31,311,-1110,4083,1146,455,-1613,10544,2974,330,-1233,5016,1415,-383,1355,4799,1353,-532,1884,6922,2039,643,-2448,1167,306,-91,349,261,105,169,125,150,175,130,186,94,210,43,234,11,428,281,74,-246,939,756,198,-860,3278,-286,-75,-617,1789,-5506,-1539,783,-2843,-9398,-2623,-672,2589,-1839,-529,-5729,-1607,-2470,8798,-2478,9341,-468,1410,-374,603,-466,439,-578,309,-604,166,-649,57,-974,-179,-2153,-662,-6543,-1868,-4314,-1205,-5615,-1485,-7157,-2051,-1892,-492,-515,25,-364,140,-575,177,-699,337,-673,161,-544,10,-842,-189,-6668,-1854,-625,2414,1222,354,138,-475,2919,846,-122,423,1315,381,-482,1661,-2905,-842,49,-169,-2199,-638,-433,226,-315,1123,-4432,-1284,14,-49,-5488,-1594,-1387,-415,757,-2499,-4739,-1365,-595,2044,-2751,-802,427,-1464,-575,-179,-466,1555,-2018,-605,48,-159,-1275,-362,-3837,-1115,364,-1217,-1805,-522,-595,2073,-9753,-2801,224,-781,-5166,-1453,-2485,-715,-2365,-660,-1576,-459,-3130,-878,-1283,-352,-212,739,-5597,-1602,466,-1631,-3161,-820,151,-530,147,-568,-48,-186,-112,-86,-1175,-319,-8634,-2440,-560,2001,-1414,-159,-8346,-2338,37,-133,-3187,-1018,17,-130,-4882,-1405,781,-3138,7508,2220,8236,2337,6197,1735,5880,1669,2144,590,503,123,603,17,2751,-345,2318,-241,699,-123,372,-169,372,-245,302,-278,316,-429,235,-402,123,-332,46,-418,16,-373,-75,-462,-132,-371,-218,-366,-324,-368,-340,-331,-498,-358,-146070,-41582,1165,-3862,19198,5462,392,-1407,-860,-1154,-157,-281,-236,-635,-50,-354,-36,-445,42,-484,75,-362,87,-307,121,-272,185,-304,225,-281,547,-549,444,-387,224,-211,181,-289,121,-261,390,-1380,330,-1333,-749,-213,224,-783],[-6151674,-5727802,3696,1053,377,-38,490,-142,319,-156,295,-236,188,-200,145,-187,89,-197,199,-561,415,-1479,58,-348,37,-449,-62,-509,-162,-475,-225,-407,-296,-363,-340,-339,-327,-211,-302,-159,-2086,-613,-5403,-1549,-7070,-1996,-11453,-3280,-10902,-3099,-3213,-943,-966,-247,-770,-44,-722,132,-720,281,-393,254,-380,299,-314,379,-279,420,-170,408,-173,461,-70,434,-18,358,13,414,134,495,149,383,220,366,246,309,314,308,275,209,348,212],[-6128927,-5721385,15264,4328,334,-21,204,-68,186,-122,183,-194,97,-159,1211,-4138,36,-203,-20,-186,-88,-240,-136,-206,-236,-201,-250,-112,-7278,-2053,-867,-261,-574,-230,-1077,-448,-2052,-795,-15942,-4526,-1004,-225,-500,-9,-569,76,-634,197,-547,278,-389,346,-401,381,-380,499,-230,482,-373,1217,-82,553,56,482,142,397,244,395,409,438],[-6106508,-5715033,38098,10822,276,-136,205,-151,96,-87,72,-112,90,-185,34,-155,-113,-3677,-133,-696,-98,-272,-190,-394,-302,-372,-260,-228,-432,-306,-418,-212,-326,-99,-4701,-1305,-6487,-1881,-808,-213,-777,-69,-1946,-364,-2420,-661,-21668,-6174,-192,-9,-286,73,-239,123,-172,172,-96,231,-1194,4175,-34,223,51,256,150,274,179,172,231,155],[-6189144,-5748529,-198,680,-15,367,72,275,206,307,158,141,201,85,257,72,310,-17,286,-116,240,-227,181,-358,1246,-4340,81,-434,-62,-321,-184,-307,-271,-238,-324,-116,-409,30,-407,230,-226,326,-172,564,745,213,-649,2274,-686,-196],[-6038178,-5691300,-375,127,-260,168,-179,145,-115,158,-129,334,-50,467,28,533,169,616,243,445,211,248,347,285,467,296,670,304,1387,543,1581,461,2688,764,4105,1137,883,-2930,6,-253,-19,-186,-88,-193,-170,-232],[-6020956,-5682461,8828,2495,1600,375,854,140,1227,111,1025,27,345,-85,310,-214,310,-309,132,-364,80,-460,-1761,-456,-963,-1823,-15803,-4472,-228,94,-166,109,-108,132,-91,154,-86,185,-801,2864],[-6053274,-5695600,-8764,-2499,-665,41,-665,99,-793,172,-631,256,-378,239,-286,261,-317,492,-224,432,-168,474,-76,332,-12,405,126,475,199,361,305,336,307,228,459,202,2646,742,11240,3249,2950,882,3459,946,318,40,322,11,593,-159,283,-173,276,-199,176,-195,166,-247,138,-278,108,-370,95,-540,17,-561,-58,-387,-114,-476,-165,-427,-269,-454,-295,-302,-503,-352,-1037,-557],[-6038100,-5695617,11188,3171,3036,881,541,-163,269,-141,169,-129,218,-219,257,-337,136,-242,113,-330,119,-745,-41,-963,-116,-807,-282,-825,-413,-701,-294,-327,-474,-412,-516,-322,-525,-234,-1036,-289,-725,-230,-5192,-1449,-8602,-2435,-8836,-2519,-11983,-3386,-3196,-962,-497,-42,-487,70,-429,134,-291,194,-327,361,-175,322,-169,414,-47,588,105,3235,91,262,177,318,265,330],[-6102498,-5723454,-5540,-1553,-190,635,-33,466,156,420,407,268,5323,1588,510,96,400,-71,377,-241,246,-407,191,-684],[-5985793,-5680609,2740,785,-1103,3844,-3323,-953,-225,195,-174,303,-462,967,-275,554,-129,194,-184,226,-204,193,5289,1521,6772,1911,621,135,546,41,671,-91,679,-256,608,-464,528,-639,319,-612,1326,-4945,1337,-4923,526,-1841,-468,366,-516,254,-352,129,-330,84,-499,21,-522,-79,-803,-250,-5693,-1616,-3779,-1093,-240,216,-1881,4070],[-5997119,-5683883,10324,2902,2836,-6083,-14076,-3848,-665,2,-651,124,-703,313,-500,486,-421,574,-223,414,-178,497,-905,3168],[-6002786,-5690807,-356,-636,-511,-599,-730,-495,-604,-288,-1661,-510,-2518,-693,-11026,-3171,-225,-22,-225,45,-273,147,-239,206,-100,212,-47,247,14,233,218,1592,-23,654,-67,1156,-2,1252,26,231,98,242,151,308,16082,4640,372,-18,312,-51,317,-107,257,-136,215,-177,202,-199,176,-261,192,-399,190,-580,101,-415,47,-400,-76,-1054,-108,-477],[-6097865,-5721807,-102,471,29,402,155,336,366,310,682,262,8599,2455,573,95,401,-50,377,-241,205,-321,244,-725,-11413,-3274],[-5991463,-5702757,-30,-420,-218,-384,-293,-260,-502,-145,-355,-49,-254,50,-241,126,-196,182,-129,213,-198,535,756,215,-623,2186,185,50,404,-16,384,-152,362,-217,272,-227,150,-247],[-5996108,-5679387,-7287,-2069,-241,868,-237,938,7,382,96,395,213,364,357,213,1051,318,10999,3125,428,95,381,-52,452,-215,345,-433,289,-562,448,-923,34,-141,-16,-118,-32,-115],[-5996593,-5695718,-3462,-1010,-836,326,-370,1441,1569,466,-404,1341,-6,255,104,198,170,229,314,149,6685,1919,6006,1687,3216,886,801,-1610,1148,-2450,-1932,-530,-3564,-1104,-139,461,-5838,-1643],[-5979044,-5688876,-2007,-200,-598,1,-210,37,-130,147,-638,1330,1140,313,4758,1358,3075,859,590,133,488,12,530,-76,540,-189,404,-273,371,-318,292,-478,1157,-4266,-1835,-554,-716,2547,-60,-17,-376,1595,-2393,-562,-2597,-791]],
  LSGT: [[-7804630,-1505727,731,-341,988,2125,-731,340],[-7803113,-1502442,19,-250,1853,134,-132,1815,-1440,-104,32,-433,-881,-64,82,-1132],[-7802407,-1491601,515,-5796,1327,118,225,-3020,626,26,498,-6390,3788,251,3171,-37045,11,-5292,5939,97,-811,13345,-2155,24573,-2040,23880,-1260,15573,-2439,9659,-4360,-371,2221,-23478,-3029,-300,73,-1025,94,-1049,-1282,-181,-205,2304,-1611,-143,511,-5753]],
  LSGY: [[-11455960,430339,218,-550,-5,-254,-132,-263,-311,-275,1154,-1407,7564,6747,9386,8261,3699,3331,5700,5014,12788,11336,5782,5208,5831,5094,12205,10858,5753,5094,-1168,1354,-1075,-935,-264,-39,-266,44,-5382,3396,-501,353,-109,269,5,254,106,239,596,586,1396,1191,-1606,1822,78,69,-917,1025,-1319,-1179,862,-964,-978,-859,-688,767,-345,-309,-148,165,-1487,-1335,309,-344,-962,-859,540,-606,745,664,277,205,1746,-1754,608,572,243,59,291,-56,1895,-1169,539,-353,232,-437,94,-421,-73,-456,-223,-376,-3259,-2908,-8688,-7665,-1889,-1728,-359,-196,-267,5,-214,106,-1911,2248,432,677,-422,458,2177,1949,-1671,1879,-1109,-987,-855,967,-1132,-1000,113,-127,-850,-702,770,-854,142,-549,1280,-1422,1614,-1900,919,-1021,122,-269,-31,-266,-79,-151,-1098,-944,-3504,-3106,-2885,-2610,-334,-235,-306,-45,-291,69,-264,145,-4075,4628,-981,-793,55,-57,-990,-899,417,-458,-937,-775,878,-1062,962,795,331,-364,1390,1263,743,-824,1130,-1305,560,-608,134,-257,32,-331,-68,-253,-170,-212,-259,-237,422,-503,350,310,306,83,305,-19,289,-132,784,-842,171,-308,20,-305,-50,-261,-8450,-7522,-17687,-15642,-10023,-8922,-329,-44,-204,4,-264,107,-1630,1086,-602,368,-481,86,-433,-43,-398,-182,-438,-322,-440,-423,-199,-428,-63,-621,190,-652],[-11455142,430577,-237,233,-477,924,-229,652,-81,358,18,304,107,252,196,276,387,297,306,83,318,-6,264,-107,1254,-851,399,-351,108,-358,-49,-336,-1593,-1412,-401,-28],[-11420467,475980,-865,-784,1258,-1388,1689,1531,-286,315,42,38,-972,1073],[-11415549,467125,-272,348,-46,255,18,266,81,227,182,238,2507,2161,3958,3567,10045,8858,4410,3939,2663,2310,257,147,293,58,366,-96,1166,-773,251,-195,46,-217,-23,-202,-1571,-1366,-7086,-6339,-4292,-3777,-3686,-3293,-7839,-6923,-251,-55,-303,57,-202,105],[-11417215,478721,2549,-2879,905,801,-2549,2879],[-11415141,480523,2513,-2838,861,762,-2513,2838],[-11406357,483324,936,-1051,2088,1860,-3004,3372,-2088,-1860],[-11402969,491349,734,-818,1104,990,-734,818]],
  LSMA: [[1332364,2129191,3919,-887,3717,-751,439,-76,888,-124,254,-11,591,16,317,33,514,95,185,45,182,58,642,233,173,79,110,62,716,474,199,159,381,331,175,185,362,440,109,156,95,165,331,645,133,289,2120,5205,8596,21458,3207,7978,14253,35630,10014,24876,90,166,163,230,168,203,183,168,374,244,291,136,155,54,314,67,142,16,365,4,2834,-398,192,962,-771,156,-208,59,-136,50,-427,185,-193,98,-180,120,-289,237,-107,96,-98,106,-88,113,-188,289,-110,188,-92,196,-146,381,-57,211,-31,216,-13,219,-3,221,11,449,2049,5123,152,187,191,60,148,-24,167,-109,185,-258,229,-216,250,-196,315,-112,402,-8,383,77,321,205,217,250,132,294,72,422,-56,339,-163,342,-353,325,-315,154,-379,50,-362,-56,-340,-121,-212,5,-166,151,-16,276,6684,16860,1646,3967,351,628,474,435,448,203,510,96,571,-33,400,-114,489,-234,492,784,-12431,17476,-1233,1866,-649,1410,-398,1256,-384,2018,-3005,22303,-513,3989,-205,1400,-228,861,-152,348,-175,367,-437,598,-520,565,-604,478,-733,374,-756,290,-806,193,-137,40,-132,55,-313,163,-227,265,-80,111,-62,121,-125,341,-4024,878,-583,-2820,4152,-824,559,412,405,162,488,53,527,-95,589,-181,649,-351,605,-436,424,-460,100,-130,86,-140,270,-501,67,-150,51,-157,142,-522,49,-270,968,-7321,-3999,-18057,-156,-378,-304,-374,-427,-204,-4613,-368,-310,-12,-309,14,-306,38,-302,64,-295,89,-288,113,-279,136,-847,460,697,3097,2678,12534,2499,11824,-3857,823,-2581,-11966,-3352,-15297,-4943,-22663,-5437,-25160,-14917,-68446,-2742,-12548,-1988,-9008,-2097,-9640],[1337455,2133772,1223,5611,143,394,186,242,389,373,448,224,596,136,485,-52,4784,-1005,546,-243,332,-324,247,-365,161,-384,31,-593,-119,-654,-1675,-4269,-135,-320,-478,-1068,-66,-133,-103,-169,-320,-460,-136,-144,-537,-449,-165,-109,-379,-206,-179,-85,-139,-52,-442,-145,-192,-45,-580,-59,-198,-3,-386,11,-97,14,-144,36,-678,212,-138,52,-174,92,-519,330,-114,94,-70,70,-344,371,-149,180,-205,283,-380,608,-219,703,-115,569],[1340780,2149002,1963,8823,2778,12769,182,462,62,100,201,200,127,94,353,190,356,130,154,40,373,57,369,-1,127,-10,8940,-1948,589,-181,524,-265,436,-453,267,-386,181,-448,74,-531,-31,-507,-183,-695,-3185,-7999,-4662,-11563,-77,-145,-179,-243,-38,-38,-67,-45,-287,-125,-80,-20,-218,-32,-109,-4,-80,13,-1528,369,-374,346,-179,39,210,961,-2345,513,-183,-838,-652,-242,-2782,606,-441,135,-314,218,-196,182,-112,246],[1346430,2174782,5748,26409,2630,11756,2991,13908,2675,12375,2793,12753,2622,12106,2481,11379,1714,8013,380,519,366,310,449,224,531,116,423,-29,610,-181,4291,-2414,512,-562,160,-447,36,-339,-28,-317,-3333,-15425,-1534,-7004,-17455,-80350,-215,-701,-292,-716,-418,-796,-607,-750,-754,-662,-880,-596,-875,-385,-850,-173,-955,-129,-783,15,-738,121,-471,174,-147,62,-359,174,-78,53,-67,66,-206,242,-52,79,-41,85,-152,408],[1339684,2143900,59,334,286,558,408,288,361,57,3181,-741,291,-281,191,-61,-190,-870,2345,-513,188,862,230,-33,384,182,1180,-277,294,-112,149,-139,32,-48,16,-55,18,-127,0,-118,-29,-194,-40,-127,-292,-507,-107,-130,-268,-259,-95,-84,-138,-99,-300,-191,-148,-83,-378,-173,-120,-42,-124,-27,-448,-67,-422,-11,-169,9,-125,21,-4238,923,-588,223,-521,392,-394,431,-357,624],[1394040,2254778,-4734,-11753,-52,-99,-81,-101,-140,-126,-53,-41,-79,-43,-217,-91,-274,-82,-111,-14,-171,4,-80,12,-78,24,-1405,622,-88,68,-185,195,-46,71,-22,52,-91,344,-20,113,-33,465,15,171,101,496,3498,15898,60,169,125,276,59,104,313,419,65,59,49,32,624,276,86,20,88,1,4941,-480,191,-31,81,-32,118,-83,34,-40,56,-95,16,-48,2,-51,-19,-165,-24,-85],[1391459,2263850,-26,192,-3,81,1094,5027,3,87,-15,56,-28,51,-1226,1723,112,496,-572,659,-1567,1424,165,864,153,251,277,79,296,-6,462,-178,795,-461,520,-454,596,-922,4283,-5969,420,-766,100,-210,54,-145,44,-149,96,-392,41,-226,32,-342,6,-452,-75,-549,-163,-475,-44,-89,-66,-75,-134,-99,-97,-49,-69,-20,-237,-34,-178,0,-1016,77,-3227,301,-191,38,-173,76,-153,107,-127,136,-98,159],[1378392,2283537,63,-148,6,-75,-152,-612,-31,-43,-52,-9,-1836,920,-51,42,-87,109,-15,49,2,78,17,30,18,12,248,51,448,23,220,-12,1039,-207,61,-41,66,-98],[1382028,2286269,-220,49,-363,-120,-886,145,-167,109,-122,256,8,381,231,969,2257,10251,126,338,46,61,119,102,82,49,203,76,76,12,176,6,74,-17,176,-68,59,-48,147,-153,46,-83,90,-343,1688,-12418,0,-89,-26,-127,-42,-93,-66,-77,-94,-81,-35,-18,-29,-1,-808,117,-122,257,-350,76,187,860,-2276,492],[1388142,2274260,-302,-290,-362,-120,-360,-36,-1750,332,-354,-1813,-172,-145,-1818,372,-201,457,226,100,669,721,314,911,-107,902,-849,711,-1129,279,-85,-345,-2339,499,-166,47,-163,58,-274,124,-54,35,-116,101,-107,129,-82,145,-30,78,-33,119,-10,123,43,328,91,337,255,432,72,101,83,94,234,236,96,80,104,68,313,178,115,46,80,22,436,99,124,16,124,1,600,-28,81,-14,115,-42,6838,-3808,195,-272,36,-318,-161,-631],[1355844,2173844,-22,439,13,174,431,2151,5167,23685,164,1051,-78,98,-25,45,-30,97,-5,102,200,1057,16,47,29,41,58,52,83,57,101,42,53,11,110,7,211,-15,1020,-253,1479,-326,108,-30,155,-66,357,-213,360,-185,-108,-627,1709,-348,588,2887,-1709,349,-189,-801,-770,-145,-153,-4,-288,36,136,80,388,325,167,174,98,127,204,319,124,248,66,174,163,553,27,42,85,83,89,65,100,48,174,59,1236,-256,-25,-116,2085,-453,29,131,222,-45,617,-145,1261,5802,2142,-463,217,1009,0,74,21,-6,225,988,-2151,487,674,3097,468,-118,205,778,1465,-317,47,-23,-192,-499,1619,-648,1095,2735,-1619,648,-25,-60,-490,107,913,4183,-1728,377,1716,7791,4675,-917,334,-17,324,74,304,154,274,228,234,291,183,346,121,391,2033,9493,42,133,49,94,182,286,208,214,92,75,91,55,437,221,46,15,153,26,343,38,278,-53,385,-101,419,-199,207,-237,100,-298,24,-257,-14,-205,-56,-198,-1246,-3132,-5679,-14150,-5638,-14279,-3581,-8733,-6083,-15328,-3275,-8230,-898,-2102,-101,-183,-559,-842,-89,-107,-441,-484,-129,-116,-733,-455,-680,-300,-168,-43,-546,-54,-175,-3,-353,21,-101,22,-65,24,-638,328,-117,77,-398,291,-100,97,-259,311,-75,116,-37,96,-150,530,-24,102],[1380793,2283206,227,-280,285,-58,-174,-815,2256,-482,169,794,394,-69,341,163,1834,-375,357,-155,310,-345,306,-599,548,-1175,570,-913,46,-85,92,-275,16,-95,20,-218,-11,-95,-50,-176,-51,-107,-147,-158,-58,-40,-66,-25,-154,-38,-95,-13,-346,34,-95,19,-461,188,-7045,3910,-312,239,-142,341,-37,276,70,316,196,271,320,142,319,36],[1369014,2210219,-362,80,163,763,2651,-584,-165,-766],[1369988,2222994,-32,-148,-148,32,934,4287,373,-77,-517,-2372,314,-60,488,-109,-99,-447,-521,89,-260,-1255,-117,25,-9,-43],[1369737,2213158,-255,65,200,908,1507,-327,-126,-642,-62,-274],[1371392,2229538,-127,26,99,453,489,-105,-97,-449],[1381162,2273142,-39,-194,-180,37,-3337,-15352,-1059,-4214,-421,90,-1467,-6815,-35,-73,-86,-113,-54,-56,-60,-48,-67,-38,-71,-28,-75,-17,-77,-6,-78,5,-376,66,-1918,428,-200,105,-105,90,-53,76,-89,197,1497,6961,118,403,169,832,179,739,81,71,68,31,50,6,138,-16,153,594,110,483,514,1002,-58,800,-6,190,9,189,43,281,2617,12162,58,230,74,225,89,220,160,328,51,84,169,239,95,102,167,125,184,94,102,29,344,7,267,-29,2409,-499],[1365053,2218465,235,362,48,45,148,97,129,60,135,41,141,19,413,28,1610,-371,191,-101,56,-38,97,-95,28,-61,-259,39,-2740,-12626,399,-98,-297,-895,-71,-190,-85,-183,-101,-174,-125,-167,-91,-88,-241,-175,-239,-142,-241,-111,-249,-80,-260,-50,-277,-22,-297,7,-96,8,-214,35,-360,80,-167,43,-116,54,-98,82,-75,121,-34,103,-2,108],[1366279,2220359,-242,187,-120,122,-103,135,-66,115,-40,115,-28,129,-4,117,5325,24556,144,171,89,82,121,76,85,22,167,-4,845,-174,36,-12,43,-28,90,-85,56,-74,60,-125,27,-100,1,-54,-1961,-8912,-24,-161,-4,-145,11,-125,28,-122,45,-117,121,-219,433,-609,70,-122,57,-129,43,-134,40,-158,20,-347,-2984,-13860,-90,-340,-82,-46,-63,-25,-132,-21,-251,12,-1545,318,-158,57],[1371701,2235383,-88,74,-93,108,-356,555,-26,110,-14,105,-4,107,10,167,1964,8867,15,40,27,34,104,83,64,39,70,31,72,22,119,27,57,-2,111,-43,136,-71,58,-41,42,-58,38,-91,31,-148,9,-169,-8,-93,-2105,-9534,-77,-114,-27,-20,-54,-8]],
  LSMD: [[4030809,7290312,575,-110,670,-264,679,-397,626,-489,388,-431,1303,-1639,1315,-1693,818,552,2559,-355,2849,-3681,4269,-5455,191,-413,97,-399,-36,-515,-115,-461,-181,-433,-378,-376,-1276,-993,-5294,-4180,-483,-334,-334,-139,-478,-96,-422,22,-461,115,-380,206,-519,460,-2875,3747,-9120,11596,-4050,5173,-205,308,-73,306,46,330,165,340,230,247,294,126,358,46,342,-59,2243,-283,2034,-160,1559,-97,2446,-36,501,-63],[4035608,7292945,-656,537,-3157,4047,-138,272,20,190,113,109,176,63,11984,-3921,250,-199,60,-175,-5,-238,-162,-187,-193,-108,-1404,-384,-1801,-393,-2087,-371,-810,-32,-587,28,-851,287],[4032569,7291911,-322,-244,-454,-190,-610,-80,-1376,-26,-2036,28,-1585,84,-1559,124,-1319,145,-1543,216,-355,113,-207,242,-114,241,-8,264,44,224,138,315,2338,1845,3910,3043,362,231,412,137,451,44,514,-90,499,-181,338,-272,941,-1248,1910,-2406,253,-534,69,-530,-104,-567,-289,-563],[4038353,7289716,88,474,134,347,309,375,274,185,1402,273,1052,217,1960,422,2473,617,1051,201,810,16,807,-125,10407,-3397,14558,-4737,3878,-1943,361,-163,373,-134,382,-105,195,-40,4933,-916,16130,-5235,15690,-5122,11039,-3553,13088,-4292,354,-311,226,-225,252,-283,129,-262,89,-279,53,-287,7,-119,-17,-292,-39,-232,-72,-285,-933,-2808,-3092,-9414,-3248,-10093,-496,-1032,-221,-313,-216,-216,-150,-131,-927,-700,-169,-107,-386,-204,-183,-78,-419,-141,-194,-43,-754,-83,-199,0,-45778,4870,-6724,692,-25786,32505,20,206,-3157,4031,-190,35,-6802,8647,-1578,2032,-635,790,-166,432],[4047386,7270407,12187,-15693,29,-642,2760,-3490,67,-139,36,-156,-13,-151,-100,-113,-193,-107,-148,-49,-281,-39,-151,21,-334,150,-119,96,-3247,4451,-679,-469,-77,98,-418,-330,1269,-1610,567,447,2266,-2955,-187,-2178,1445,-180,-364,-4289,-36,-169,-20,-61,-65,-121,-54,-65,-57,-54,-116,-87,-338,-211,-1908,196,-650,153,-451,171,-598,289,-212,127,-504,371,-421,375,-1719,2145,-14548,18622,-308,434,-133,495,-56,414,105,474,184,457,229,360,405,389,4353,3405,369,230,351,57,490,-74,395,-118,486,-296],[4072663,7367213,-1512,-322,-157,-16,-259,3,-148,41,-149,88,-123,97,-357,365,-27,52,-24,113,5,59,14,39,39,41,1414,594,1865,748,83,-42,35,-68,0,-995,-51,-308,-53,-158,-93,-104,-70,-56,-162,-80],[4015509,7256961,1163,-1484,1189,-1465,987,-1256,1080,-783,5125,3945,5273,1929,237,62,239,39,244,3,183,-24,233,-69,124,-59,205,-133,156,-133,54,-73,19,-49,17,-83,2,-53,-20,-88,-330,-665,-49,-65,-90,-84,-69,-43,-270,-109,492,-1151,-754,-496,-1198,1538,-53,-41,-71,92,-2846,-2206,-554,692,-2984,-2326,323,-469,187,-243,-161,-125,3207,-4139,146,114,1168,-1750,6579,-3762,2470,-561,2477,-389,2035,-10,656,-912,4297,-518,515,2602,32,93,55,101,60,79,71,67,83,52,216,83,96,17,620,-18,19629,-2106,1773,-159,-328,-2785,752,-50,323,2768,61356,-6491,1010,-117,4878,-510,14167,-1457,11254,-1177,16218,-1735,19925,-2064,17310,-1853,10121,-1059,8908,-957,4031,-444,2169,-265,1409,-203,1661,-255,1328,-249,1976,-420,1722,-383,1737,-448,1641,-477,2019,-643,1357,-376,681,-109,447,-44,340,-1,376,34,338,44,253,43,330,81,684,234,435,173,194,28,192,-16,262,-98,181,-228,126,-294,122,-531,591,-2882,219,-957,224,-1493,18,-282,-5,-258,-28,-282,-38,-208,-104,-259,-49,-75,-180,-218,-626,-536,1544,-1778,1725,217,710,2595,-1358,373,-189,95,-118,95,-139,161,-95,162,-81,197,-165,693,-147,796,-181,890,-1027,4875,-9,196,23,187,504,593,408,580,298,597,236,600,21116,-6833,1485,3652,-10517,3432,-10817,3580,1387,4287,101,569,15,287,-18,271,-53,275,-104,316,-132,262,-284,402,-145,158,-301,252,-201,238,-88,151,-77,426,65,1633,34,1162,50,602,49,185,72,21,1409,736,-796,1697,-2012,88,-1038,-1579,1098,-605,234,-211,92,-177,-93,-2251,-87,-1205,-148,-235,-192,-159,-329,-171,-306,-84,-372,-51,-304,-1,-376,33,-402,74,-368,90,-1380,420,-12111,3939,-20893,6829,-11339,3670,-20183,6592,-11007,3568,-10124,3313,-21699,7019,-1464,569,-1243,549,-1241,659,-1285,820,-1345,995,-1278,1184,-1165,1277,-976,1225,-922,1479,-719,1363,-759,1746,-2312,7426,-4254,13512,-1400,4614,-1343,4249,-4592,14782,2083,731,-622,1920,361,64,-30,550,-302,511,-142,311,-374,1113,-54,246,-13,129,-8,255,16,127,32,107,56,116,884,1259,58,108,78,209,29,119,25,228,1,123,-20,226,-24,120,-31,104,-47,114,-109,199,-70,101,-146,162,-262,240,-2851,2194,-122,179,-79,267,-197,384,-208,266,-300,318,-264,230,639,614,-1354,1411,-612,-576,-774,736,588,708,-1580,1189,-636,-872,-170,38,-99,47,682,989,-1176,894,-735,-1048,-3820,2916,26,138,16,39,54,67,59,41,444,-335,395,555,-2608,2048,-390,-523,198,-166,-97,-134,-81,-66,-80,-40,-279,173,-1397,1058,803,1030,-240,189,-241,-300,-905,717,-572,-723,-1571,1215,-22,79,21,60,30,29,1286,295,-1215,941,-1090,-272,-140,-25,-261,-28,-56,2,-123,25,-873,375,-570,18,-644,-7,-335,118,-170,102,-684,614,-1197,869,457,617,-11118,8579,-126,81,-117,43,-710,63,-152,52,-203,102,-187,120,-2272,1745,-3077,2295,310,396,-5497,4215,-342,-429,-940,702,-798,-204,-333,-96,-434,-140,-326,-116,-3213,-1261,519,-1009,-1009,-404,-5454,-2260,84,-270,-1354,-543,25,-62,-2429,-989,-51,125,-1184,-484,51,-125,-3062,-1284,-4227,-1758,-748,-326,-560,-256,-736,-351,-4067,-2026,-183,-444,-110,-172,-141,-153,-92,-47,-107,-18,-121,16,-163,75,-112,102,-198,260,-333,667,-1835,-714,-19,-137,-6070,-2892,39,-83,-434,-204,-371,-223,-396,-275,-5943,-4339,-334,345,-5640,-4106,-539,740,-1527,-1111,538,-740,-760,-553,232,-318,38,-75,-11071,-8059,-24,32,-173,-128,-564,809,-1251,-800,-182,-151,-191,-204,-673,-786,-596,-764,-600,-843,-532,-825,-297,-497,-200,-362,-263,-516,-7821,-16728,-1003,-1877,-137,-699,-817,-1535,240,-117,-1595,-3068,95,-49,-394,-1036,-205,-673,-145,-608,-101,-564,-58,-782,168,-6,-86,-613,27,-567,-397,-39,-74,4,-134,38,-117,64,-304,-2044,107,-356,-7,-54,-103,-340,-462,-361,1801,-2306,-166,-129,4389,-5634,133,103,273,-347,515,-704,6349,-8447,1047,-1416,554,-714,1180,811,999,-1281,-98,-76,5474,-7028,89,70,1511,-1953,-176,-134,3911,-4914,671,-857,-626,-490,1848,-2364,-239,-187,48,-62,-687,-555,750,-919,-1125,-930,-1660,2045,-146,-117,-36,46],[4032504,7340597,7348,5349,595,400,413,24,394,-151,438,-342,1173,-1658,197,-480,67,-589,-107,-601,-313,-596,-373,-390,-1498,-1113,-9522,-6876,-266,-149,-149,-63,-292,-86,-256,-46,-304,-15,-249,19,-295,68,-219,87,-259,157,-336,290,-1238,1705,-93,179,-98,287,-24,198,22,240,61,190,126,216,133,149,515,387],[4021179,7272759,-178,221,898,693,-2196,2899,1418,1162,-583,714,500,390,-899,1153,-511,-398,-356,471,-414,-305,-779,1000,-84,-64,-70,89,-977,-761,-404,518,889,693,998,825,-1633,1988,1068,785,-2005,2529,-1108,-851,-39,50,-1782,-1388,-337,428,1283,1016,-597,745,-88,-18,-341,-265,-645,876,310,244,-572,789,-102,430,39,279,52,230,64,200,106,208,218,295,166,165,228,169,207,110,241,85,228,55,307,39,235,3,1988,-205,1804,-240,536,-186,470,-310,8844,-11275,111,-272,40,-223,24,-381,-228,-338,-197,-219,-308,-305],[4145918,7250235,-4815,6026,-131,203,-189,524,-25,97,8,259,768,2350,315,677,360,500,451,356,576,243,669,98,683,-76,7553,-2468,29598,-9636,14619,-4736,669,-554,341,-420,244,-497,100,-557,22,-493,-123,-569,-911,-2711,-2231,-6828,-474,-1499,-313,-581,-439,-499,-516,-402,-641,-305,-606,-146,-555,-5,-11419,1212,-16249,1752,-10992,1140,-369,116,-273,113,-195,103,-246,164,-99,82,-211,207,-143,169,-208,308,-123,270,-72,209,-69,287,-30,208,-5,295,23,213,68,287,214,573,139,260,124,173,201,215,3352,2747],[4092306,7318009,-119,368,-54,493,73,474,103,379,246,392,605,909,7254,9568,357,422,402,277,512,181,381,24,474,-57,442,-120,11494,-8728,5753,-4400,6239,-4711,1450,-1282,919,-908,635,-790,523,-852,593,-1265,1046,-3291,2506,-8033,5118,-16338,2296,-7410,1194,-3817,55,-446,-42,-507,-249,-519,-342,-437,-499,-371,-527,-148,-793,18,-3722,1185,-6418,2112,-486,311,-342,340,-8098,10161,-7911,10014,-7989,10047,-6271,7854,-6579,8353],[4087727,7316318,1168,-1483,1859,-1529,6812,-8595,8330,-10451,7694,-9740,6054,-7611,1192,-1532,182,-384,41,-335,-102,-331,-164,-266,-258,-202,-415,-134,-380,39,-6607,2179,-12158,3941,-16163,5274,-4092,2018,-362,162,-374,133,-382,103,-195,40,-4955,918,-18214,5909,-11148,3650,-10360,3365,-7743,2504,-422,319,-373,408,-7414,9449,-2027,2611,-309,449,-197,382,-137,376,-110,418,-57,352,-18,430,30,376,71,426,63,244,151,404,88,177,210,379,150,242,267,338,284,283,1242,975,10709,7727,7488,5432,5299,3878,1818,1266,1736,1076,1445,828,4778,2429,5931,2960,2292,1100,682,-14,505,-153,313,-180,280,-292,10265,-12933,6286,-7934,5915,-7419],[4143319,7247079,4661,-5879,-1737,-1436,-141,-135,-118,-155,-140,-219,-88,-172,-51,-188,-51,-315,-18,-194,10,-196,22,-180,39,-190,71,-182,93,-191,96,-171,114,-159,1245,-1547,-457,-319,-161,-103,-169,-90,-813,-387,-179,-67,-1029,-341,-946,-230,-188,-35,-190,-16,-2142,-53,-2122,217,-886,144,-504,169,-693,316,-563,392,-638,631,-556,773,-383,675,-101,541,43,555,2085,6656,2060,6306,59,76,213,107,149,50,89,19,61,5,311,-30,147,-42],[4207946,7245053,-5545,1796,-485,340,-233,227,-262,386,-199,417,-100,526,8,428,138,521,216,503,329,597,390,437,579,401,545,227,11874,-3855,11384,-3735,10093,-3280,7211,-2355,15921,-5217,1129,-355,318,-129,542,-274,288,-184,371,-292,244,-239,168,-203,180,-290,158,-355,132,-527,13,-338,-47,-428,-117,-453,-186,-386,-202,-299,-207,-227,-278,-240,-256,-172,-156,-75,-270,-87,-324,-56,-374,-13,-7364,2416,-19474,6339,-1941,1006,-650,304,-660,280,-669,254,-679,230,-687,203,-694,178,-701,152,-3223,607],[4026999,7258738,-684,860,1666,1277,657,-847],[4088804,7322170,-8284,10422,-50,486,-13,251,12,287,33,249,17,72,31,74,50,80,54,61,763,605,257,243,199,267,142,286,89,302,36,311,-13,316,-62,316,-42,142,-113,279,-148,270,-87,130,-1179,1490,-143,167,-150,152,-240,199,-360,219,-382,147,-397,70,-406,-9,-408,-90,-405,-175,-394,-263,-677,-538,-47,-26,-102,-26,-95,0,-263,37,-260,73,-244,106,-406,241,-6379,8047,-1813,2211,-417,725,-137,614,28,566,194,585,297,463,340,374,4072,1770,892,329,610,124,717,38,645,-99,619,-180,543,-250,538,-338,524,-478,480,-564,700,-931,2117,-2704,1008,-1210,764,-698,1124,-911,16915,-12908,278,-332,184,-337,134,-431,40,-382,-55,-363,-86,-348,-165,-314,-3440,-4550,-2853,-3800,-618,-765,-693,-510,-576,-243,-733,-112,-523,11,-522,121,-519,232],[4008030,7291037,-2223,2820,-75,200,-14,242,53,207,57,90,95,62,1139,146,526,20,342,51,87,202,-141,364,-844,1533,-632,1785,-377,1712,-148,892,-120,210,-371,299,-493,87,-763,96,-419,78,-142,54,-161,100,-52,65,-19,55,-1,72,44,91,535,152,101,62,162,171,91,218,9,235,-75,224,-438,541,205,65,125,22,114,11,297,2,33,3027,31,581,47,505,77,576,374,2117,85,599,342,972,549,1275,579,1163,2120,3655,1172,2100,168,190,176,126,228,118,186,65,252,58,203,24,255,-18,206,-54,237,-101,154,-94,197,-165,256,-291,474,-635,104,-192,39,-111,51,-252,9,-160,-8,-278,-23,-199,-74,-287,-509,-1231,-2030,-4689,-1801,-4361,-204,-662,-146,-411,-94,-318,-62,-262,-52,-327,-35,-414,-6,-331,18,-383,40,-329,65,-327,88,-319,144,-407,133,-303,171,-324,169,-264,4237,-5502,145,-670,-7,-381,-350,-3230,-125,-712,-169,-380,-127,-195,-166,-184,-176,-155,-160,-112,-208,-109,-258,-97,-228,-56,-227,-27,-232,13,-407,95,-377,198,-589,694],[4031542,7253813,1278,1034,88,-113,-764,-616,1021,-1334,781,617,343,-436,-793,-633,170,-227,-559,-433,-324,419,63,49],[4036790,7252989,-4492,5452,-36,63,-32,79,-11,160,22,97,46,69,2206,1652,3192,2476,417,316,605,115,633,-92,472,-216,438,-326,1036,-1370,135,-415,-11,-540,-457,-3816,-134,-378,-295,-438,-598,-560],[4028166,7276133,-24,145,3,167,30,145,60,144,90,113,118,83,136,50,170,16,83,-6,132,-29,120,-48,173,-106,115,-102,8110,-10307,136,-430,68,-541,-23,-365,-71,-364,-262,-439,-2524,3193,-3513,4498,-2057,2676,-960,1209],[4014612,7292203,-343,309,-308,466,-165,479,-69,510,94,744,139,584,65,78,127,-2,125,-98,2646,-3402,-178,-139,-301,-10,-714,46,-600,155],[4042072,7253523,-276,482,-7,413,117,331,309,343,336,136,460,7,3072,-347,609,-259,726,-920,3637,-4659,2062,-2611,148,-247,145,-332,92,-333,43,-328,-9,-269,-61,-312,-54,-178,-120,-293,-123,-197,-234,-261,-176,-148,-203,-126,-420,-175,-267,-64,-317,-21,-3974,432,-246,102,-277,223,-148,164,-73,115,-72,174,-44,202,2,333,47,198,58,148,174,307,806,634],[4001344,7297608,-66,65,-912,1357,-925,1201,-104,189,-251,636,-29,133,-13,216,28,114,40,67,40,39,54,33,57,16,1096,40,578,-34,276,-59,154,-110,77,-129,58,-191,26,-591,57,-352,11,-189,-8,-71,-19,-50,-25,-32,-47,-38,-61,59,-265,31,-11,-293,225,-145,177,-136,43,-47,40,-60,37,-83,301,-1161,16,-107,6,-192,-12,-50,-23,-43,-61,-40,-96,-41,-213,-52,-134,22],[4014595,7297216,-4747,6051,-231,386,-136,300,-200,553,-77,291,-74,423,-23,298,10,526,43,292,180,925,751,1826,1729,3934,1609,3616,84,154,231,354,116,131,140,119,154,67,287,33,174,-7,175,-35,153,-75,209,-178,121,-127,5688,-7298,2508,-3161,617,-885,41,-334,-115,-204,-400,-148,-3533,1134,4254,-5529,2335,-729,282,-219,75,-204,-20,-221,-68,-189,-5998,-4737,-628,-464,-593,-258,-623,-194,-523,10,-648,140,-582,250,-374,357],[4106027,7336514,2986,-2250,7051,-5394,6090,-4642,1523,-1160,1783,-1337,154,-241,89,-319,9,-318,-117,-299,-814,-1063,-421,-420,-404,-325,-400,-183,-399,-103,-572,-52,-571,27,-490,121,-440,215,-1453,1140,-6770,5135,-6144,4677,-2642,2021,-390,325,-295,355,-182,401,-88,398,-21,524,120,442,166,362,603,782,830,1046,241,154,288,106,333,9],[4249362,7227380,10387,-3371,341,-325,279,-323,181,-464,134,-463,21,-540,-124,-617,-207,-428,-187,-281,-282,-317,-173,-147,-328,-206,-293,-135,-360,-112,-317,-67,-249,-30,-324,-3,-480,49,-266,41,-453,95,-2050,644,-1752,527,-2162,599,-2148,503,-2293,458,-2198,393,-1946,293,-2185,266,-8664,903,-14570,1592,-9265,962,-8015,811,-1774,209,-551,202,-534,296,-499,423,-357,420,-273,640,-147,574,-52,557,25,460,136,473,1431,4114,1487,4509,419,1151,182,345,308,327,530,339,417,198,462,86,700,-12,21696,-7033,2248,-1101,651,-301,662,-276,670,-251,680,-226,688,-200,695,-174,702,-148,2847,-505,11306,-3717],[4045238,7256166,-177,-261,-319,-99,-331,6,-923,138,-525,195,-379,246,-324,311,-217,375,-136,478,10,503,128,1121,137,236,201,168,239,35,210,-84,2412,-3077],[4063871,7242146,-51,42,-233,268,-108,144,-153,263,1063,0,13,1021,789,3,-37,1822,-545,0,-3,541,-724,0,0,248,-418,1,84,1816,30,166,32,74,33,48,37,38,81,55,106,40,199,31,133,-18,3723,-4736,149,-226,96,-190,62,-199,25,-156,4,-87,-19,-349,-14,-70,-79,-182,-147,-216,-38,-43,-673,-564,-157,-48,-2983,306],[3998563,7303408,-27,33,-58,101,-18,47,-18,105,22,418,68,463,407,-347,61,7,249,1088,28,87,52,119,42,27,111,-14,160,-53,41,-29,49,-66,16,-47,9,-2030,-889,-34,-86,13,-131,48],[4086487,7358731,680,899,680,-494,1260,1712,497,-307,-2240,-2941,118,-90,-89,-122,116,-87,-368,-484,-1334,1015],[4000796,7306089,-325,-119,-140,-28,-239,13,-74,-51,-62,-29,-190,-59,-61,-10,-142,-4,-150,20,1319,2480,41,198,-9,132,-18,55,-83,146,-189,237,149,0,545,-293,102,-95,41,-87,6,-43,-3,-92,-12,-40,-51,-67,-451,-265,28,-1606,451,194,26,-100,-3,-79,-31,-58,-120,-144,-119,-83],[4078484,7368391,3987,-3018,230,328,61,-221,15,-89,5,-110,-16,-145,-17,-54,-56,-89,-59,-58,-46,-32,-98,-37,-170,-14,-108,18,-125,42,292,357,-3967,3028],[4011970,7323099,-72,335,-14,273,43,407,101,350,233,478,1099,1772,7215,5237,603,-790,580,433,-571,789,805,571,555,-773,596,417,-572,789,757,524,619,-790,612,464,-587,805,741,509,572,-741,612,432,-556,805,612,416,1674,-2261,190,-289,87,-150,123,-320,44,-202,23,-343,-17,-240,-75,-335,-94,-243,-166,-301,-167,-223,-243,-243,-812,-607,-6683,-4850,-4412,-3174,-200,-126,-465,-259,-258,-92,-205,-36,-275,-18,-230,12,-269,55,-244,89,-246,124,-238,158,-208,180,-235,262,-158,225,-128,238],[4044575,7344042,-470,295,-419,469,-2409,3349,8939,4932,523,-820,1484,-2791,273,-624,54,-493,-89,-475,-248,-487,-294,-406,-435,-341,-5322,-2655,-527,-133,-507,10],[4054699,7348681,-474,121,-502,279,-358,372,-1737,3606,509,238,56,-121,1355,631,-283,701,2679,1338,123,-296,119,49,155,-310,443,-183,235,-34,148,-63,120,-97,92,-131,744,-2134,360,-155,1798,771,187,60,183,41,195,25,127,4,159,-32,107,-49,128,-99,109,-136,83,-168,83,-228,69,-283,11,-240,-7,-49,-77,-229,-106,-191,-169,-162,-3882,-1929,-1765,-858,-494,-54],[4062935,7352692,-124,142,-94,153,-1149,2770,8080,3374,-776,1524,-113,340,-80,339,799,71,295,-11,216,-37,269,-110,265,-185,-214,-291,-11,-45,7,-47,26,-38,1511,-930,1748,-841,1714,-764,207,396,100,-46,265,-234,620,-588,386,-393,246,-272,234,-282,3787,-4789,1352,-1641,210,-233,335,-331,907,-802,7919,-5960,560,-407,851,-600,250,-157,266,-128,616,-232,186,-61,191,-47,292,-41,1196,-97,295,-10,196,10,196,23,3675,560,788,150,355,40,357,13,356,-12,593,-62,351,-67,497,-140,472,-215,486,-312,1423,-1092,-3408,-4534,-407,-516,-435,-309,-480,-180,-476,-39,-491,58,-537,239,-9459,7204,-7942,6031,-827,698,-715,792,-728,904,-2844,3592,-295,356,-287,329,-337,312,-379,280,-389,248,-379,207,-421,187,-383,133,-447,110,-429,62,-460,25,-380,-14,-456,-62,-475,-113,-439,-138,-1193,-474,-6906,-2911,-214,-13,-229,66],[4072046,7363270,629,103,96,-596,-628,-103],[4073343,7362718,-122,755,725,118,122,-755],[4076131,7359515,-50,82,3,341,18,103,134,-61,-27,-82,4496,-1461,-283,-384,373,-331,-65,-86,35,-27,-1189,-1617,3123,-2267,2794,3692,1098,-836,-2846,-3738,83,-63,-96,-128,945,-706,-109,-143,480,-365,113,147,1995,-1490,-131,-172,472,-358,134,176,2244,-1676,-131,-172,465,-354,135,177,2020,-1509,-144,-189,467,-356,148,194,881,-658,2736,3665,-837,625,189,248,-475,361,-192,-252,-1792,1337,736,970,78,-59,118,155,271,-202,2593,3451,2846,-2102,344,481,693,-489,542,738,1389,-1000,154,-120,520,-438,135,-152,78,-117,160,-560,-2428,-424,-3551,-5360,2033,-1300,556,-455,84,-85,77,-97,63,-101,72,-148,33,-114,14,-115,-5,-118,-15,-70,-43,-110,-60,-100,-77,-90,-215,-182,-139,-64,-1146,-184,-2665,-360,-294,-28,-197,-4,-502,30,-293,39,-289,62,-445,120,-184,71,-177,84,-831,479,-252,156,-321,229,-6184,4782,-2338,1826,-243,198,-233,210,-331,335,-876,952,-2962,3832,-709,873,-788,927,-667,758,-521,567,-236,204,-516,374],[4074960,7360559,-28,110,-491,2638,891,177,58,-202,69,-102,155,-97,183,-40,302,64,86,8,96,-128,40,-35,106,-51,221,-1075,-311,-103,-59,-53,-871,-1279,-62,-43,-118,-26,-146,-8,-47,34],[4079514,7360531,-1442,484,19,65,37,66,36,39,63,42,202,77,76,23,154,29,461,38,77,21,100,50,61,50,200,261,34,24,87,25,786,98,166,-36,-526,-685],[4074961,7366589,-569,-141,-10,1997,616,0,129,-1665,-33,-87,-51,-58],[4075675,7367633,-221,760,83,59,2348,-1755,363,-330,944,-1035,365,-327,807,-592,122,-114,62,-79,44,-84,32,-95,190,-1183,-1275,-224,-561,1639,-122,94,-913,-181,-65,323,-335,-67,-65,329,-616,-122,-93,475,-48,15,-611,-119,-29,338,-73,544,-235,1315],[4075522,7370306,-18,113,9,485,15,79,18,48,30,37,46,28,51,-7,828,-588,-286,-392,-398,-425,-197,344,-40,84],[4145550,7266740,-712,887,-540,820,-500,1153,-1611,5174,386,278,652,-759,745,-808,795,-730,874,-748,891,-684,1096,-736,988,-607,1006,-496,1165,-500,1308,-454,3264,-1081,18686,-6055,23512,-7674,800,-445,639,-584,434,-516,275,-545,164,-543,52,-589,-124,-616,-312,-565,-422,-436,-513,-260,-542,-116,-714,17,-24268,7912,-23953,7794,-1179,592,-736,475,-813,619],[4089902,7354714,-1556,1186,377,495,267,-199,949,1279,1629,2138,1069,-790,-2521,-3312,124,-94,-73,-99,124,-93],[4082099,7361246,-69,155,-116,513,-66,491,4,89,25,71,40,79,2765,3574,86,74,140,59,90,9,96,-14,84,-34,1508,-1119,45,-50,46,-79,21,-63,-6,-333,-63,-86,-103,-73,-78,-35,-92,-25,-103,-13,-98,-2,-948,655,-2039,-2629,692,-502,-1003,-1365,-667,429,-121,121],[4091089,7353811,398,521,287,-214,1403,1910,1168,1534,1109,-820,-341,-410,-2235,-2936,118,-90,-47,-66,120,-89,-409,-536],[4122961,7317385,2660,502,415,71,380,-7,443,-104,424,-231,359,-277,233,-274,166,-401,298,-974,1000,-3194,-3252,2477]],
  LSME: [[1525639,3849261,44,-5,467,76,428,224,389,394,200,462,32,549,-264,577,-309,408,297,1095,263,460,515,371,447,139,360,-28,5128,-1753,8872,-2992,657,-965,-1185,-5352,1569,-338,1568,-349,-625,-2832,-1166,510,-312,281,-413,527,-360,515,-207,226,-503,1291,-261,434,-279,307,-393,214,-442,136,-428,-8,-8436,-1165,-384,-183,-212,-265,-149,-315,-6,-317,655,-4568,-160,-45,132,-1352,-6,-285,-101,-300,-212,-250,-240,-122,-880,-347,-962,-473,-1010,-536,-804,-523,-902,-633,-919,-712,-7226,-5792,-436,-372,-334,-57,-269,37,-253,68,-1156,912,-246,402,-1625,1302,-5200,-6086,-375,-485,-40,-380,58,-303,184,-305,561,-519,400,-659,-1437,-416,-1066,-137,-1143,-25,-1125,118,-1043,227,-898,319,-881,430,-972,607,-6689,5228,-402,516,-133,495,-21,524,172,664,14933,18909,7407,9524,793,589,703,261,595,94,699,50,675,-119,6032,-2068,416,-368,237,-391,44,-376,-29,-402,-358,-987,-195,-208,-469,-202,-492,-265,-283,-397,-97,-612,54,-445,224,-470,331,-388,483,-179],[1503038,3877624,-343,258,4360,5539,1794,-1353,-3269,-4161,-1108,-1373,-1133,867,133,179,-289,230],[1460746,3786074,13855,17650,3801,3860,412,500,2779,4558,8379,10584,594,399,512,244,641,273,716,113,730,-15,601,-91,599,-203,5455,-4251,845,-604,975,-464,992,-401,961,-336,1171,-182,1300,-90,1097,106,764,111,1053,265,1056,408,722,366,561,306,515,355,661,511,9056,7234,4509,3622,1193,929,884,569,220,-87,118,-68,76,-147,36,-173,-100,-4376,-99,-302,-149,-196,-201,-115,-226,-88,-2857,44,-79,-4006,4006,-67,207,9705,124,275,224,305,833,381,1166,389,7268,-2760,-1874,-4955,2177,-824,1450,3832,2819,-1066,435,1151,819,-305,-313,-816,731,-280,-100,-270,1398,-537,377,1006,-99,36,461,1347,111,-41,1991,5340,1070,-549,1791,662,734,507,-3582,-9640,-1096,407,-2486,-6726,8687,-3244,5086,13561,82,-31,1146,3082,-77,29,944,2611,60,-23,1449,3869,-1974,756,397,1079,407,1075,3203,-1202,1188,3167,896,-336,310,824,87,-33,3540,9432,-87,33,586,1561,-2601,976,-22,-61,-1525,572,560,1527,-71,27,842,2259,-2284,851,-821,-2202,-1772,1768,250,640,-248,97,449,1151,248,-97,280,717,-1190,465,806,2067,-666,260,-146,-374,-45,18,-209,-535,46,-18,-452,-1158,-1125,438,-285,-731,116,-46,-444,-1138,-117,45,-115,-296,-465,177,1372,3705,-2208,817,-1477,-3992,116,-43,-1007,-2629,3576,-1357,406,-1150,-61,-216,-2275,852,-1980,-5291,5254,-1967,-158,-425,819,-318,-1895,-5105,-1072,-2940,-673,-320,-268,105,3033,8138,-4769,1778,-274,-738,-2289,853,-2517,-6755,-2543,851,-630,266,-543,350,-349,536,-116,552,52,486,1533,4752,-4117,1373,-1625,531,-490,-1377,-2198,-312,510,1510,-813,308,-935,316,-16,-46,-846,277,-516,-1492,-1198,426,696,960,-1765,606,-825,-1020,-12191,4158,-1072,381,-437,347,-370,579,-138,511,11,571,118,611,28837,36659,21323,27151,3475,3401,764,1170,2187,3554,5299,6773,5966,7569,2479,745,3690,4661,-306,2037,28623,36433,-3105,2432,-14134,-17919,-1941,1463,-647,436,-524,617,-365,785,-2305,5411,-2925,6931,-53,541,114,950,-140,890,-2049,383,-914,-1091,779,-1831,1370,-47,250,-195,2805,-6595,636,-1537,714,-1617,223,-734,69,-541,-57,-460,-165,-346,-1517,-2089,-2917,-4090,-505,-320,-333,-112,-292,-21,-316,33,-394,140,-196,123,-5762,6213,-763,888,-189,453,-136,1538,-2027,247,-962,-1129,789,-1917,1994,51,444,-273,3585,-3974,2953,-3154,215,-491,20,-294,-6,-317,-99,-375,-8797,-12416,-9297,-13084,-1988,-2035,-463,189,-121,256,-949,5479,-1848,390,-548,3184,-1766,-304,562,-3258,-1594,-315,-611,3339,-7637,-1396,-37,204,-1499,-274,41,-228,-871,-160,230,-1259,-2789,-510,325,-1779,3661,669,71,-388,435,80,263,-1532,-261,-52,196,-991,-822,-159,378,-1949,1817,351,-401,2067,622,123,-38,195,638,108,77,-404,976,129,484,-137,332,-345,493,-2867,-52,-464,-263,-461,-10676,-10072,-2712,-4369,2384,-2524,163,-320,57,-340,-49,-317,-306,-501,-2027,-1886,-2833,-2671,-22661,-21370,-4594,-4353,-423,-371,-610,-337,-445,-54,-523,42,-568,170,-4939,3828,-2438,1953,-519,233,-684,-82,-401,-214,-437,-420,-227,-249,-256,-106,-363,118,-1843,1497,-248,1127,-411,409,2656,2659,-2486,2482,-369,-369,-3511,3508,-1489,1458,-1979,-1981,303,-304,-329,-329,68,-67,-143,-143,82,-82,-497,-440,-113,-381,-235,-511,-368,-522,-565,-465,-2976,-1978,-1721,-746,-1582,-369,-1473,2732,-9555,-5151,287,-532,-353,-190,34,-65,-596,-322,1103,-2047,726,392,131,-243,458,247,2270,-4029,7863,4287,440,176,464,57,502,-49,485,-182,406,-233,3442,-3618,1450,1605,2597,2933,485,403,560,242,637,115,682,-30,679,-204,861,-604,1906,-1530,264,-259,60,-192,-54,-300,-978,-1298,-152,-442,19,-635,246,-402,337,-363,-1202,-1535,-1258,985,-2297,-2932,513,-402,-1614,-2039,-351,-88,-496,-165,-485,-483,-3111,-3937,-5179,-6643,-471,-578,-3818,-2402,-1072,-720,-798,-703,-4633,-5262,-2227,-2571,-985,1104,-1263,-1127,60,-68,-1423,-1169,-553,-242,-843,-676,-651,738,-27,170,-127,276,-146,149,-131,91,-222,45,-174,-1,-150,-38,-233,-146,-102,-131,-40,-130,-8506,-7504,1363,-1545,1359,1199,358,-405,-1064,-912,268,-327,-567,-504,928,-1045,943,837,859,-993,2496,2162,317,-361,830,634,4577,-6142,5292,-7365,306,-577,115,-638,70,-720,-77,-697,-226,-715,-5455,-11404,-1302,-2704,-1213,-2452,-856,-1507,-832,-1401,-1660,-2591,-1675,-2316,-2129,-2751,-4647,-5897,-7229,-9125,-3669,-4668,-559,-454,-567,-814,-353,-734,-184,-737,-82,-908,195,-829,448,-898,512,-857,643,-669,2063,-1676,-16306,-20711,3064,-2347,452,393,8164,10335,5429,6939,2313,2932,2046,103,3730,4751],[1472769,3854148,-1006,528,-294,371,3523,3136,-691,907,383,353,541,85,365,-24,251,-132,474,-509,-246,-469,-2167,-3935,-178,-187,-319,-57],[1476265,3849418,116,483,314,597,408,595,1683,1601,320,153,430,55,347,-118,281,-244,1315,-1709,-1516,-1176,1158,-1642,2114,1720,82,157,-25,334,-1457,1775,-89,287,8,397,132,251,1537,1478,-311,307,-1972,-1754,-342,356,-183,369,-40,397,135,379,470,498,4950,4647,5646,5348,336,152,514,83,2210,-373,655,-169,340,-319,150,-332,7,-485,-270,-515,-3874,-4877,-1795,-2286,-1069,-1486,-448,-867,-2831,-5833,-1723,-3616,-328,-549,-488,-562,-611,-432,-592,-242,-557,-68,-667,-19,-616,155,-440,231,-625,505,-2361,3380,-365,785,-161,686,-20,587,44,618],[1478456,3858526,-239,-43,-220,116,-247,338,-74,271,102,363,330,613,197,329,226,186,191,44,229,-33,823,-871],[1477310,3860701,-788,-1421,-419,484,-91,208,21,285,358,454,1283,1450,143,13,144,-73,42,-153],[1553769,3841235,-993,-2606,-482,177,-1214,-404,-229,-385,-585,215,511,1371,-1095,409,-514,-1378,-3335,1223,49,176,2172,-426,402,1880,-2317,536,415,1907,2336,-448,278,1424,3814,-1318,-195,-511,1471,-558],[1453965,3786320,-2178,-2739,-674,194,-733,396,-540,539,-367,664,-176,765,-26,784,205,757,438,711,11421,14545,6601,8376,1217,1605,1002,1440,1967,3114,857,1613,1320,2534,1481,3124,4018,8343,456,583,686,473,725,240,615,93,635,-12,798,-291,628,-373,640,-796,1952,-2917,344,-790,193,-934,-59,-825,-120,-717,-530,-1201,-8098,-10272,-3458,-3614,-782,-1000,-3295,-4992,-13599,-17302,-2412,-668],[1563537,3932708,214,201,385,225,617,136,570,-53,525,-201,543,-371,450,-771,700,-987,328,-515,117,-489,-11,-571,-335,-930,-9727,-12377,-14743,-18711,-621,-320,-638,-157,-654,98,-629,288,-539,561,-5014,5433,-369,578,-117,489,11,571,269,757,929,955,6017,5658,9729,9223],[1566946,3934566,-91,214,-45,389,92,376,279,640,9600,9124,550,372,601,279,771,170,621,-25,539,-130,300,-205,233,-282,20,-331,-60,-330,-162,-432,-5321,-6697,-3111,-3197,-716,-875,-1134,-1256,-612,-146,-501,84,-458,198,-359,395,-866,1265],[1567729,3940775,991,163,316,-73,273,-217,179,-295,21,-291,-88,-408,-1266,-1165,-402,-244,-345,-59,-383,8,-329,86,-287,217,-338,298,-177,400,-200,1247],[1603454,3977354,264,-291,265,-534,112,-488,13,-679,-423,-1119,-11827,-15042,-1999,-82,-3454,-4426,-2750,20,15938,22432,433,457,642,368,766,197,828,-91,541,-233,543,-371],[1512837,3882339,4123,5248,2550,3196,1062,1291,1336,1358,507,242,532,121,568,-11,395,-101,327,-178,715,-609,188,256,-477,453,-288,430,-115,594,32,571,290,756,6709,6342,559,476,619,242,720,49,653,-183,522,-349,3354,-3728,2425,-2566,350,-473,160,-490,-12,-613,-184,-785,-11486,-14585,-12530,-16004,-685,-340,-531,-96,-634,55,-8389,2749,-2334,788,-418,300,-351,614,-248,594,-107,729,116,622,237,584,1173,1467,6140,7845,3901,-4115,1801,2315,-941,724,-1295,-1645,-3100,3236],[1535600,3835807,-266,227,-78,146,-207,1421,-2327,-335,10,-72,-566,-81,-332,86,-93,113,-249,1846,67,174,273,141,402,56,112,-833,1798,244,-114,837,1232,170,275,348,3238,427,-106,-663,-560,-1479,521,-197,-932,-2501,-1419,-231,-412,24],[1504269,3862119,6642,-2291,440,-220,332,-345,223,-470,29,-657,-269,-868,-20823,-26462,-879,-485,-849,-110,-694,183,-627,394,-601,668,-3930,5623,-367,706,-132,785,80,824,467,1133,4213,8614,1566,3245,511,983,432,789,498,666,2825,3547,3129,4009,461,493,476,424,716,280,713,124,605,-29,1255,-344],[1510103,3819601,-566,250,-782,587,-43,899,4484,5253,878,14,1728,-1386,202,-242,138,-225,43,-239,-85,-284,-4420,-3563],[1482315,3867105,-162,155,2232,2600,985,946,820,645,1532,976,98,-125],[1497144,3895702,-492,-22,-411,72,-440,247,-576,583,-2906,3073,-44,1001,91,586,168,472,342,438,613,464,867,538,528,196,492,6,457,-168,439,-262,794,-778,1852,-1878,324,-435,182,-432,70,-494,-57,-475,-232,-487,-889,-1586,-276,-296,-449,-245],[1531446,3840032,-110,50,-59,255,-175,1466,48,140,156,154,6070,801,2467,348,300,-33,-1027,-1802,-1504,-184,-3377,-486,-18,125,-1876,-270,62,-431],[1569505,3942180,-214,401,-1029,5719,146,155,2740,469,1142,-22,330,-166,341,-403,196,-544,216,-1099,386,-2119,8,-397,-88,-427,-260,-328,-1795,-1662,-417,-198,-541,-69,-442,88,-392,278],[1580459,3947242,-390,643,-133,722,36,782,267,630,3089,4234,2830,-31,-94,-2382,-3810,-4830,-492,-196,-508,-32,-420,157]],
  LSMI: [[-1836980,-776863,897,-398,852,-271,855,-81,1872,-69,6091,-200,3465,-88,925,-45,853,-431,763,-730,503,-263,16384,-643,1048,11,213,-499,2818,2649,490,-288,849,-1122,-421,-341,-6,-304,-177,-248,-3105,-2531,800,-982,-83,-69,1818,-2208,70,58,920,-1115,2999,2467,517,136,256,127,3670,-4279,590,370,5268,4418,-225,624,824,745,1944,1993,603,798,259,217,427,-72,2694,-1831,264,410,1041,-642,994,1611,196,-122,559,926,-186,119,3037,4924,599,-411,471,836,644,1273,302,710,-497,349,786,1174,343,202,-138,105,3051,4559,-3571,2390,1159,1412,3034,3305,3065,3257,467,-438,408,326,870,-1191,746,546,837,-1145,2558,1869,-350,479,1003,733,-1443,1975,805,336,788,-1072,1137,835,527,-732,808,582,385,-535,9147,6583,-139,194,657,496,-317,863,1645,1301,549,175,-441,249,-2067,1309,-1316,754,189,240,3333,5699,3416,5758,4813,8190,-3844,2251,-2448,-4174,-494,-85,-1786,1194,-902,938,-501,328,-432,-858,-494,116,-839,-76,-770,-249,-498,-557,-818,-1228,-831,-1344,-304,-934,31,-490,100,-415,449,-506,1546,-1065,1100,-589,1423,-783,-740,-493,-909,-236,-810,0,-726,205,-832,477,-374,357,-627,1171,-768,1301,-710,998,-822,969,-1306,1422,-741,1015,-376,1087,-107,970,97,919,237,710,591,1004,4251,5439,15812,20163,1042,1312,518,498,544,195,572,68,538,-90,457,-183,3219,-2556,2048,-1596,1372,-1250,2380,-2420,339,-406,2053,1849,-454,320,-1324,-1133,-1225,1342,-1432,1426,-1295,1136,-1984,1611,-2298,1792,-828,683,-401,548,-196,527,27,603,137,489,279,471,7328,9331,536,608,466,292,590,132,460,-10,537,-169,2381,-1587,1384,-662,1419,-473,1643,-366,1119,-237,281,-40,178,971,-267,58,-1703,272,-1200,309,-1182,452,-1054,466,-1770,1178,-517,359,-353,594,-177,671,28,251,476,-378,513,646,-705,560,2373,3090,3322,4219,2183,2814,504,609,355,279,464,181,487,27,528,-52,442,-157,479,-348,372,-473,198,-682,118,-1471,-1967,-172,-379,-4817,1008,-209,375,-1239,1666,151,600,-125,227,1144,-296,-55,-1544,1263,-1059,265,227,2750,2952,241,356,1168,292,793,-2294,1983,-734,601,-353,626,-145,686,58,507,249,582,392,564,2979,3734,2654,3344,1362,1465,1565,1255,968,790,683,828,446,848,254,821,116,1061,-16,794,-83,605,598,2924,2125,2307,-704,6150,41,328,842,1757,746,1604,1130,120,-33,292,2252,261,-98,849,-129,-15,-1195,10316,-989,-114,-48,416,-1084,-126,-83,862,1210,140,-866,2995,-1292,-150,-138,1041,-48,2118,12,793,1150,664,-619,1100,-951,1717,-102,2572,541,333,662,-521,901,1392,500,1886,-1498,549,-1180,-1631,-226,-4,-85,2869,210,86,374,505,2971,2224,-1336,1696,-2102,-1708,-883,-627,102,-2828,147,-4622,128,-4721,132,-3952,-814,-75,-206,-2237,-2934,-100,69,-2096,121,4,69,-4466,319,-10303,44,-1237,48,-2151,-162,-203,-273,-122,-5072,-630,-893,809,-692,-769,-292,-303,-3230,-379,-4284,-465,-8082,-940,-778,165,-347,208,-281,247,-431,665,-157,638,-124,2155,-63,1456,-258,4245,-285,4940,918,1731,-2282,-100,413,-1546,276,-4754,334,-5952,76,-1140,34,-1482,-56,-697,-307,-544,-366,-377,-277,-183,-387,-161,-2610,-329,-4560,-523,-5835,-710,-11285,-1321,-10651,-1333,-1079,0,-670,394,-389,-84,656,-2140,52,-1367,-49,-943,998,170,2461,290,4709,521,6661,805,3055,377,1974,258,739,-58,760,-120,1014,-63,1146,147,2546,309,3776,433,4878,538,7404,911,997,108,1053,-106,615,-203,549,-296,610,-488,2579,-2782,808,-905,443,-881,206,-814,48,-795,-145,-886,-350,-850,-302,-528,-23402,-21853,-9380,-8782,-22301,-20780,-14152,-13275,-924,-897,-1276,-1170,-1100,-1042,-514,-275,-478,-102,-505,137,-391,294,-342,387,-182,417,9,444,738,3317,290,1263,209,985,1571,7159,280,487,355,326,400,167,302,26,365,-83,815,-214,1287,-197,366,1500,183,1200,795,3432,-1496,334,-859,259,-487,194,-372,436,-227,560,-71,430,81,887,127,1569,91,2205,87,5966,53,7475,108,7855,-253,2584,2056,346,1061,207,-551,3967,-82,527,-451,231,-303,32,-798,-195,-2235,-1345,-331,231,-283,164,-1119,2123,-570,11,285,362,-374,326,-504,269,-685,216,-835,38,-727,-173,-402,-320,-429,-577,-257,-597,10,-709,100,-533,195,-626,332,-467,724,-484,1160,1479,1372,-664,1070,-629,454,-343,113,-189,513,-935,188,-241,176,-718,130,-921,-503,396,-647,267,-781,159,-618,-32,-627,-131,-727,-325,-424,-407,-225,-580,27,-697,200,-766,316,-587,427,-548,436,-394,536,615,1230,-1172,-694,-3745,-910,169,-520,-2795,633,-118,35,189,782,-69,1961,-1164,234,-361,-113,-11017,-155,-648,-343,-470,-370,-246,-349,7,-640,445,533,542,-372,454,-402,229,-579,173,-588,25,-627,-57,-473,-126,-532,-348,-321,-397,-276,-597,-100,-619,84,-666,195,-690,356,-648,203,-227,1302,1326,1626,-1617,730,-776,382,-754,205,-861,-65,-872,-723,-3684,-383,-1675,-355,-310,-383,-72,-713,289,313,639,-534,199,-586,170,-622,83,-476,13,-594,-64,-352,-101,-404,-235,-359,-367,-236,-389,-121,-479,-14,-465,82,-584,117,-406,278,-466,688,-887,425,-356,439,-289,913,1859,727,-429,309,-451,257,-656,34,-651,-203,-663,-634,-765,-982,-679,-1297,-546,-187,179,-72,366,72,412,417,1023,-1771,1162,-1288,-1752,1866,-1706,-546,-448,-643,-343,-528,-363,-516,-403,-924,-1013,-2894,-3435,-3248,-3697,-4652,-4876,-8378,-8643,-13286,-13641,-6628,-6853,-5493,-5621,-2139,-2228,-1389,-1319,-934,-1312,234,-243,-705,-1520,273,-217,33,-752,10,-1111,183,-1178,285,-816,476,-803,3948,-4268,997,-925],[-1832536,-776694,-1700,59,-586,75,-647,203,-785,397,-783,571,-496,581,-197,464,-147,622,15,746,222,773,359,517,2733,2549,4593,4253,233,-222,324,327,241,106,333,-6,457,-168,423,-246,312,-308,505,-931,2081,-3946,1941,-3769,149,-479,36,-572,-89,-490,-264,-503,-357,-374,-562,-338,-463,-133,-1079,5],[-1710196,-647315,-236,116,-4088,4383,-1244,1294,-198,401,72,427,450,372,683,325,639,178,2185,253,2015,214,1094,-403,611,-377,498,-502,448,-644,316,-847,75,-1033,-226,-996,-430,-864,-892,-951,-1439,-1321],[-1841658,-768514,-392,261,-357,420,-229,449,-99,589,107,601,258,995,497,1054,572,830,974,1107,1636,1651,4781,4936,690,384,480,181,667,50,523,-74,629,-282,375,-294,1772,-1876,201,-290,-21,-269,-179,-203,-7099,-6605,-3640,-3420,-529,-291,-527,-132,-586,27],[-1824193,-769802,-2236,4250,-1292,1456,-61,745,69,269,1262,1213,279,486,146,156,224,75,317,-22,283,-164,3947,-4237,323,-531,226,-591,48,-779,-322,-2585,-294,-423,-1715,-839,-207,-12,-252,116],[-1819470,-778711,-688,533,26,87,5884,-195,4616,-171,-576,-628,-4901,176],[-1818911,-777066,-520,201,-659,394,-384,306,1119,-44,738,3,849,48,575,212,348,474,321,646,13,1097,-54,891,-3,712,-1236,-6,10,461,111,326,176,283,338,215,398,56,442,-120,437,-374,2455,-2684,2440,-2603,121,-289,-35,-205,-116,-236,-193,-91,-524,-22,-3140,110,-3442,132],[-1822744,-772609,-26,270,163,235,386,215,1185,508,127,-17,89,-152,34,-595,-1439,-7,-58,-1370],[-1815552,-770211,-6546,6996,-697,903,-317,800,-157,892,-16,810,145,886,316,708,486,514,6112,5672,7958,7446,8749,8143,11498,10725,5467,5145,1936,1549,1125,724,909,526,519,255,2224,892,1915,518,1833,344,1796,123,1681,-49,1774,-210,2053,-501,2002,-690,1761,-860,1349,-821,486,-327,386,-500,322,-593,99,-621,-60,-602,-221,-726,-473,-657,-5090,-6433,-3165,-4023,-5847,-7503,-6985,-8861,-9282,-11800,-8794,-11222,-1189,-1500,-1084,-1058,-951,-712,-1220,-690,-895,-347,-1055,-328,-1019,-202,-1304,-85,-871,96,-757,237,-612,362,-562,487,-496,571],[-1829211,-755571,-576,567,-430,739,-221,877,63,745,335,898,359,469,3840,3971,21924,22565,5758,6204,4242,4995,892,950,774,604,443,331,474,322,3098,-1211,-423,-815,-471,-498,-643,-416,-510,-101,-1050,27,22,1163,-570,22,-537,-26,-529,-173,-728,-485,-360,-818,-67,-371,-47,-563,195,-527,373,-481,427,-198,598,-129,1172,-73,22,1137,604,-42,316,-42,347,-155,313,-244,247,-355,134,-447,6,-492,-527,-2561,-453,-1197,-726,-1398,-976,-1203,-1311,-1292,-7197,-6698,-9800,-9139,-13440,-12575,-1891,-1724,-499,-339,-735,-240,-827,-78,-743,157],[-1803435,-779331,-1081,-63,-3558,128,-204,275,-84,525,1427,-60,1064,42,987,155,909,189,719,239,717,145,811,63,682,-45,438,-145,-891,-915,-1023,-382],[-1800595,-789452,2308,-2803,2521,2076,-2309,2803],[-1702615,-638623,287,-231,205,-334,71,-412,-102,-448,-338,-363,-1535,-1385,-360,-139,-451,-57,-501,76,-445,221,-401,471,-228,494,-42,556,142,473,286,431,336,285,294,152,2400,270],[-1734989,-676123,24808,23110,726,621,514,275,526,101,444,-9,553,-138,517,-311,468,-454,322,-546,130,-638,-91,-617,-236,-694,-667,-812,-4919,-6283,-4365,-5612,-12717,-16160,-5701,-7300,-16529,-21069,-3974,-5095,-600,-639,-386,-247,-622,-178,-700,-49,-664,140,-785,412,-2108,1757,-1215,1166,-1050,1466,-702,1426,-448,1438,-243,1338,-65,1509,244,1932,743,2207,888,1570,926,1093,4902,4664],[-1792087,-785584,-342,340,-1632,1977,-3587,4436,-916,1217,-272,489,-75,391,-140,1107,270,820,1026,1281,4461,5658,11286,14395,15714,19990,2901,3668,768,1035,3220,4128,1335,1688,470,451,624,289,763,48,760,-94,630,-282,671,-569,1523,-1649,1438,-1886,847,-1334,686,-1411,375,-1134,272,-1450,140,-1765,-127,-1585,-350,-1628,-383,-913,-137,-356,-329,-507,-343,-740,-1306,-1799,-1754,-2013,-2887,-3101,-6539,-7156,-4153,-4521,-2629,-2884,-1398,-1703,-1744,-2298,-1289,-1753,-1099,-1771,-1081,-1677,-204,83,-198,433,-227,544,-312,292,-409,167,-349,22,-334,-41,-371,-294,-276,-312,-118,-347,22,-476,183,-385,344,-277,520,-185,459,-40,221,-52,328,-293,-2016,-3198,-1706,-2791,-1369,-1814,-225,-139,-3474,-3290,-3047,-2778,-741,-541,-479,-133,-780,-96,-678,204],[-1776818,-771941,393,611,256,122,426,-104,403,-1325,186,-745,-1292,-2093,-729,455,1010,1637,-1112,686],[-1774550,-772565,-197,449,-495,1470,80,51,1829,-1224,-206,-226,-291,-264,-245,-345,-146,-140,-190,36],[-1772016,-710763,7009,6550,98,-113,-6,-317,-308,-1121,-229,-1154,-119,-1188,38,-1287,120,-1145,323,-1340,422,-1103,688,-1347,215,-370,75,-208,-53,-237,-130,-172,-225,-122,-270,-27,-631,172,-917,192,-1202,231,-1362,170,-1443,76,-1716,-109,-1385,-179,-923,-140,-460,25,-330,165,-310,371,-104,367,55,380,277,360],[-1789313,-651037,-497,64,1224,-2331,1487,-1829,1894,-1625,1400,-916,1363,-641,1282,-449,1495,-368,784,48,88,23,-123,476,-615,1427,-1018,255,-2087,899,-1811,1153,-1600,1567,-1018,1311,-1047,2097,-432,218],[-1786064,-676869,-46,275,62,603,796,4446,79,194,141,124,86,-154,253,-546,121,-452,9,-825,-33,-4364,-62,-116,-139,-82,-97,-19,-182,30,-497,302,-318,296],[-1706133,-649254,809,764,375,204,491,83,594,-51,460,-129,339,-258,323,-403,202,-467,17,-463,-75,-462,-180,-433,-1616,-2084,-160,-89,-279,-21,-274,164,-1956,2076,-101,253,-8,278,230,273],[-1702781,-646331,287,457,620,583,2034,1877,441,190,543,69,500,-129,392,-273,270,-389,163,-466,16,-529,-172,-632,-371,-733,-544,-743,-593,-518,-576,-372,-706,-264,-731,-170,-449,22,-460,155,-429,405,-254,481,-44,464]],
  LSML: [[6764208,-5019546,-1293,-465,-168,540,69,253,209,154,1678,570,-55,180,507,159,-474,1508,-498,-157,-982,3185,1143,378,-778,2355,-447,-147,-1114,3133,-174,-61,-167,470,-1004,-357,112,-314,-540,-192,-174,491,-991,-362,-254,5,-219,164,-497,1327,117,315,1087,375,662,348,32,-93,754,261,-594,1719,-608,-210,-2495,7224,295,109,-788,2221,-149,-53,-1421,4006,-1121,-397,-23,66,-1461,-524,-404,1126,144,1591,-357,830,1718,847,-751,1522,-550,1073,-222,449,-2018,-994,-244,464,-1330,-640,-864,-364,286,-768,26,-286,-119,-348,-177,-170,-799,-269,-301,21,-250,180,-172,162,-466,1279,-394,960,-822,1731,-689,1283,-755,1158,-726,951,-699,791,-779,746,-843,699,-1297,978,-901,617,-1140,3371,-3826,-1305,2591,-7480,5434,-15397,3000,-8736,2878,-8230,3177,-9163,2705,-7619,3203,-9216,3375,-9801,2980,-8418,3889,2653,-102,447,515,386,487,514,636,876,317,787,243,1011,112,887,-43,1001,-246,1195,-432,1405,-1353,3820,-1340,3629,-300,895,-54,446,64,318,186,296,1170,1373,319,89,1548,-4364,-390,-175,-63,-527,542,-1482,692,-310,884,300,331,702,-531,1482,-333,292,-479,-160,-860,2363,1171,451,670,235,300,174,258,196,137,222,104,458,-7,445,-136,336,-311,323,-535,233,-506,89,-414,-39,-903,2462,-404,1246,988,412,24,-68,523,191,-640,1753,296,101,-838,1762,-1183,-405,-286,-42,-221,68,-139,178,-148,396,2588,931,-2302,6399],[6753331,-5009799,1494,-4197,1655,-4588,949,-2527,237,-877,-11,-556,-170,-552,-326,-438,-497,-259,-559,-164,-539,11,-568,186,-486,311,-319,351,-3152,9077,-4100,11668,-7854,22454,69,606,163,235,337,184,303,73,317,-22,251,-148,993,-1115,650,-854,833,-1223,581,-1074,351,-706,547,-1249,755,-1935,1590,-4602,4017,-11079],[6754754,-5009638,-356,99,-273,217,-220,269,-361,1092,-964,2730,-2195,5995,-764,2185,-21,265,60,329,177,301,255,180,1053,389,840,-2318,1067,-2865,2520,-6974,-549,-197,515,-1436,-134,-116,-306,-113],[6759230,-5026320,7280,-20174,251,-973,84,-542,-16,-825,-145,-885,-256,-884,-330,-628,-501,-466,-336,-168,-461,-39,-393,198,-258,255,-527,1423,-1965,5753,-1909,5323,-4308,12433,48,352,87,395,198,393,357,390,386,262,528,196,540,5,521,-137,517,-344,307,-530],[6757336,-5008804,-237,23,-144,104,-127,254,-338,959,-9,225,137,222,294,153,238,35,198,-44,155,-201,387,-1146,-18,-225,-69,-130,-161,-129],[6746739,-4989019,-34,278,72,303,190,248,201,128,401,190,305,47,290,-45,209,-137,166,-294,1153,-3197,72,-359,-45,-303,-137,-235,-188,-142,-480,-179,-182,-61,-243,-20,-262,98,-169,189,-203,401],[6739758,-4976139,505,70,550,361,283,430,-214,495,-707,1979,-58,407,-709,-139,-187,-63,-400,1383,-1302,-376,595,-2063,464,135,73,-642,96,-454,230,-719,364,-534],[6742578,-4975154,-345,-176,2116,-4148,346,177,38,-74,1194,609,-2188,4288,-1194,-610],[6746060,-4984067,357,-964,1297,479,-142,384,104,38,-670,1810,-1266,-468,98,-266,-134,-50],[6748128,-4977283,-1641,-874,931,-1750,1642,874]],
  LSMM: [[74165,-8596,18726,-2365,211,-34,207,-52,200,-71,191,-88,182,-106,170,-124,157,-140,188,-214,152,-233,116,-249,77,-259,38,-266,-2,-269,-45,-269,-698,-2921,-110,-375,-151,-333,-192,-297,-234,-265,-274,-238,-316,-214,-356,-195,-219,-97,-224,-80,-231,-60,-234,-41,-237,-21,-238,3,-239,24,-6184,783,535,4263,17,48,28,44,36,36,42,29,49,20,52,11,55,-1,449,-57,60,429,-1685,213,-50,-431,449,-56,53,-13,48,-23,41,-31,33,-39,24,-44,15,-48,3,-52,-542,-4262,-10981,1387,-183,31,-175,49,-165,67,-150,86,-132,104,-109,123,-84,142,-82,200,-31,129,-6,124,202,1726,527,4217,14,50,43,98,62,95,76,92,129,118,152,87,170,60,184,36,195,14],[-70405,13735,-9896,1251,519,4067,228,-29,329,2592,-894,113,-328,-2592,228,-29,-520,-4067,-11507,1450,-3115,375,185,1463,27,189,19,70,34,62,45,53,55,42,62,30,68,16,72,0,342,-42,51,395,-1603,202,-50,-394,340,-45,68,-18,60,-32,51,-44,39,-55,28,-62,12,-68,-3,-72,-214,-1651,-6268,789,-1539,188,-1548,1826,146,1145,-306,38,-174,-1369,-530,65,-178,-1384,-18734,2367,-500,-3921,18737,-2367,-171,-1382,529,-68,-171,-1369,305,-39,144,1145,1952,1385,1071,-134,103,-22,91,-36,79,-49,62,-58,44,-66,24,-71,0,-75,-1424,-11187,-68,-494,-1437,193,36,292,-860,104,-11,-93,-228,20,-154,-1254,809,-106,50,438,730,-95,-268,-1968,22,-322,136,-249,292,-334,270,-227,317,-109,2837,-354,272,113,318,201,289,300,164,339,11,81,46,-6,310,2429,1673,-167,161,1219,43,204,62,181,98,145,81,83,91,71,101,57,108,42,115,28,118,13,104,0,334,-47,354,-72,45897,-5797,253,-45,327,-77,348,-105,388,-139,258,-105,234,-110,216,-114,397,-239,383,-249,58871,-44115,41292,-30692,665,-399,769,-372,967,-328,1262,-266,1656,-184,2149,-83,2740,39,2396,-5506,3775,1600,1326,-2759,5382,2514,-979,2009,3850,1803,30,26,47,65,38,120,-12,146,-54,348,-10,174,9,40,44,68,32,30,78,48,5879,2289,116,23,138,-27,151,-58,291,-214,152,-60,139,-33,119,14,3352,1500,586,137,499,-17,428,-145,371,-248,328,-326,299,-376,284,-403,1289,512,-459,695,-407,502,-350,358,-523,477,-166,216,-98,268,-102,616,15,497,98,441,194,396,297,360,895,720,67,-61,706,779,-7783,7127,-143,152,-115,170,-88,185,-58,197,-28,204,1,208,33,209,2886,12789,2865,11612,1452,-155,-649,-3307,699,-43,492,-91,-259,-1406,746,-149,277,1509,562,-108,25,129,760,-47,886,5074,5864,-758,535,-274,259,-114,262,-99,270,-82,284,-66,303,-51,4145,-583,3225,-144,570,36,177,21,197,40,191,58,185,75,176,92,168,107,157,123,147,138,75,104,73,142,130,334,114,375,370,3029,901,7141,-8969,1133,-293,713,-210,26,95,822,-1279,154,-93,-814,-246,31,-461,-618,-6980,884,46,377,-1334,175,194,1608,-1139,151,2465,10609,60,393,1981,-252,1549,-1811,-144,-1144,305,-38,171,1370,526,-64,177,1392,18357,-2319,508,3924,-12909,1631,-3657,4696,-80,95,-176,162,-196,128,-105,51,-225,77,-120,25,-2675,366,34,294,-965,124,-218,-1692,-29,-121,-88,-234,-119,-232,-80,-105,-108,-101,-126,-80,-168,-75,-518,-206,-565,-252,-1746,-691,-1440,-550,-27704,3500,-5304,1269,-662,85,119,929,199,-25,47,376,288,-36,131,1038,-486,61,-53,-420,-420,53,-244,-1923,-3736,-124,-4276,530,-65126,8243,-46398,5861,-3592,1060,244,1924,-421,54,52,419,-487,62,-134,-1037,285,-36,-49,-376,196,-25,-116,-929,-659,84],[-65168,6493,419,-53,242,1918,3741,106,5848,-740,231,-51,112,-35,217,-91,343,-201,275,-196,200,-173,169,-170,141,-173,112,-184,83,-202,57,-226,29,-260,5,-211,-7,-228,-41,-496,-103,-801,-79,-756,-92,-738,-114,-700,-70,-330,-76,-251,-112,-249,-144,-236,-172,-212,-200,-178,-222,-132,-243,-77,-288,-61,-187,-32,-258,-18,-158,2,-316,23,-40482,5113,-1236,128,-577,68,-537,74,-484,81,-417,91,-336,102,-422,192,-365,237,-311,281,-263,321,-219,358,-179,391,-145,422,-43,183,-14,194,3,205,41,432,66,449,132,521,74,254,82,244,95,232,111,217,128,200,293,364,321,336,349,305,372,274,394,239,414,203,430,166,160,41,189,31,217,21,497,18,555,-4,26026,-3287,5316,-1280,663,-85,-117,-926,-198,25,-47,-375,-286,36,-131,-1038,486,-61],[-48188,6860,96016,-12133,129,-35,123,-50,116,-62,106,-76,95,-90,83,-102,67,-100,58,-104,49,-107,37,-110,24,-115,8,-119,-7,-125,-690,-5412,-31,-198,-41,-171,-56,-146,-74,-124,-98,-104,-125,-87,-158,-72,-110,-37,-227,-47,-232,-15,-235,16,-95279,12037,-256,43,-250,65,-122,43,-235,108,-572,330,-324,223,-138,113,-118,114,-221,252,-203,266,-186,278,-168,289,-149,300,-129,309,-109,317,-52,204,-34,214,-21,223,-10,230,10,713,30,426,52,413,41,198,54,189,71,180,122,233,141,209,158,189,176,171,194,157,209,147,226,140,187,94,359,140,278,93,199,55,202,37,206,21,207,8,209,-5],[71308,-8225,158,-28,153,-46,142,-63,131,-81,115,-97,99,-114,105,-184,55,-162,12,-105,-2,-52,-763,-6000,-43,-119,-66,-118,-85,-116,-104,-110,-118,-91,-131,-71,-142,-51,-149,-32,-155,-10,-157,10,-16860,2133,-84,25,-39,31,-20,37,944,7483,31,30,22,10,89,12,578,-75,3593,-1035,-241,-1919,420,-52,-53,-420,486,-61,131,1038,-287,36,47,375,-199,25,116,926,663,-84,5459,-99],[100881,-6529,168,1371,-301,38,-136,-1147,-1930,-1386,-1946,245,146,695,81,202,148,194,216,153,269,121,515,145,264,87,247,120,178,136,150,170,125,171,95,189,55,133,41,136,32,141,23,142,97,853,2428,-310,235,-58,111,-41,106,-50,198,-125,92,-76,171,-176,3212,-4122,-4687,592,171,1384],[50298,-5872,95,24,-192,-1523,373,-47,222,1751,-376,47,5,37,2994,-379,61,-21,34,-47,4,-19,-947,-7489,-20,-33,-55,-28,-45,-1,-2352,297,-132,21,-127,34,-121,45,-111,59,-100,71,-85,86,-68,101,-43,86,-70,177,-38,184,-4,96,7,98,757,5954,21,94,37,86,51,78,65,67,75,54],[-40984,-7788,2020,938,312,2457,53535,-6768,178,-41,155,-83,127,-117,95,-144,58,-164,16,-177,-31,-184,-2727,-9126,-40,-191,-14,-192,12,-192,36,-188,62,-182,87,-174,110,-162,499,-634,508,-622,515,-615,1041,-1211,1047,-1200,-189,-1261,-87,-492,-222,39,-405,-2257,299,-54,-20,-135,3446,-436,133,1089,1229,19,-12,1150,-1076,-17,494,4051,-4647,586,-1838,2185,-116,171,-91,183,-66,191,-40,198,-15,202,13,203,40,201,1779,5932,97,208,137,173,169,135,194,93,208,46,216,-4,214,-58,3817,-1551,169,-93,154,-114,70,-64,633,-698,558,-559,54,-79,42,-86,29,-91,15,-94,2,-96,-13,-95,-26,-92,-41,-85,-52,-78,-64,-69,-74,-58,-82,-46,-652,-235,538,-1495,84,32,22,-53,272,91,174,-456,254,-755,419,-353,832,-213,1121,398,538,559,256,565,10,570,-506,1254,-619,-266,-1095,1373,172,417,-516,193,172,436,340,-114,141,384,-346,100,-610,92,-222,21,-207,8,-845,-4,-5088,2033,-146,75,-123,101,-98,123,-70,140,-42,152,-11,160,23,161,309,1012,73,148,100,129,124,106,142,82,157,52,168,23,174,-12,29363,-3709,33,-19,22,-53,-1267,-10028,890,-30,-45,-443,2347,217,-39,-797,451,-24,-41,-816,2098,-100,-360,-2718,791,-99,708,5610,3509,-440,-366,-3024,-1131,148,-240,-1862,-6,0,-11,-129,-816,89,-99,-857,-528,58,-156,-1208,2204,-272,-202,-1635,5917,-1738,3240,-596,-71,-713,3842,-1135,125,313,71,138,55,86,169,200,205,159,234,118,256,78,273,37,282,-4,286,-44,1691,-403,-26,-219,1793,-223,-162,-1260,1814,-571,125,986,1269,-146,24,219,456,-50,369,-105,-461,-1612,1253,-355,41,148,5048,-1381,-115,-414,3420,-1020,126,433,580,-166,33,117,21,-6,190,751,388,1372,1036,-234,677,2542,1,46,-11,43,-189,304,-27,65,-11,71,110,1178,21,45,32,38,40,31,49,20,53,9,57,-4,480,-128,42,-26,35,-35,25,-42,15,-47,4,-50,-8,-53,-1621,-7233,-1190,-5372,-5430,-23508,-830,-3559,-382,-667,-435,-511,-481,-380,-516,-277,-544,-198,-561,-146,-570,-120,-3314,-92,-270,268,-6179,-157,-844,16,7,-329,-3726,-104,-2930,-17,-1935,46,-1510,155,-1171,246,-918,313,-751,355,-671,370,-40803,30344],[-42621,-3900,-307,-2442,-552,413,-275,223,-240,204,-167,170,-44,65,-80,255,-6,268,61,263,121,240,173,199,217,140,256,63,59,1,450,-20],[65304,-29995,267,2122,2220,-277,-439,-3520,-1774,225,-495,70,197,1383],[65418,-27854,-175,-1391,-1458,197,-230,-1620,-763,104,220,1630,-1628,216,-220,-1630,-731,94,230,1639,-1618,228,-230,-1650,-743,102,210,1621,-2580,338,155,1218,2611,-218],[51146,-25245,-55,-416,-367,16,18,363],[52194,-23087,890,7037,37,34,56,21,106,-3,14800,-1873,186,-51,179,-71,451,-250,340,-209,157,-106,282,-213,155,-143,140,-156,124,-167,109,-177,92,-186,75,-194,58,-200,32,-154,19,-154,-2,-154,-24,-138,-49,-154,-40,-80,-55,-68,-68,-55,-78,-41,-86,-26,-92,-10,-96,8,-2178,303,-58,-465,1506,-190,-164,-1276,1303,-175,-44,-152,-459,-3620,-1791,226,-151,-1238,-3187,406,-27,6,-43,28,-27,45,-5,55,62,481,347,-46,146,1088,-1635,219,155,1150,-420,60,40,301,-1086,146,-30,-200,-2531,340,-174,-1255,-267,35,-8,-57,-495,67,-814,151,3,26,-316,33,-753,140,-3982,476,81,751],[52266,-15946,-605,-4806,-5,-20,-24,-31,-38,-11,-20,2,-20,9,-134,115,-29,50,-18,85,587,4653,26,56,34,21,41,1,152,-31,19,-13,26,-36],[50168,-21520,83,24,54,-1,780,-98,136,-33,120,-60,103,-85,81,-104,57,-119,30,-132,-1,-139,-257,-2054,-1015,98,-496,61],[63686,-27074,-4518,568,84,640,4610,-617,-69,-515,-31,-45,-47,-26],[72893,-23913,-196,176,-34,52,-13,36,-15,132,217,1679,1678,-212,61,464,-2181,248,-98,17,-90,36,-82,51,-72,66,-60,79,-47,88,-41,133,-37,199,-3,71,16,142,42,139,61,134,151,246,84,97,319,317,239,175,258,156,270,141,276,129,154,61,403,123,91,20,184,24,94,3,186,-11,11000,-1392,141,-30,126,-61,106,-89,84,-111,58,-130,29,-143,-3,-151,-159,-1250,-957,121,-289,-2296,-753,97,-75,-594,1707,-216,-51,-401,-28,-114,-49,-101,-69,-86,-84,-69,-96,-48,-106,-25,-112,0,-11194,1440,-253,50,-234,76,-211,95,-186,107],[82320,-72939,1738,7197,94,236,149,183,189,128,213,70,223,7,218,-60,197,-128,5260,-4767,155,-452,77,-352,12,-269,-40,-203,-80,-153,-105,-120,-119,-104,-6607,-2696,-467,-104,-371,-4,-287,84,-219,156,-162,215,-119,261,-90,291],[93971,-25880,-30,170,30,192,61,141,71,129,107,99,133,60,151,9,18585,-2351,134,-33,119,-61,102,-85,80,-105,56,-120,28,-132,-2,-139,-82,-640,-40,-135,-76,-120,-98,-101,-109,-81,-105,-59,-90,-35,-63,-9,-17085,2159,-234,43,-225,68,-217,92,-206,114,-196,136,-184,156],[89444,-34825,358,-45,-139,-786,-16,-51,-27,-45,-35,-37,-42,-28,-47,-19,-51,-8,-53,4,-724,170,-54,27,-46,35,-39,43,-28,48,-17,53,-5,57,9,331,6,43,16,38,55,60,76,29,42,0,741,-93],[90101,-33740,-510,65,153,1195,94,-14,137,-62,113,-90,88,-111,59,-128,27,-138,-49,-287],[89151,-22447,159,1251,36,148,68,131,94,110,117,86,134,58,146,27,155,-7,297,-37,290,-88,378,-218,411,-332,387,-413,310,-479,181,-518,-13,-554,-34,-98,-52,-86,-67,-73,-80,-57,-91,-39,-98,-19,-103,2,-1733,222,109,857],[89911,-24872,-50,6,120,946,1021,-127,-249,-1723,-30,-131,-83,-111,-125,-91,-160,-71,-190,-50,-214,-30,-231,-10,-559,-44,-112,29,-99,52,-84,72,-67,89,-46,101,-23,112,2,118,53,401,1051,-132],[102385,-34102,116,928,23,92,42,82,58,69,73,54,84,38,92,19,97,-2,9132,-1154,190,-48,168,-90,143,-126,111,-156,76,-180,35,-197,-8,-209,-255,-1730,-63,-343,-58,-209,-75,-187,-68,-123,-80,-114,-92,-105,-102,-95,-113,-84,-123,-74,-132,-63,-129,-46,-268,-59,-196,-25,-173,-12,-356,-6,-3033,53,-4089,501,-226,19,-224,37,-218,56,-209,75,-197,97,-182,119,-162,143,-65,80,-54,96,-45,110,-68,253,-34,212,113,885,1029,-98,89,959,-622,60],[94422,-31648,-144,-1149,-1084,139,-310,-2344,-1596,176,425,1823,140,381,215,333,280,279,332,218,373,148,403,74,423,-10],[78211,-37069,-20,73,-3,78,218,1642,15,77,32,69,45,60,57,47,66,35,73,19,79,3,3283,-457,77,-16,69,-32,60,-45,48,-57,34,-67,20,-73,2,-79,-158,-1651,-15,-77,-32,-69,-45,-59,-57,-48,-66,-35,-74,-19,-78,-3,-3343,466,-77,16,-69,32,-59,45,-48,58],[71460,-29060,50,404,6576,-831,70,-12,62,-27,54,-39,42,-50,29,-58,16,-63,0,-68,-10,-78,-1070,40,-259,-56,-236,-112,-205,-161,-167,-204,-120,-241,-65,-270,-76,-616,-4099,1468,-463,520,-46,68,-37,72,-27,76,-17,78,-6,80],[58107,-26641,-268,35,-51,13,-46,24,-39,33,-31,40,-24,58,10,27,173,1585,485,-50,51,-18,46,-28,37,-36,30,-43,19,-49,10,-52,-163,-1386,-22,-47,-31,-40,-39,-32,-45,-22,-49,-12],[99219,-69396,-303,1385,-2995,-642,303,-1396]],
  LSMP: [[-9093041,1259993,10971,-9997,1656,1797,-21517,19590,695,736,1725,3776,17929,15103,8550,-10267,1551,-1518,-1218,-1243,2181,-1981,416,466,7812,-7141,1963,2127,-7861,7160,48,54,-2130,1906,-203,-205,-1224,1134,-8716,10485,44477,37229,1336,288,1175,-422,2824,-3386,104,-680,-194,-651,-2787,-2570,1728,-2023,-145,-123,106,-126,-51,-43,86,-100,-1801,-1554,1830,-2122,1853,1599,62,-71,7488,6398,-34,41,773,667,288,-358,6171,5178,805,342,9443,149,25,2858,253,563,747,542,27912,315,3221,-2965,422,-975,-29,-904,-355,-960,-328,-365,-3417,3136,-4171,-4545,3425,-3144,131,142,3394,-3109,-12296,-14562,-1533,1300,-1276,-1537,1505,-1315,-1890,-2241,-1550,1292,-1247,-1492,1520,-1311,-14102,-16603,-553,-325,-1064,77,-1696,1393,-771,-909,-1939,1634,-2736,-3247,1927,-1624,-399,-471,3501,-2971,3919,4687,-31,548,1136,1449,23842,28069,2843,-2369,10272,12263,-22,714,2896,66,46,-2018,1385,32,-87,3798,-364,-9,-194,8452,-758,-17,-17,712,-3241,-74,-33,1066,3383,87,-70,2739,-3396,-87,-76,2482,-967,-23,-44,2020,2741,26295,-910,28698,-838,2277,-4133,5256,-2036,5933,1491,636,840,-259,692,292,396,805,-300,841,-13,1457,1800,809,2525,1792,34414,30425,650,663,247,445,154,408,156,538,196,1227,-556,1535,-1239,1421,-4805,4951,-1365,-1404,-564,-47,-1611,-1549,36,-37,-2883,-2741,4117,-4331,1404,1335,1388,1354,1718,1487,758,372,785,-74,1151,-1078,591,-951,111,-952,-171,-888,-616,-914,-35738,-31504,-1529,-984,-4290,-1720,-537,63,-624,498,66,1182,534,855,6445,6029,-140,932,-1770,1805,-455,481,1504,1426,-1959,2068,-81,-49,-10005,-9408,450,-474,-891,-844,1908,-2013,-11183,-9452,-883,-342,-949,93,-750,532,-1732,1944,-737,1269,-2051,5851,313,581,1015,361,1197,-500,448,158,-84,261,1815,574,31,-98,967,305,-827,2620,-967,-306,37,-117,-1827,-577,-232,723,-638,-194,-551,-1471,-880,-308,-558,257,-5363,16134,-1218,1033,-4118,1301,-1980,-749,-923,-2918,606,-203,-947,-3055,4395,-1364,918,2961,810,-270,463,1227,432,198,479,149,866,-36,7243,-22236,3330,-4788,-42,-1066,-458,-740,-926,-720,-829,-34,-556,-2,-504,-43,-345,-46,-413,-164,-374,-191,-19679,-15946,-509,600,-1454,-1328,-665,-430,-1225,1630,-8978,-6746,-374,497,-3403,-2558,1972,-2624,2094,1573,280,-354,-7693,-6443,-1433,-875,-722,1079,2334,1753,-1401,1864,832,625,-1243,1654,-7266,-5459,141,-187,-645,-586,-1,-528,-687,-516,644,-856,-40,-1172,-1410,80,-40,-690,-1442,83,-538,-9451,1174,-67,-31,-783,488,-55,1410,-55,-140,-2076,466,-545,14,-1024,-12930,-13136,-1111,25,-737,456,-879,1725,275,147,-465,932,1430,1197,-1349,1609,-1298,-1089,1081,-1289,-3185,-1636,612,-1265,2024,971,982,-1824,1411,-1112,-1596,-1568,-3239,-548,-6408,-6536,-466,-71,-1808,-1816,-98,-471,-1521,-1509,-18379,17634,-119,636,333,643,1043,297,517,193,-1044,5915,-4367,-695,844,-5447,7968,-7663,617,-558,12162,-11733,472,-1292,-358,-1059,-2240,-2268,-6532,-5789,-110242,-92317,-3774,461,-664,-119,-10237,-8529,-17978,19462,-207,777,141,697,1883,1954,-4250,4466,-3285,-3149,28595,-30834,257,-521,-135,-590,-14095,-11809,2511,-3037,26372,22093,1623,185,1316,-561,4774,-5756,679,-1847,359,-3298,4466,563,-714,6017,-1261,-169,-521,182,-416,677,302,834,13394,11198,723,96,297,-148,2522,1776,2978,-3212,3550,2503,-494,574,-715,-582,-282,324,-1960,-1579,-2250,2484,46954,39372,4728,-5624,2063,1679,1454,1211,-4243,4874,-1819,-2004,-670,34,-260,515,415,722,4869,4013,4076,829],[-9102136,1292441,-33087,-27722,-1783,-357,-971,356,-700,664,-407,914,-40,802,751,1525,47278,39610,2430,1259,1010,-60,730,-384,730,-1169,55,-851,-398,-1083,-336,-570,-222,-333],[-9200232,1210252,-1454,-1218,-1399,-348,-1460,507,-599,623,-327,837,115,1487,609,828,5175,4375,18292,15324,415,211,714,-81,1751,-1286,1433,-1766],[-9150154,1252191,-22932,-19247,-1365,-642,-1509,-37,-1113,671,-430,992,30,1012,459,1012,2852,2731,32697,27361,479,135,556,-265,2521,-3033,-15,-425],[-9080640,1310450,-1505,-1261,-783,-340,-754,7,-744,479,-467,683,-215,879,214,1102,1112,1517,36036,36310,1348,-1356,2205,2142,4150,-4958,29,-1166],[-9112349,1278737,26585,22273,2197,827,1182,66,1383,-327,1211,-974,747,-1645,-78,-1398,-630,-1518,-1343,-1643,-32499,-27203,-1414,-212,-1250,464,-2483,2910,-379,1047,-13,830,314,780,562,774],[-9002296,1389203,10725,8944,713,177,717,-120,644,-638,2250,-6586,-134,-399,-3946,-3297,-177,-2153,-5487,-4597,-256,70,-211,47,-346,144,-250,185,-3497,4167,-1750,-1506,2353,-2988,213,-318,163,-363,88,-362,58,-276,4,-297,-27,-317,-87,-630,-79,-360,-84,-304,-11676,-9781,-495,-106,-433,-39,-400,39,-261,41,-187,69,-183,83,-275,164,-274,177,-248,204,-232,214,-3606,4412,-177,1068,345,1130,408,566],[-9123989,1268986,1460,1223,899,175,779,-25,1532,-951,2272,-2885,158,-1113,-497,-1370,-9546,-8041,-1679,-867,-979,119,-1050,542,-2230,2647,-372,948,-22,901,515,1358],[-9147089,1249632,11960,10020,5102,-6244,-33604,-28143,-1713,-1098,-1400,-422,-1432,-12,-1085,322,-1307,1187,-407,1180,-58,1653,443,1132,1075,1637],[-8998981,1350859,-18576,-15614,-993,-508,-749,-192,-8321,-91,-671,484,-32,514,408,484,25736,21523,1001,455,1487,-351,2416,-2813,247,-941,-207,-1280,-317,-469],[-9181214,1211206,-1614,462,-2720,3405,298,577,3670,3087,590,2494,6583,5515,2321,-2795,1105,-823,1776,-826,379,-1039,-270,-535,-11023,-9181],[-8969661,1398279,1005,-18,887,-323,814,-1382,906,-25177,-53,-545,-649,-892,-666,-197,-1014,273,-12402,14868,-976,1701,161,1227,135,411,300,375],[-9030658,1347177,21801,18264,1382,265,959,-201,525,-304,2198,-2557,517,-681,273,-1011,-292,-1321,-542,-575,-25531,-21373,-688,-374,-1404,-24,-949,710,-1229,1438,-969,1374,-483,1661,72,1056],[-8987312,1401524,350,518,8296,6910,1435,489,1824,-173,1648,-994,698,-1049,1321,-3807,-169,-1869,-11993,-10049,-632,136,-433,622,-2621,7662],[-9042054,1368506,2371,1781,639,-1027,-4291,-2682,96,1037],[-9056422,1325592,18241,15282,817,-195,659,-386,1465,-1776,617,-1330,175,-2003,-281,-1102,-1593,-2168,-35999,-30089,-1743,-837,-1636,-297,-848,97,-1474,809,-808,1106,-354,1307,314,1694,1166,2059],[-9004687,1343641,1746,-2073,527,-863,-252,-777,-5759,-4797,-1398,-498,-1683,-50,-2638,-11,-778,520,-116,528,290,722,8904,7434,603,114],[-9040218,1356994,2112,2145,15064,12520,1443,190,953,-363,3988,-4618,170,-311,85,-372,72,-372,35,-265,-6,-304,-46,-290,-83,-286,-101,-272,-155,-364,-20194,-16919,-905,144,-4610,5479,208,1382,914,1803],[-9000865,1372137,15770,13212,424,167,1380,39,1186,-665,8151,-9811,360,-943,-127,-1595,-576,-966,-17831,-15042,-1695,-944,-1090,-20,-1023,481,-8935,10679,-527,904,232,901],[-9027786,1326921,-794,134,-645,454,-1942,2365,-324,561,-37,776,287,769,792,738,7572,-668,498,-434,-456,-741],[-9005618,1335696,198,586,20478,17162,14830,12382,1372,277,1268,-708,464,-1513,58,-2902,-1967,-19100,-628,-4108,-966,-1526,-1405,-918,-2689,-409,-30119,-271,-655,370],[-8989979,1352636,-1232,1459,1310,1113,1224,-1463],[-8988660,1354998,-1181,1392,59,864,17178,14371,1107,157,1016,-735,647,-1275,123,-1211,-520,-1335,-15323,-12974,-907,-680,-1019,34],[-8973298,1411792,1,79,442,958,1439,689,-11,-580,-409,-478,-130,-578,-1331,-565,-10,427]],
  LSPA: [[7165764,9199308,-158,-2804,1429,-80,158,2804],[7171214,9200078,5950,-350,-4,-62,1085,-63,86,1464,-1084,64,-4,-54,-7933,466,-79,-1349],[7151657,9210267,-20595,1337,-196,-3845,19854,-1228,30036,-1947,20209,-1354,316,3961,-40262,2468]],
  LSPD: [[-4575610,7812231,-559,-1708,1319,-431,559,1708],[-4574592,7808132,2110,-715,166,491,900,-305,442,1305,-3009,1020],[-4582439,7816958,29104,-11206,1061,2756,-38489,14768,-771,-2816]],
  LSPF: [[3227089,10499394,479,-1443,17245,6830,3385,1368,1236,-2948,1262,432,2632,1429,826,26,5587,2152,1447,416,3792,1257,1383,396,1025,466,1305,714,-352,479,-490,867,-948,1812,8533,3440,8766,3491,-441,1609,-1103,2750,-11377,-4481,-10480,-4235,-23534,-9433,-11136,-4507]],
  LSPG: [[1092995,1798204,630,-316,631,1141,102,77,133,40,201,1,185,-40,3755,-1927,156,-125,126,-131,87,-161,59,-228,77,-357,-4659,-9241,3520,-1792,4043,8071,3548,6932,3517,6966,3565,6932,4237,8334,7946,-3835,57,-727,855,-411,-322,-592,772,-367,672,-238,555,118,651,352,358,723,90,742,-184,620,-512,530,-992,455,-319,-633,-880,384,-508,-415,-7928,3900,2567,4990,10648,20879,8532,16433,-3570,1779,-13312,-26034,-3605,1952,286,566,-1250,750,-678,-1151,423,-257,-328,-538,879,-494,312,539,3624,-2027,-3454,-6778,-2503,-4861,-4552,2454,-73,712,-668,335,394,575,-926,577,-594,-9,-603,-383,-661,-1161,-78,-585,331,-602,861,-596,277,493,776,-440,616,350,4560,-2380,-2313,-4512,-1973,-3989,-1512,-2953,-4702,2852,94,650,-848,353,340,621,-823,463,-716,29,-574,-101,-375,-482,-453,-920,211,-680,523,-483,740,-571,-302,-200,-870,-30,-409,-603,656,-379,-545,-902,837,-506,637,1054,-573,347,826,1028,579,362,741,362,4701,-2861,-1795,-3506,-1707,-3254,-2615,-5094,-1312,-2623,-352,-70,-5014,2937,242,518,-1317,750,240,555,-1106,312,-631,47,-771,-1203,-229,-734,502,-601,756,-620,267,467,1277,-696,350,545,5102,-2890,118,-447,-1156,-2311,-588,-275,-195,-40,-281,53,-229,88,-5138,2670,103,192,-2027,1083,-1356,-2538,2027,-1083,80,151],[1094865,1802549,-1750,935,-652,-1220,1750,-935],[1103838,1818964,114,184,146,-79,-69,-86,-303,-199]],
  LSPH: [[5081727,8574413,-576,-1049,2780,-1524,1151,2099,-2780,1524],[5086381,8579305,-669,-1167,1355,-764,759,1345,-211,120,634,1123,-1243,702,-733,-1298],[5087143,8584661,-950,-2277,1044,-435,949,2278],[5085088,8557883,-11523,-42223,5981,-1632,19917,72895,-5995,1667]],
  LSPL: [[-2752079,4916994,118,-478,3981,3047,4737,3509,9024,6757,338,199,222,12,125,-114,526,-1471,-2400,-936,399,-1089,-111,-38,3090,-8800,2460,860,-173,496,869,297,-226,624,-621,1489,-1235,3326,-58,287,129,124,582,190,2095,-5951,2950,1950,-681,1941,-1612,-566,-1788,5074,-1522,-537,-43,122,-974,-298,-645,1902,-451,1263,-57,302,68,221,195,219,4833,3586,463,102,221,-37,171,-178,587,-1599,-450,-276,-583,202,-154,209,-1095,-740,632,-965,1801,1155,341,-32,340,117,25,-72,2110,2724,1025,1249,2094,1483,1209,944,684,875,975,1107,3415,2504,604,67,683,-14,-351,722,-53,540,58,507,200,472,421,436,4061,3015,2913,5227,-230,273,-1609,2083,-9240,-6985,-15630,-11673,-16948,-12730,-4918,-3612,1340,-2005,589,-849,-419,-325],[-2749421,4919703,-681,871,-136,336,22,333,105,348,4421,4118,13482,10102,9831,7396,5850,4351,453,-980,641,-1267,85,-510,-21,-269,-2319,-1668,-6076,-4593,-7364,-5504,-15487,-11628,-1933,-1437,-369,-183,-270,5],[-2727003,4928529,1457,511,-395,1126,-1457,-511],[-2714708,4945058,-281,212,-915,1892,-280,652,2051,1525,4874,2945,442,6,268,-69,171,-162,106,-304,-7,-301,-1645,-2888,-1030,-710,-3142,-2365]],
  LSPM: [[4463308,-2601367,1681,-679,-69,-194,2700,-963,59,166,523,-163,1702,4706,-735,290,-396,262,-161,426,11,550,785,2249,512,1281,281,269,426,200,14547,-3616,314,-281,207,-237,182,-406,33,-487,-139,-590,-2415,-6512,-1745,-4943,209,-56,-287,-1005,-80,-496,31,-727,249,-506,377,-461,590,-425,763,-150,531,162,305,218,275,393,517,2170,-219,56,437,1816,-756,269,-419,220,-331,409,-162,362,-33,424,71,380,1698,4558,1411,3908,245,588,430,372,342,142,526,53,33064,-8255,123,611,496,2118,231,1152,-4295,1041,-27834,6967,-376,266,-293,374,-181,464,-11,467,84,346,1136,3074,330,416,681,343,-2605,652,329,-423,155,-350,30,-378,-70,-483,-1098,-3019,-213,-336,-261,-282,-320,-166,-267,-74,-407,-55,-19637,4873,-27216,6810,-9634,2387,-9791,2469,-11003,2732,-25959,6490,-972,-3876,43197,-10714,16765,-4248,26265,-6533,353,-365,142,-320,35,-382,-965,-2753,-264,-524,-303,-332,-427,-204,-339,7,-2144,720,-1073,-2878,252,-90]],
  LSPN: [[-172666,5383098,-5,335,103,363,195,235,1237,769,335,88,286,-21,331,-118,218,-195,3623,-6167,3700,-6249,3331,-5701,3870,-6521,304,-657,164,-543,212,-1306,-53,-284,-278,-376,-611,-385,-478,-117,-524,-17,-5320,8895,-5834,9894],[-172917,5384629,-396,39,-405,231,-1673,2863,71,502,180,314,227,217,1857,805,206,64,562,-505,1534,-2658,36,-191,-20,-198,-112,-307,-1634,-979],[-162115,5383438,1349,790,868,554,324,358,152,457,24,397,-166,432,-522,883,544,322,1109,625,-352,1076,-910,1566,-3357,6615,-1813,85,112,-221,-1256,145,-969,-44,-612,-129,-150,261,-1337,-764,974,-1705,-945,-540,-187,326,-1488,-850,-132,-363,905,-1584,-872,-337,43,-271,-372,-341,-4179,-1806,-413,-39,-348,86,-412,245,-1715,2935,-4500,7814,-2498,4177,-1183,-929,16621,-28246,12301,-20964,1370,777,1446,907,356,295,216,519,103,379,-139,987,-203,972,-257,656,-9781,16528,-2072,3549,-54,430,86,348,243,265],[-167558,5381919,-1811,3131,-90,272,55,332,211,250,305,152,301,10,236,-100,124,-145,1982,-3309,57,-335,-167,-378,-272,-153,-414,-23,-252,68],[-175449,5396651,-32,-905,2249,-81,31,852,-121,58]],
  LSPO: [[-1621384,6690894,737,-1803,1474,602,-737,1804],[-1600375,6708513,854,-904,810,765,-265,281,-44,120,171,162,-508,538],[-1598079,6711719,-531,-499,888,-944,1079,1014,-889,944],[-1599611,6715400,-226,-148,1125,-1713,1245,817,-1125,1713],[-1598380,6716209,645,-979,464,305,1003,-1521,1821,1198,336,-511,2395,1579,-1248,1893,-2123,-1399,-674,1022,-1404,-926,-65,98],[-1657467,6655883,-1564,-1201,1246,-2290,9743,6769,9155,6970,14789,11408,13819,10559,12575,9674,12539,9419,-1492,2738,-10086,-7477,-7073,-5489,-9736,-7445,-8748,-6724,-10554,-8170,-19922,-15136]],
  LSPU: [[1100548,-2950443,-651,-625,1008,-1211,-4191,-3223,618,-886,461,-723,473,-195,1288,-395,1132,-261,8810,1386,2097,355,277,136,-168,1430,-445,1698,-58,151,-89,133,-2984,3547,-150,225,-1408,2792,644,324,1422,-2817,3040,-3622,146,-216,128,-316,462,-1762,62,9,458,-390,545,-49,600,132,2885,1081,2153,540,6179,5496,396,114,206,-4,316,-85,266,-180,530,-503,823,-937,790,651,-302,-26,-283,133,-563,424,-450,532,-184,322,-103,383,36,237,132,353,1823,1602,6194,5538,14835,13038,8859,7893,6919,6079,7353,6599,6704,5925,3607,3129,-2293,3088,-4550,-4010,-7432,-6598,-20733,-18344,-29051,-25639,-7134,7504,-712,-1032,-868,-1104,-823,-915,-1570,-1291,-1626,-892,-1525,1711,-2383,-2115,1489,-1669,-397,-353,-1486,1668,-1358,-1220,682,-758,381,342,899,-1004,1002,897,390,-418,74,-255,-2598,-2139,-664,156]],
  LSPV: [[5773351,5096267,1076,-3167,402,56,-814,2400,-9,69,4,41,98,292,4,42,-9,68,-570,1679,-76,372,17,366,102,345,179,310,248,261,308,197,361,120,103,20,117,2,368,-96,23,-47,66,-334,6002,1188,171,15,166,-22,155,-55,140,-86,119,-113,94,-138,64,-160,791,-2822,23,-146,-10,-143,-40,-135,-69,-123,-94,-105,-116,-84,-137,-56,-3686,-1055,432,-1510,-801,-259,462,-1429,-319,-103,272,-844,721,233,-46,143,5483,1771,-78,240,1623,524,-305,957,358,115,-302,935,-49,-16,-891,3154,4393,870,-99,501,-581,-115,83,-415,-1877,-371,-82,414,-580,-115,82,-414,-761,-151,-32,159,-391,-77,-50,255,-581,-115,102,-512,-1774,-346,-96,36,-59,87,-329,1184,-25,161,14,157,49,147,81,132,109,110,134,84,155,50,41048,8128,-353,1785,-49066,-9716,57,-403,-35,-39,-276,-180,-138,-47,-2166,-467,-61,-25,-52,-44,-39,-61,-27,-74,-12,-84,5,-92,23,-96]],
  LSTA: [[-2335449,-4832914,-73,-1380,797,-42,73,1380],[-2275375,-4849815,-510,58,-259,-2250,2226,-256,263,2287,1216,-205,974,5312,595,2858,192,91,960,-167,3,-370,2209,-107,19,2010,-2841,278,-107,478,554,2624,102,339,174,370,230,353,266,248,346,208,384,151,493,67,21528,-827,713,-353,539,-540,302,-789,1418,6427,-838,-619,-660,-198,-34554,1296,-10617,379,-19349,763,-17130,613,-7443,317,-313,-4029,38405,-1401,14676,-565,9611,-342,548,-268,177,-162,196,-247,132,-257,69,-298,25,-297,-76,-633,-508,-2720,-881,-4395,-414,-2225,-124,-399,-208,-366,-271,-312,-333,-237,-256,-133,-798,-217,-406,-172,-279,-227,-240,-323,-102,-369]],
  LSTB: [[-7415847,2756061,3759,796,-346,1634,-3759,-796],[-7426604,2758806,57304,11823,-1573,5818,-57589,-12323]],
  LSTO: [[-11348466,2194919,534,-1273,7160,3001,-510,1217,-3263,-1367,-22,56],[-11376751,2157171,-1426,-1367,2113,-2145,5473,5346,19935,19582,5160,5095,8601,8538,4858,4737,-2061,2179,-7979,-7873,-5478,-5350,-15037,-14825,-4930,-4874,-4949,-4943]],
  LSTR: [[-13093879,-1385378,5171,-2945,700,1229,-5930,3377,-700,-1229],[-13090093,-1383859,2965,-1688,707,1240,-5931,3376,-706,-1240],[-13089052,-1379773,70,-41,1180,2028,-1033,600,-689,-1183,-303,176,-616,-1060,1265,-736],[-13120457,-1415781,-651,-1139,3319,-1919,8724,15273,14546,25374,-3381,1879,-5375,-9368,-4844,-8554,-4497,-7716,-4802,-8514]],
  LSTS: [[-5434950,-2606735,1368,-1143,4307,3793,372,7,205,-58,136,-89,121,-169,62,-241,33,-220,94,-2181,33,-553,64,-872,76,-484,24,-96,39,-137,87,-243,190,-444,272,-478,439,-601,257,-266,264,-238,448,-353,456,-313,387,-232,1601,-799,1824,-880,4496,-2274,1134,-564,294,-182,258,516,-1612,825,-89,61,-111,103,-167,241,-39,96,-20,107,8,137,36,97,52,96,141,193,3352,3426,132,98,133,68,155,51,345,54,409,-13,297,-67,376,-163,569,-387,406,-334,7236,-7148,99,-133,126,-241,53,-156,22,-129,5,-362,-45,-310,-107,-346,-125,-255,-125,-175,-1347,-1345,-850,-159,5652,-4926,1694,1696,154,119,94,56,222,95,181,52,190,29,128,2,205,-23,255,-63,173,-66,144,-76,119,-84,1223,-1106,2382,-2436,79,-98,79,-117,60,-110,73,-172,69,-252,27,-197,3,-242,-15,-125,-49,-170,-73,-157,-99,-147,-1396,-1493,5024,-3870,1042,1041,110,83,118,66,224,50,152,18,213,3,243,-34,164,-46,189,-108,3064,-3001,116,-152,63,-114,66,-173,37,-165,34,-273,-5,-199,-33,-196,-54,-199,-29,-77,-91,-182,-116,-188,-94,-115,-63,-59,952,-798,330,181,163,69,130,40,173,35,262,25,176,0,136,-14,173,-36,196,-62,181,-83,159,-99,154,-125,344,-357,26,-73,-3,-42,-36,-69,-501,-397,-102,-55,-126,-43,-114,-17,-402,8,1544,-1404,-182,615,-13,111,4,85,27,138,34,69,56,69,61,47,56,28,164,48,95,0,290,-73,86,-33,53,-30,74,-55,5322,-5155,172,-253,107,-256,73,-271,26,-191,1,-280,-20,-151,-89,-197,-1040,-1274,-61,-116,-36,-116,-16,-130,8,-132,32,-128,49,-109,75,-109,2078,-2070,110,-97,195,-152,120,-83,276,-161,224,-105,136,-55,1258,-402,131,-24,141,-8,133,10,136,28,126,44,126,62,112,74,385,334,159,93,197,65,184,19,370,-42,258,-83,139,-69,221,-160,6444,-6371,88,-111,73,-115,61,-128,70,-206,36,-166,16,-183,-6,-168,-44,-284,-83,-260,-89,-175,-2014,-2027,6670,-7192,2319,2013,236,106,239,31,408,-40,441,-142,193,-93,205,-133,164,-137,1595,-1719,140,-237,109,-321,31,-274,-83,-840,-63,-222,-92,-186,-137,-186,-1388,-1313,2309,-2596,1530,1371,269,169,245,99,310,68,640,28,280,-49,148,-60,234,-161,2031,-2158,200,-274,194,-349,126,-315,23,-85,14,-90,3,-81,-7,-90,-53,-290,-109,-311,-106,-194,-201,-261,-1389,-1304,2567,-2723,925,943,350,282,320,202,405,195,184,65,164,29,195,3,165,-24,272,-86,280,-128,222,-137,239,-193,1788,-1861,253,-296,88,-157,76,-233,21,-178,-36,-446,-83,-320,-63,-137,-188,-272,-1502,-1516,-308,-351,-198,-257,-263,-385,-763,-1285,-104,-308,-62,-533,14,-327,88,-423,96,-316,238,-574,222,-421,3007,-4579,322,-421,426,-480,646,-546,771,-481,361,-158,409,-109,255,-26,267,13,307,39,910,188,407,106,249,80,361,159,417,239,254,184,366,314,313,318,179,295,1466,1996,139,104,152,51,240,54,252,29,247,2,264,-26,144,-41,192,-94,121,-89,5676,-6010,558,-582,531,-400,312,-162,126,-53,531,-189,569,-152,607,-55,952,-29,301,9,616,45,642,71,109,1,139,-12,141,-50,164,-105,2537,-2606,2832,2736,-140208,147977,-2912,-2677,-95,-96,-418,-575,-211,-336,-130,-256,-147,-368,-123,-434,-95,-555,-30,-479,47,-559,99,-418,208,-521,4161,-6988,106,-262,85,-364,22,-283,-31,-407,-58,-187,-83,-143,-134,-142,-1824,-1131,-56,-52,-58,-80,-32,-69,-16,-69,-4,-75,15,-98,25,-71,3490,-5851,83,-84,86,-51,113,-34,66,-3,123,11,116,27,113,43,1636,896,212,77,181,35,225,10,369,-42,121,-41,124,-72,95,-86,2784,-3828,200,-266,117,-127,223,-203,222,-136,166,-74,107,-29,312,-48,411,-30,411,-9,136,-29,85,-36,116,-77,9024,-8922,119,-159,87,-161,57,-156,21,-115,-16,-191,-56,-140,-120,-149,-1508,-1054,54,-77,-933,-648,-920,-666,-441,-306,1599,-2299,397,278,912,-1232,554,410,593,-914,55,-118,46,-148,22,-128,2,-80,-13,-47,-294,-583,-446,543,-2524,-2242,-5580,5023,-732,-732,-558,300,-221,141,-316,243,-185,168,-970,1027,-236,1361,-2081,2183,-3382,-3187,-579,-528,-32,-46,-266,-251,4108,-3997,2436,-1055,459,-293,2780,-2467,279,346,629,-465,601,765],[-5391093,-2630196,-30744,30113,-83,106,-92,162,-52,132,-132,544,-22,132,-17,169,13,268,44,232,131,382,63,139,60,108,86,125,347,417,1505,1112,182,96,141,49,202,38,397,15,208,-10,157,-22,204,-45,212,-66,161,-74,155,-97,137,-112,40286,-42510,-2438,-2286],[-5355810,-2665313,-7885,8233,-15845,15563,2413,2284,26436,-28019,54,-286,9,-164,-12,-152,-30,-114,-78,-150,-107,-131,-168,-152,-150,-81,-182,-45,-383,-33,-215,11,-290,52,-135,42,-650,330,-333,254],[-5317760,-2702022,55,-185,22,-133,9,-212,-20,-132,-64,-182,-114,-228,-192,-223,-145,-119,-144,-86,-246,-99,-127,-30,-139,-7,-175,23,-266,85,-293,158,-368,281,-31444,33345,-15,72,25,67,57,44,353,42,355,70,148,46,301,118,224,103,277,174,467,367,31134,-32901,149,-183],[-5425239,-2611583,-328,205,-172,124,-419,359,-281,282,-343,430,-273,432,-164,357,-111,291,-63,204,-78,382,-49,318,-90,864,-37,552,-64,2027,12,601,24,266,38,264,54,262,129,478,203,582,2075,1828,147,109,198,124,173,70,90,27,173,35,153,19,274,14,112,-2,274,-27,167,-50,318,-169,263,-192,7817,-7632,188,-238,196,-333,97,-260,51,-279,0,-278,-77,-436,-60,-177,-106,-208,-109,-152,-3412,-3518,-189,-135,-84,-39,-218,-75,-274,-61,-230,-24,-506,6,-78,10,-135,42,-4013,2057],[-5427740,-2601036,-174,83,-109,81,-43,78,-42,139,-191,2855,1555,1071,750,-797,112,-168,76,-173,49,-197,29,-402,-33,-425,-69,-315,-152,-399,-131,-233,-222,-272,-936,-806,-113,-69,-116,-50,-55,-13,-85,-7],[-5426438,-2587232,5456,-5754,56,-79,61,-116,32,-92,155,-762,13,-220,-17,-199,-50,-215,-146,-377,-125,-233,-130,-185,-178,-195,-1352,-1162,-178,-122,-228,-121,-200,-79,-229,-63,-372,-29,-432,46,-146,41,-172,80,-125,85,-8494,8107,-4367,5209,-324,459,-2591,4198,-2017,4067,-848,2204,-60,262,-32,337,8,210,73,227,55,107,80,96,103,99,155,120,217,122,162,61,134,29,174,15,179,-9,171,-31,134,-43,250,-157,141,-116],[-5450876,-2562047,220,-29,232,-77,140,-66,213,-135,190,-156,5228,-5514,-308,-259,-263,-306,-107,-190,-44,-133,-73,-428,-6,-221,12,-251,54,-273,1096,-3169,462,-1188,816,-1871,1536,-3110,1127,-1942,14,-43,-6,-92,-72,-72,-68,-25,-47,3,-73,33,-2549,2483,-196,218,-216,273,-167,240,-8374,13915,-88,175,-82,194,-46,137,-37,146,-20,240,26,292,77,287,107,233,97,139,150,149,266,182,335,150,197,48],[-5331026,-2694984,-1034,-1141,-2121,-2297,-60,-40,-79,-30,-71,-12,-114,3,-70,15,-78,34,-60,41,-4116,4294,404,423,-1028,1453,-43,120,-7,103,27,126,63,123,62,49,74,21,76,-10,425,-250,924,861,1095,-1201,1298,1162,236,186,260,172,95,51,432,189,157,47,286,49,164,8,174,-13,157,-43,179,-84,79,-47,101,-73,69,-61,1892,-2003,123,-170,139,-259,74,-197,63,-266,25,-305,-25,-386,-65,-299,-45,-117]],
  LSTZ: [[-5602896,-1997925,-937,-152,-216,-208,-156,-316,-59,-339,-30,-424,-3053,-459,-872,8003,-3947,-303,2807,-26489,1472,-13212,1953,-18411,57,7,82,-716,-63,-7,1020,-9142,3929,423,-1052,9718,3232,398,706,-170,-81,-494,1485,-423,-142,-387,1144,-422,1052,2847,-1129,447,-1099,228,-502,-67,-185,-776,-4550,-546,-1712,16193,-1992,18478,1844,231,926,35,529,-85,413,-93,16,-436,65,-310,113,-215,241,-164,797,-260,-42,-201,1210,-253,639,3059,-1211,247,-48,-189,-680,29,-278,-58,-322,-143,-184,-177,-188,-358,-657,67,-436,8,-936,-34,-1869,-173,-1511,13900,3139,448,132,-322,208,-248,369,-135,793,65,30,-319,1177,111,-252,2671,-78,414,-1133,-165]],
  LSZA: [[6080514,-8270288,-614,-1885,883,-287,614,1885],[6101605,-8242996,1923,5615,1153,2730,197,366,267,233,264,137,383,80,650,-45,774,-174,938,-272,638,-243,841,-406,297,-268,177,-233,82,-295,-19,-532,-9472,-27663,-618,-1848,-662,-438,-381,-143,-459,-62,-529,3,-1079,132,-951,224,-706,243,-445,222,-324,393,-101,460,28,331,5852,17709],[6088570,-8269033,714,903,371,315,569,203,665,74,4701,-606,708,-187,628,-340,433,-431,319,-429,277,-545,125,-483,10,-500,-32,-639,-9377,-27383,2891,-960,2849,8263,13922,40720,11855,34595,399,158,325,105,637,76,3629,-1365,260,764,-3694,1400,-764,1202,6113,17890,1638,4721,6381,18571,2230,6819,-4209,1417,-1419,-4288,548,-2772,-1748,-5046,-18799,-54949,-312,-330,-323,-279,-477,-235,-501,-67,-806,112,-7124,2430,455,644,-2521,1800,-1880,-2635,2484,-1780,475,664,1573,-1128,283,-313,89,-329,52,-308,-1165,-3439,-4833,-326,-1176,868,-251,-343,-1581,1152,-9488,-13017,1618,-1180,74,101,469,-326,-544,-1679,-790,256,-2355,-7270,-555,-908,-760,-955,-35,28,-920,-1157,65,-52,-296,-421,-268,-431,-514,-1609,-58,19,-676,-2116,303,-97,-795,-2486,2005,-641,884,-720,6124,-1886,510,2177],[6081573,-8266663,-751,115,508,1588,1005,-326,-117,-289,-320,-136],[6083510,-8250136,1232,-898,683,938,-1232,898],[6125176,-8220627,-545,-1463,1069,-398,1635,4390,-1070,398]],
  LSZB: [[-4634700,1995385,2745,1794,-3185,3725,-5152,-3623,39,-149,-5162,-3397,-350,27,-499,199,-9630,11992,-9901,12242,-8803,10983,-10920,13578,111,1041,-2652,3299,-3495,-2816,2690,-3364,1343,-477,10694,-13285,8814,-11029,17815,-22183,24886,-30929,-2750,-2227,-5271,-4324,-1412,-1029,-8609,10795,-9134,11345,-6188,7643,-2317,-1873,3257,-3994,21040,-26205,-4942,-3975,-7836,-2367,-2767,8634,-5248,15717,-2960,-984,9276,-28255,7001,-20846,4514,2136,6961,2929,-2038,4985,-2392,7452,-3151,9711,4567,3634,15189,-18978,2388,1807,-4524,5655,-7409,9146,-3618,4554,1287,1127,5625,4501,2469,2030,26799,-33265,7742,-9651,5161,-6483,4676,-5824,208,-1834,2526,-3180,3900,3104,-2525,3193,-1816,668,-1344,1713,-5144,6396,-6883,8482,632,596,2897,2300,466,448,263,379,229,470,214,654,106,729,-43,586,-78,677,2469,1970,1577,-1963,177,143,474,-590,1399,1123,-475,591,536,444,-1577,1964,478,387,650,-809,2588,2078,-1637,2038,510,409,-5682,7076,-35,-28,-2684,3341,-296,-237,-345,430,-1798,-1443,-1065,1228,-1429,1840,1669,1523,-464,508,347,317,-1761,1929,-347,-317,-3671,4021,249,215,-3693,4275,-1941,-1677,-93,107,-443,980,1378,957,-2112,3055,815,566,-1064,1532,-815,-566,-102,147,-1245,-865,-790,1303,1760,850,289,-598,1278,618,-557,1153,428,207,-1713,3546,-3467,-1675,-238,497,2191,1082,-477,957,-445,972,1632,783,274,-581,-147,-68,526,-1172,934,472,-109,565,-510,1023,-89,-44,-200,433,-120,-63,-658,1370,-2387,-1146,39,-82,-7620,-3779,-20,41,-336,-170,-1161,2775,-584,-264,-218,5,-258,106,-428,327,-546,214,-491,38,-812,-41,-389,94,-241,251,-107,311,-1500,-1148,-286,88,-405,337,-2328,2863,-1082,1420,-148,311,-45,330,-3,350,57,307,161,315,95,153,147,120,-246,581,886,431,692,-1393,1208,600,1197,624,2390,1194,-98,197,1066,528,-5856,11838,-1104,-548,-223,395,-5133,-3476,-2564,-1769,-251,-112,-256,-42,-278,-5,-319,71,-263,101,-209,152,-70,160,-7,201,122,263,124,127],[-4637982,1994810,1554,-1994,5077,-6301,1284,-1619,209,-333,107,-311,23,-370,-67,-266,-130,-347,-398,-393,-3292,-2659,-249,-108,-289,-66,-298,6,-358,89,-423,143,-3813,4751,-5492,6793,-21,372,39,348,84,221,4071,2744,384,167,382,56,412,-24,362,-150],[-4605873,1953573,869,-264,1836,-2299,-576,-533,-190,271,-1132,-1047,1052,-1398,125,90,902,-1200,-1369,-1104,-1243,-952,-227,-78,-330,-45,-349,38,-581,167,-14064,17524,-86,460,49,379,140,347,212,314,377,353,1295,1002,1023,761,437,259,394,167,268,46,318,-27,315,-191,403,-389,3090,-3865,1917,-2352,2657,-3363],[-4643441,1908924,722,-2242,977,315,-722,2242],[-4596816,1952322,-564,-441,-559,299,-236,294,1004,964,466,-501],[-4631478,1988476,992,-1230,-368,-183,-3394,4179,-259,529,55,396],[-4619622,1970460,681,-919,69,-186,35,-288,-68,-349,-250,-673,-263,-303,-2539,-2006,-280,-138,-320,-45,-308,6,-750,249,-9534,11876,-33,520,68,297,211,273,388,393,1025,854,1691,1323,270,118,258,67,411,-20,318,-36,327,-119,384,-296,1425,-1776,2205,-2850,104,-475,903,-1088,712,-898,-323,-775,-1255,-1044,731,-991,563,400,911,-1211,-449,-372,710,-1001],[-4641538,1903119,315,-987,2838,903,-993,3117,-2223,-708,364,-1143,-615,-195],[-4639134,1895244,605,-1829,482,160,2305,-6966,2232,751,-222,672,-544,-180,-1098,3319,-82,-27,-2196,6620,-2087,-691],[-4592137,1941311,-532,-370,-217,-58,-308,-4,-255,88,-223,189,-2025,2590,-6,226,89,307,149,285,263,272,698,500,1652,1396,323,189,341,107,279,56,278,5,347,-100,367,-151,276,-286,-3483,-2733,912,-1112,3447,2763,1086,-1370],[-4590819,1934684,1948,-2352,451,-574,143,-548,22,-453,-124,-522,-214,-468,-159,-213,-1746,-1446,-625,-409,-382,-126,-340,-3,-274,180,-271,324,-58,196,-61,499,-27,3862,61,4099],[-4595066,1947539,761,-809,-1484,-1389,-362,-116,-412,-33,-296,88,-212,220,-189,282],[-4622753,1984011,-1307,-1047,1044,-1302,1307,1047],[-4593362,1937293,-11,-1899,47,-2799,17,-3862,-104,-677,-1101,1362,-5605,7165,-5061,6272,-76,373,-4,298,68,318,119,316,212,304,3478,2769,270,128,269,56,359,3,339,-37,275,-109,324,-263,783,-972,2485,-3205,1634,-2151,98,-197,37,-206,-2,-638,37,-216,78,-228,179,-271,813,-993,45,-309],[-4602209,1947854,-480,-360,-852,1117,804,621,-230,354,439,351,206,27,652,-856,16,-185,-68,-349,-182,-356],[-4601533,1951881,886,785,319,105,635,3,368,-485,147,-393,82,-526,-33,-585,-120,-368,-180,-253,-333,-230,-403,-75,-503,41,-357,151,-401,491,-237,509,-97,300,15,205]],
  LSZC: [[2254228,2638849,-1641,3373,-674,1262,-334,768,131,8015,-651,1228,-970,-554,298,-674,-1308,-717,838,-1736,697,159,-71,-4613,-171,-102,-308,-65,-922,441,-841,292,-739,78,-657,-29,-1026,-327,-1697,1092,-790,201,-663,-93,-1121,-480,-742,-65,-920,310,-1191,1262,-1126,-917,477,-1527,173,-762,359,-434,314,-197,379,-92,272,-132,228,-238,121,-341,-7,-338,-114,-379,-239,-312,-8461,-5123,-9833,-5983,-3385,-2070,-2056,-1229,-1561,-816,-1580,-730,-726,-282,-424,-76,-338,70,-335,176,-248,259,-1572,3521,-900,-301,1271,-2942,95,-531,15,-297,-135,-399,-280,-249,-427,-224,-5778,-1049,-550,-10,-421,93,-377,219,-303,288,-1152,1744,-1643,-489,289,-967,-4275,-1036,-426,-1528,-1342,-418,-5434,-1881,-1535,-604,-1048,-550,-666,-474,-476,-541,-399,-923,-157,-420,-216,-1308,-44,-1099,100,-1399,189,-1147,314,-1212,578,-1789,-610,181,-381,8,-407,-267,-176,-314,560,-1620,-3814,-1321,-1161,172,-1942,2345,-354,-293,-395,476,-7551,-6279,599,-722,137,115,171,-231,2745,-3301,-305,-438,-260,-313,-450,-266,-2384,-672,560,-582,1299,418,616,94,719,-36,757,-248,524,-264,665,-606,330,-430,1947,-5308,639,-1701,6380,-17586,2987,-8313,96,-510,-50,-401,-218,-313,-321,-184,-425,-98,-360,-14,-13682,2643,-18112,3387,-6135,1180,-12967,2437,-13663,2557,-4638,897,818,1761,-137,42,796,2542,-5542,1735,-787,-2514,-15760,4971,-3507,-1814,1385,-2736,2137,1058,678,28,443,-93,419,-199,438,-326,266,-450,180,-511,8,-678,-161,-652,-370,-522,-492,-375,-480,970,-5129,-2557,594,-1166,1371,679,2017,-4074,127,63,522,-1056,-3809,-1924,805,-1593,1187,599,885,-1732,6408,3237,1240,-2455,919,464,1436,-2816,8395,4281,-1017,1993,410,214,-898,1669,170,39,233,-5,187,-152,2036,-4040,-3571,-1855,133,-256,-10931,-5626,3307,-6425,10954,5638,246,-473,5050,2543,-3689,7142,-538,-263,-3178,6222,-34,403,178,419,301,269,342,163,423,-30,1893,-588,800,-206,4385,-828,356,-198,80,-234,-3,-169,-109,-146,-1854,-985,-379,747,-2928,-1485,1127,-2222,2928,1485,-260,512,4140,2062,9762,-1824,10712,-1970,1750,-372,7400,-1396,18028,-3364,10352,-1963,1054,-211,668,-437,456,-496,285,-555,96,-510,29,-636,-118,-611,-284,-481,-390,-416,-537,-412,-8972,-4202,-27152,-12771,-12626,-5971,-553,-116,-337,71,-419,198,-311,345,-1621,3609,-289,386,-356,177,-379,92,-360,-35,-405,-140,-5447,-2537,-388,-331,-197,-356,14,-339,184,-342,292,-196,465,-9,236,46,389,-2207,202,36,758,-2245,338,-2166,259,-1888,3,-910,49,-721,235,-957,408,-1127,-18073,-8507,1665,-3568,18008,8446,2717,-5537,5764,-12368,2152,-4571,-3525,-1666,934,-2008,3630,1642,1545,-3205,555,-794,951,-1140,1041,-868,1003,-633,1006,-486,1136,-340,907,-187,1161,-129,995,1,1188,146,8417,1822,3187,677,1490,393,851,258,9470,3916,1840,790,1006,531,3125,1778,18989,10945,23996,13680,10683,6178,404,77,210,-68,262,-640,919,447,10290,-2956,1346,-429,2051,-2199,408,392,2076,-2131,2556,2490,-444,456,5471,5332,-1567,1609,346,332,-331,408,-52,552,179,483,1682,1596,5182,5145,407,267,336,-134,435,-495,3000,2499,1606,-1940,5954,4929,189,-221,580,391,9,475,2569,2127,99,53,972,-1117,989,784,-953,1196,923,764,-135,164,1035,857,428,-518,922,763,-430,519,387,320,-882,1065,2543,1468,77,-132,3638,2107,-74,128,5519,3186,-450,770,-178,660,-68,827,122,823,441,858,625,559,771,472,14471,8283,1714,1045,966,721,927,828,845,978,871,1274,529,1026,490,1218,6622,3127,-1018,2010,-3651,-1621,-1970,4145,-2029,4342,1731,823,-130,273,1058,418,1153,550,498,572,89,827,-640,1375,-727,1373,-677,319,-1058,-135,-1793,-885,-49,104,-983,-489,-425,-76,-296,27,-312,260,-3770,8207,18025,8461,-1718,3407,-17931,-8384,-968,1449,-746,798,-978,824,-1046,613,-1092,445,-1307,217,-1228,-18,-1040,-128,-1106,-316,-1067,-423,-20060,-9442,-11302,-5362,-2199,-993,-895,-299,-1381,-248,-1315,-164,-1122,-42,-1436,156,-34208,4892,-462,179,-354,282,-225,407,-75,488,75,549,197,355,23549,28419,2127,2471,5334,6433,325,354,341,141,360,14,401,-92,207,-195,774,-1518,480,-875,1239,589,-842,755],[2250754,2637825,-280,-1804,-4554,-5539,-1326,-1751,-2278,-2595,-4749,-5725,-15549,-18685,-2806,6502,2056,3001,-611,1089,551,239,-770,1744,-521,82,-1010,-496,-830,-620,45,-609,119,-532,312,-719,119,49,456,-1088,-5,-254,-47,-232,-428,-203,-1177,2520,-27,763,-1668,-877,5591,-11153,-2143,-2610,-451,-330,-535,-264,-404,-98,-613,12,-16187,2248,-3630,538,-1453,347,-1199,383,-1339,551,-2323,1316,-1522,1152,-1552,1745,-1051,1439,-918,1690,-666,1643,-475,1639,-147,1146,1,1121,147,992,315,967,460,774,563,624,624,517,833,364,5242,1800,1426,437,1914,470,4609,840,6689,1136,1827,345,1362,375,1086,359,981,383,1281,567,1454,711,1820,1065,4607,2871,8954,5451,7732,4629,1974,257,3298,1966,1286,821,1110,464,702,198,803,-37,904,-315,565,-349,645,-542,411,-601,386,-833,236,-873,27,-804],[2136602,2499868,-5433,11515,-668,1516,-256,1000,-40,1144,276,1137,552,1132,609,813,676,601,27960,12924,1135,40,294,-112,249,-216,225,-407,52,-572,-93,-443,-242,-461,-5334,-6390,-2406,-2894,-828,-1169,-853,-1422,-557,-1364,-364,-1305,-192,-1139,-88,-1226,36,-1355,160,-1527,295,-1170,524,-1322,2215,-4594,33,-445,-155,-357,-237,-228,-12969,-6176,-787,-195,-591,54,-548,159,-459,305,-415,432,-224,427],[2141099,2492431,326,444,832,565,12951,6117,318,21,447,-168,258,-323,18346,8682,26465,12541,27266,12870,4223,1964,17881,8448,19229,9141,275,-6,295,-69,292,-197,287,-492,1218,-2564,75,-488,-91,-337,-263,-460,-29156,-16689,-8198,-4662,-1450,-850,-8403,-4833,-20310,-11632,-27319,-15592,-1330,3650,-1706,-680,1672,-3684,-1389,-687,-4748,-1969,-3360,-1335,-1943,-649,-1596,-418,-3480,-751,-8875,-1939,-1721,-125,-1372,186,-1342,371,-1231,633,-991,708,-909,838,-877,1128,-763,1523,-96,531,10,503],[2217003,2562921,-22795,-10762,-962,-90,-762,15,-778,249,-712,352,-564,372,-476,559,-2093,3301,-389,664,-33,466,135,399,414,564,9019,10803,10624,12783,8695,10493,1539,1832,710,599,683,304,934,130,762,-16,2754,-392,5912,-14002,-2775,-1318,602,-1161,714,780,932,600,1134,343,889,14,-88,145,-6146,14450,10970,-1618,20807,-2953,1478,-199,1141,-65,1167,146,1233,251,874,321,8567,4041,831,300,783,27,674,-161,672,-268,543,-370,642,-690,386,-854,110,-828,-17,-867,-101,-419,-208,-525,-294,-442,-23487,-11020],[2152473,2512123,47,1290,192,1160,365,1284,446,1155,419,859,458,668,695,918,13028,15528,939,998,18799,8832,30826,14454,56845,26744,501,93,467,9,909,-39,841,-271,901,-504,499,-434,677,-1050,7468,-15026,196,-787,-13,-656,-206,-779,-503,-794,-561,-539,-32773,-15558,-23329,-11006,-3482,-1624,-25979,-12307,-688,-7,-526,158,-418,241,-414,474,-1975,5729,-253,815,2003,960,-770,2060,-2153,-824,-2066,5755,-724,-261,2387,-6587,779,-2301,2049,-5522,91,-742,-33,-592,-243,-503,-528,-498,-38285,-18115,-1215,-442,-869,-88,-739,99,-820,270,-606,372,-645,585,-455,516,-991,2327,-413,1553,-129,955],[2126489,2530428,-459,2603,408,73,235,101,131,188,2,127,-109,870,-17,233,67,147,1239,610,277,79,338,-7,295,-69,249,-259,1523,-3226,56,-382,-29,-380,-156,-399,-259,-270,-898,-448,-877,-490,-924,-680,-627,-665,-235,-122,-127,23,-82,129,23,2222],[2128106,2526510,162,717,330,628,542,624,536,370,16363,7653,26534,12508,6750,3167,533,201,233,-4,167,-89,144,-214,-5,-254,-88,-167,-5510,-6747,-1711,-1998,-863,-808,-1086,-759,-12881,-6007,-26256,-12387,-771,-51,-823,101,-735,268,-688,522,-412,559,-366,747,-134,744],[2099593,2573519,-661,1378,135,378,365,289,577,285,596,136,445,55,653,-182,2544,-813,292,-217,184,-343,55,-403,-112,-315,-133,-294,-536,-349,-2608,-1302,-339,-57,-379,92,-231,132,-187,152],[2281439,2593180,-1709,-802,-472,-103,-630,60,-905,389,-555,318,-560,582,-407,791,-235,957,60,909,334,819,480,710,623,495,19206,9056,1195,506,869,46,1074,-233,816,-503,457,-432,407,-791,193,-957,-15,-740,-270,-820,-373,-670,-785,-768],[2250953,2523749,-1096,-1068,-384,-183,-467,-54,-1266,152,-1033,233,1682,1553,355,1898,-941,1648,7,360,201,525,3790,2210,318,36,422,-93,482,-221,458,-411,1208,-2035,33,-424,-93,-421,-390,-500],[2179329,2546124,-311,303,-245,470,-33,467,73,464,328,543,5985,7225,649,685,448,182,445,33,398,-219,268,-323,1104,-3027,88,-912,-82,-929,-445,-1092,-501,-710,-896,-720,-6107,-2756,-726,75],[2258827,2535031,2928,1677,-1165,2055,-98,404,10,508,160,610,500,625,771,493,10019,5747,447,118,337,-70,334,-218,183,-286,-6812,-5641,1124,-1358,-2103,-1770,-2763,-2717,-3561,-3463,-1220,1421,-3037,-2628,-369,600,-137,532,7,360,52,485],[2104493,2567242,-651,1293,2823,1468,1303,-2587,-2823,-1468],[2173470,2599186,5464,4462,664,-1748,489,117,2485,-1679,678,553,1309,-1590,569,468,-1307,1587,1031,841,-1158,3473,1384,459,395,-368,560,-603,1041,-846,1085,-784,1649,-1112,2027,-1289,1462,-808,1051,-338,1409,-430,1855,-376,3019,-398,11269,-1600,969,-189,483,-200,479,-390,477,-518,364,-832,132,-786,-82,-930,-331,-712,-6982,-8411,-11103,-13429,-8369,-10055,-409,-331,-402,-34,-318,6,-334,219,-227,300,-3170,8719,-3591,9912,27,254,152,208,2493,840,543,-329,379,-92,423,-8,448,139,324,332,177,399,52,464,-119,426,-225,385,-397,241,-422,93,-466,-54,-343,-184,-345,-353,-178,-398,-113,-379,-2387,-863,-316,70,-189,110,-2425,6778,-2645,7264,-982,2771,-34,424,71,358,112,316],[2288384,2557692,-14557,-8365,-361,-57,-442,115,-250,195,-185,279,-1179,2457,-96,468,136,484,176,314,430,351,15596,7372,383,119,552,74,484,-116,461,-263,414,-431,180,-533,53,-530,-94,-464,-243,-503,-473,-414],[2294503,2594945,8494,4002,1605,226,925,-5,838,-103,798,-291,669,-416,582,-519,867,-1118,6110,-13073,402,-1066,290,-1360,86,-997,-233,-1074,-418,-775,-583,-623,-836,-513,-21941,-10398,-724,-198,-655,35,-567,201,-459,327,-370,558,-8136,16520,-342,917,-108,934,143,843,334,798,554,910,784,656],[2195178,2623041,359,98,2588,465,158,-56,98,-386,-3466,-685,32,291],[2293210,2564115,157,420,303,375,410,372,19696,9258,255,38,232,-26,167,-109,102,-193,-4,-232,-481,-753,-737,-874,-754,-662,-881,-702,-1178,-696,-3447,-2005,-10662,-6137,-638,-178,-615,-51,-802,79,-483,222,-373,367,-203,427,-160,490],[2241722,2643819,-262,98,-286,244,-140,294,-48,252,59,316,216,221,388,217,1308,609,385,71,343,-73,287,-177,259,-283,113,-307,-44,-237,-897,-524,-1071,-667,-240,-61]],
  LSZE: [[10452256,3005923,956,-660,384,557,940,-650,410,594,256,-177,1104,1874,-1580,912,-214,688,353,639,971,334,8096,-4436,11415,-6403,10957,-6073,1958,-1111,264,-177,468,658,448,536,2557,3211,-364,737,1823,2283,-6253,4991,-1903,-2383,-596,509,-79,-93,-185,158,-1381,-1618,617,-527,200,235,88,-74,369,433,398,-336,-1298,-1543,547,-437,-1511,-1839,-129,-63,-240,14,-890,506,-2998,1642,-3511,2021,-4095,2185,-2244,1295,-2217,1198,-3687,2062,-12284,6726,-4071,2280,-519,-972,9360,-5107,-373,-377,-288,-226,-506,-156,-463,-73,-341,-2,-280,-419,117,-73,113,-152,44,-186,-18,-135,-686,-1060,-148,102,-817,-1181],[10486478,2994259,-3170,1741,-44,195,47,112,2243,2735,70,38,180,5,86,-30,4184,-3353,80,-86,29,-91,-6,-98,-45,-110,-1367,-1742,-93,-94,-276,-100,-333,8]],
  LSZF: [[987433,7774862,1019,-1682,1019,-1631,985,210,1162,199,12372,1967,28409,4578,39621,6310,1153,224,409,30,472,-271,3,177,175,258,-254,375,-2041,-302,-18497,-2976,-34459,-5488,-27433,-4404,-1401,-242,-301,38,-330,149,-203,163,-539,836,-5548,9110,-152,337,-72,366,21,254,164,250,330,230,2330,123,380,-50,355,-240,3965,-3970,10542,1726,23279,3724,16384,2594,24521,3938,-405,1960,314,774,-14,339,-405,1976,-139,490,-185,257,-335,198,-337,27,-1424,-267,-659,-178,-322,-226,-174,-208,-7771,-1284,-10742,-1711,-11189,-1829,-11443,-1803,-45,911,8359,1336,-59,318,-7687,-1207,4434,3240,289,-366,-116,-484,-8,-381,287,-492,312,-282,483,-200,530,53,448,203,431,372,157,441,9,445,-161,426,-353,367,-397,220,-464,93,-1146,1579,36,27,-1552,2136,-35,-25,-1437,1985,69,49,-1541,2154,-78,-55,-1153,1599,-4035,-2840,-1161,-887,-884,-187,-12,65,-5949,-1152,-112,461,-10490,-1780,936,-5055,347,-1753,-526,-100,-346,1828,-1372,-261,138,-731,-1019,-193,24,-130,-681,-129,-21,111,-1814,-344,473,-2495,3302,626,-37,193,2121,402,69,-445,-378,-542,-1721,-347,78,-340,-7394,-1401,-36,517,-1369,-70,-3580,-249,28,-405,-1929,-134,-29,413,-2253,-157,148,-2129,-333,-33,409,-648,934,-1348,1287,-107,2927,-4748],[1004747,7787143,7066,1129,464,-52,528,-95,545,-265,709,-501,559,-646,203,-427,-8,-381,-199,-279,-6178,-1004,-7738,-1194,-322,163,-187,173,-35,360,112,273,954,1187,563,603,643,431,555,243],[991229,7782250,-37,276,134,378,1023,1376,585,708,364,204,6646,1095,273,-90,151,-160,52,-268,-68,-210,-1865,-2248,-448,-322,-6591,-1011],[1016679,7789049,13667,2132,484,-157,249,-217,182,-427,148,-1040,-7,-359,-111,-294,-738,-523,-13025,-2073,-737,282,-692,332,-670,394,-645,521,-226,364,30,423,175,271,192,102],[986076,7786445,61,-879,-931,-72,-161,26,-59,849],[979878,7789618,77,-1285,8816,530,-77,1285],[1033244,7788603,-426,265,-229,174,-204,385,-153,849,-11,508,134,315,260,291,364,226,9681,1584,6093,936,296,15,209,-131,122,-277,-7,-360,-265,-524,-675,-960,-582,-538,-834,-573],[1049979,7791284,-429,360,-77,404,91,337,656,1066,498,561,687,452,597,242,9065,1427,777,-269,545,-307,541,-413,435,-517,222,-512,-6,-318,-226,-336,-1610,-301,-5637,-919],[1002072,7779198,314,-2018,40284,6444,20327,3191,-496,2973,-40285,-6443,-18433,-2999,-1839,-321]],
  LSZG: [[-5231264,4950997,-179,-367,-244,-273,-3229,-1377,936,-2162,24515,10527,1942,-4968,-20228,-8696,586,-1388,615,-1374,27426,11800,36869,15772,-1236,2755,-17976,-7726,-18573,-7926,-6661,-2863,-1979,4949,10726,4583,10048,4350,21563,9266,24537,10476,-911,2122,-25297,-10818,-5094,1556,-281,-1096,-1368,-1596,-11443,3311,-2118,598,-672,119,-1937,129,-198,77,-77,110,-1010,2318,-2005,559,-861,-360,-357,831,-2543,743,-1531,-658,-568,1322,-6793,-2918,-789,1660,-440,-176,-328,112,-315,714,83,35,-791,1881,-3260,-1371,-584,1387,-793,-334,-125,168,-319,249,-486,176,-343,32,-435,-127,-312,809,-1985,-26,-1040,-429,-456,-295,-351,-337,-311,-378,-180,-393,-140,-394,-75,-395,-21,-423,31,-411,72,-398,575,-1387,-6455,-2786,-38,88,-438,-189,-509,1234,-181,-74,-1236,2878,-6811,-2927,63,-147,-1523,-688,-40,93,-6190,-2660,774,-1801,1984,853,122,-284,446,192,-122,284,634,272,-151,351,639,274,2009,-4683,-1067,-446,-880,2049,-2679,-1151,919,-2140,38,16,724,-1767,5993,2480,160,-400,2307,955,443,-1009,-3717,-1584,-65,153,-385,-165,-156,366,-632,-269,156,-366,-3454,-1472,1355,-3180,3754,1599,-279,656,717,305,-328,768,1775,757,482,-1131,-729,-319,33,-993,314,-165,571,-1242,187,-585,6,-358,-71,-223,-217,-274,-215,-167,-1348,-595,-509,-321,-377,-336,-300,-457,-221,-459,-76,-488,4,-463,58,-424,150,-440,3158,-7431,163,-453,44,-438],[-5228758,4970192,222,-504,-473,-494,-1033,-453,-318,747],[-5232321,4957050,-362,1066,-205,1009,-18,384,57,224,136,196,174,102,10326,4358,455,229,269,219,257,326,995,1435,460,520,337,324,456,295,454,242,655,305,2880,1241,1776,-4230,-12728,-5479,665,-1685,12845,5529,1746,-4334,-18114,-7730,-298,-14,-296,65,-368,140,-248,151,-232,295,-203,441],[-5233069,4977341,949,-2283,-720,-337,-987,2282],[-5216974,4976944,-696,1588,699,297,1449,-3379,-348,-156,-251,-8,-158,70],[-5217775,4971122,1826,797,227,-521,60,-215,19,-207,-44,-245,-75,-189,-155,-164,-242,-209,-544,-219,-183,-13,-166,35,-173,75,-116,130,-93,152],[-5207870,4977238,727,290,1244,-2975,-720,-290],[-5195641,4980436,772,361,563,-1254,-593,-262,-248,-32,-204,70,-113,106,-161,283,-119,333,-13,159,38,105],[-5195224,4965948,-3667,-1576,-10617,-4541,-1820,4306,4278,1842,18060,7682,-749,1708,-22327,-9578,-1801,4219,15126,6490,5845,2542,747,303,651,145,650,93,675,13,752,-68,713,-106,895,-217,10391,-2999,433,-180,260,-204,179,-295,99,-385,-8,-357,-44,-238,-385,-719],[-5214804,4971912,-677,1590,-29,160,46,157,109,189,162,134,515,204,1281,-2986,-213,-75,-212,-17,-232,26,-242,89,-219,153],[-5212116,4971900,-811,-333,-1253,2989,801,333],[-5211623,4972121,-1263,2988,794,328,1270,-2975],[-5209542,4973005,-800,-341,-1264,2975,801,341],[-5209035,4973220,-1270,2975,721,310,1277,-2975],[-5209097,4976714,740,302,1251,-2962,-708,-309],[-5204407,4976956,2458,1062,417,-191,350,-777,28,-159,-11,-167,-74,-125,-209,-115,-1961,-842,-80,-6,-173,43,-204,147,-101,113],[-5200172,4978776,2484,1059,132,-130,359,101,220,-39,153,-68,97,-118,191,-446,46,-187,2,-99,-101,-245,-252,-150,-2613,-1121,-199,-12,-118,34,-157,91,-113,304,-267,553],[-5207677,4986356,-229,-1211,2852,-539,229,1211],[-5193586,4979844,-511,1273,1057,450,110,13,145,-34,129,-77,132,-215,186,-477,17,-137,-55,-140,-131,-156,-354,-207],[-5224141,4940327,-1830,-787,1151,-2775,46007,19760,18317,7825,-1194,2775,-18189,-7806,-18637,-7967]],
  LSZH: [[3318707,7941481,-2655,280,-684,-6083,1605,-159,-611,-6033,-189,-2006,77,-1483,185,-1295,295,-1169,463,-1173,692,-1390,843,-1244,1077,-1143,1060,-952,1087,-678,1112,-488,9944,-3309,7043,-2299,15850,-5310,-271,-863,546,-180,-1373,-4120,9461,-3130,2138,1100,4320,2284,10112,-3334,9713,-3220,6685,-2229,4539,-1593,7269,-2609,52,-149,-50,-126,-2154,-561,-5854,-1486,-1410,-1448,1064,-2354,56,427,167,394,471,562,2261,2280,434,293,6481,1657,2735,-1077,471,-990,36,-540,-57,-761,-274,-1010,-2274,-6832,-3715,-11205,-1489,-4626,-438,-135,-4813,1572,-630,1392,-1326,-600,1017,-2246,439,199,-871,-2691,-7363,-22200,-992,-3028,3637,-1215,1220,-384,208,-195,49,-237,-3670,-11058,-2435,-7485,4290,-1377,8051,-2679,1116,-297,1098,-128,1080,42,1190,230,1087,381,1773,853,8543,3914,18731,8620,2534,796,1573,350,1293,122,338,-49,588,-387,3549,-7752,4970,-10744,627,-1385,2720,-5856,4987,-10976,5637,2511,-608,1367,5773,2767,3183,1502,495,393,775,661,907,934,1130,422,593,31,614,-34,777,-269,668,-479,495,-623,1987,-4378,8438,-18304,2697,-5895,-6781,-4710,4196,-6052,5161,-7531,2778,-3991,3880,2851,2899,-4233,3494,2502,-2080,3120,6432,4318,1578,-2274,-589,-409,2045,-2947,589,408,2397,-3455,-1219,-849,641,-923,11969,8304,-528,762,210,145,-4912,7081,1063,747,3394,-4902,78,54,283,-409,111,78,1726,-2493,2201,1524,-1726,2492,2332,1615,1753,-2532,3688,2553,127,-184,1017,704,-128,184,5546,3840,278,-402,1596,1106,-277,401,8093,5604,-1743,2503,974,675,-981,1417,-171,-119,-2331,3367,-1618,-1105,-536,771,996,461,1010,429,1061,491,-1871,4002,-37,-18,-154,332,-324,-151,-483,1043,140,65,-3883,8382,-1056,-489,-389,840,-3991,-1849,-407,908,8104,3766,-3862,8309,-8170,-3797,-1972,360,-2312,5041,-757,1305,-1191,-336,-2381,-1603,-272,196,-407,-288,-807,947,-234,149,-14576,-6653,-7792,17138,-3876,8569,-543,606,-1615,587,-6849,-3245,-1067,-466,-398,220,-435,432,-1358,1953,-635,1070,-790,1773,-1764,3844,29,1438,1800,70,-200,576,381,3209,131,1980,2646,-292,1038,9414,4404,-485,474,4300,2439,-269,135,1229,1489,-165,527,4786,-573,330,622,1050,844,-461,2698,4936,2532,3638,3488,4026,-2612,2263,-1681,1380,-1395,1205,-2977,-3448,-259,-113,3,-183,-945,-1094,-1386,2936,465,4219,1282,-141,248,2250,-516,57,111,1013,1033,-113,646,5925,2082,-256,462,879,8278,6543,1346,651,1422,204,2447,-101,6474,-341,4829,-573,879,-1049,6611,-79,2879,-243,21192,-2459,983,218,1366,872,221,-308,-1765,-1418,-9035,1006,-66,-594,-18450,2052,-4771,-585,-224,-2017,319,-21,-46,-718,-353,22,-57,-516,355,-40,-476,-4277,-1022,114,-24,-218,-861,95,-65,-584,-238,27,-178,-1596,16788,-1868,246,2212,8002,-890,-432,-3884,25436,-2830,476,4280,762,-83,-357,-3299,11141,-1205,178,1643,2568,-278,38,353,578,-62,245,2263,-249,27,63,572,694,-79,-51,-474,2227,-241,668,6169,-479,52,86,793,479,-51,487,4500,170,1499,100,1046,3062,-217,9212,-1030,905,9545,-5549,673,-3375,-2102,178,-347,55,-364,-331,-3321,-191,-274,-240,-114,-277,19,-301,165,-166,294,-2770,399,552,4819,260,1800,1927,13880,91,538,164,267,210,218,182,93,1383,-158,390,4054,-416,368,-484,158,-14108,345,16,803,10684,-149,623,4155,-2491,346,-452,449,285,201,135,173,106,205,53,218,7,206,-32,309,-122,308,35,25,-2121,2901,-1666,264,-1112,-694,-1592,246,105,676,-1775,275,-121,-6,-466,96,-7576,1170,-260,-1617,-2512,395,-223,-1442,-707,74,-715,113,-308,-295,1223,-1252,891,-970,728,-607,857,-546,1885,-990,220,397,4083,-1097,-1034,-3027,-809,-1338,-446,-54,-614,-30,-1354,48,-6566,723,-2570,298,-165,136,-59,223,95,776,1520,-157,275,2914,-549,329,-682,278,-3352,411,-249,-2444,519,-1043,1980,-214,-95,-791,-99,-189,-226,-103,-3670,421,-955,275,-974,993,-792,608,-858,504,-756,311,-1074,254,-1541,179,-7792,854,-13914,1547,-4829,880,-1853,481,-1218,426,-773,524,-1289,1126,-2019,1733,-3478,3857,-4718,5343,-2225,3028,-861,1414,-445,1024,-193,914,-99,1399,11,1608,140,1711,209,969,407,1283,443,1007,549,1005,849,1147,1321,1561,1228,1205,1514,-1554,5497,5054,-8680,9358,-8200,9009,-7145,7824,-9982,10907,-13793,15109,-6918,7503,-8139,8923,-7163,7829,-11868,13014,-16983,18538,-8347,9097,-35641,38971,-9112,9980,-7726,8407,-18576,20348,-16154,17632,-7683,8407,-7973,8729,-8635,9484,-7126,7739,-4020,-3732,-1392,-1302,11948,-13169,11100,-12156,9673,-10499,7909,-8771,36,-447,-952,-1040,-3170,-2941,-5432,-4971,-2048,-1906,-864,-871,-522,-709,-372,-607,-444,-1028,-402,-1092,-232,-990,-150,-1182,-1,-1100,66,-933,189,-1125,197,-766,504,-1237,1623,-3482,1947,-4271,14,-339,-173,-208,-404,-77,-716,184,-843,165,-1099,85,-1142,2,-1252,-166,-1384,-395,-1130,-465,-6253,-2913,-960,2018,-6807,-3133,258,-545,-1360,-661,868,-1898,1309,-2803,2386,-5301,2563,-1863,3073,-6633,14343,-31266,5750,-12511,8291,-17989,7682,-16691,5034,-10972,4792,-10396,14130,-30771,7820,-16979,4212,-9195,2313,-4998,-364,-91,-5005,544,-12604,1436,-9270,1011,-10051,1131,-12099,1321,-6883,772,-3104,337,-1374,91,-955,-108,-1085,-296,-1152,-485,-1051,-719,-949,-891,-674,-897,-440,-838,-311,-713,-230,-947,-177,-1457],[3323150,7941328,-137,200,-383,960,-134,701,10,529,249,799,352,692,456,583,709,536,1196,526,1339,312,1570,159,2370,38,2642,-159,15626,-1687,10959,-1234,3653,-412,-5,-233,7010,-795,-27,-275,2731,51,2728,-96,11869,-1334,1856,-4004,1382,-3107,58,-303,-51,-174,-213,-96,-438,62,-26500,2941,-10748,1167,-12416,1369,-12710,1439,-4467,472,-468,273],[3313895,8122244,606,1208,867,1062,1100,1036,965,615,1027,551,980,340,1147,211,1208,102,1120,-64,1179,-299,1049,-465,1086,-742,914,-843,1012,-1269,1108,-1715,1695,-3060,23101,-50254,-55,-1671,89,-2964,-152,-230,-1112,488,-1198,404,-1685,415,-1224,151,-1334,-36,-1187,-104,-978,-213,-1388,430,-1083,-190,-1099,64,-1074,275,-796,439,-770,608,-581,583,-484,695,-3973,8756,-4646,10017,-6043,13156,-5009,10935,-4794,10386,356,1080],[3324104,8139835,-249,1275,-142,1378,112,1373,321,1264,581,1533,417,711,825,1084,3092,3303,1273,1223,3209,2772,2211,1606,1905,1063,484,-7,30154,-32937,7849,-8600,7414,-8084,8511,-9333,11349,-12415,16776,-18323,11100,-12139,6731,-7347,6380,-6941,5922,-6488,6234,-6811,1623,-2596,1143,-2118,1357,-3010,1047,-2688,839,-2492,806,-3106,2983,-13794,1843,-8395,461,-2358,395,-2484,42,-2117,-94,-1564,-213,-1139,-337,-967,-436,-647,-835,-491,-940,-426,-1424,-310,-1696,-157,-2138,-41,-2579,136,-4941,543,-16695,1878,-9361,1033,-11804,1272,-2512,326,-2530,452,-1769,437,-1428,516,-987,400,-871,906,-865,1182,-1271,2035,-1021,1862,-648,1473,-761,2173,-454,1660,-170,1019,133,1373,466,2128,682,2357,807,2269,1117,2940,210,970,99,760,15,719,-235,978,-322,789,3994,1867,-1847,3931,-1580,3566,-670,1389,-617,901,-560,582,-53,-549,-154,-272,-237,-207,-1452,-648,-1346,-650,-227,258,-560,583,-771,607,-9432,6643,-8952,6379,-6281,4400,-2291,1887,-1351,1212,-725,776,-965,1480,-1718,3018,-4746,10315,-4380,9547,-5863,12687,-5942,12943,-4420,9653,-3287,7091,-3915,8501,-1660,3757,-797,1434,-742,967,-3853,8415,-1025,2729],[3365054,7906543,-5163,1717,-9986,3289,-8871,2971,-6832,2273,-5109,1668,-2964,990,-902,399,-1044,719,-1060,953,-1097,1249,-611,1176,-403,1045,-232,1105,-63,1081,45,1205,256,1159,446,1134,918,1441,1510,1452,1334,917,7284,-843,14633,-1647,29476,-3254,3379,-385,9544,-1058,4034,-377,482,-242,542,-392,413,-516,827,-1762,9020,-19639,3013,-6535,3164,-6904,-3093,1154,-5105,1837,-4498,1550,-7126,2386,-9313,3106,-9965,3288],[3428586,7870750,-4300,9376,-30,931,243,524,346,374,5526,-2015,1302,-513,8285,-4757,1737,-966,1002,-676,582,-562,471,-750,1826,-3930,5010,-10892,4481,-9803,2151,-4635,840,-2429,613,-2171,245,-1486,-32,-571,-393,-585,-1035,-974,-1309,-926,-1692,-982,-1601,-709,-2919,-978,-1486,-267,-486,52,-669,416,-718,777,-12188,26589],[3380707,8004903,-519,-561,-556,-307,-2030,-975,-7583,-3510,-340,-77,-231,68,-185,151,-9816,21379,-4077,8843,-4765,10421,-5294,11491,-2920,6365,-65,437,54,592,317,-6,7,338,306,523,347,395,477,314,902,513,1216,484,914,214,1293,101,1246,-109,1391,-282,1051,-359,983,-570,919,-632,1060,-931,1495,-1469,1388,-1488,3385,-4300,1295,-1888,1064,-1841,1056,-2201,1824,-4036,1112,-2625,1002,-2813,1054,-3386,865,-2218,1742,-3908,3510,-7582,3548,-7774,2049,-4442,28,-741,-186,-822],[3432298,7928977,-543,534,-431,644,-283,661,-130,913,-4,847,97,653,286,524,582,560,664,388,1000,298,1297,291,1526,118,2011,45,2305,-110,2683,-244,10662,-1207,10938,-1213,2955,-376,2150,-424,1895,-482,1806,-692,1192,-722,664,-649,512,-835,238,-809,-35,-698,-120,-738,-421,-923,-476,-540,-748,-467,-29392,3253],[3406754,7931814,-5694,606,-544,328,-499,433,-329,472,-2090,4486,916,426,1129,380,1146,167,1526,139,2053,1,1627,-138,1792,-332,2146,-593,1575,-603,523,-307,582,-561,991,-1247,1375,-2144,1264,-2522],[3396183,7813570,1671,5030,522,-106,412,-24,334,25,-819,-2856,-57,-444,137,-320,534,-264,3275,-1351,2218,-965,979,-258,612,-1155,58,-271,-85,-268,-291,-295,-494,-70,-1111,6,-900,193,-1118,467,-4241,1433,-738,396,-452,422,-276,449],[3394660,7953328,4222,-2687,8744,-6121,605,-435,-6,-317,-175,-272,-706,-367,-1320,-439,-1698,-263,-1525,-33,-2094,42,-1459,72,-1664,350,-1496,369,-965,273,-3266,7048,-2656,5831,273,58,275,-6,690,-416],[3401972,7831030,4865,14736,2119,6496,153,230,236,164,191,39,210,-68,166,-172,669,-1495,3185,-6856,870,-1986,1109,-2773,559,-1662,316,-1149,209,-1210,29,-636,-56,-718,-242,-440,-777,-767,-1011,-847,-1415,-882,-1648,-941,-2415,-1200,-4293,-1988,-749,-387,-580,-454,-671,-728,-592,-1025,-247,-736,-145,-907,-40,-930,116,-553,160,-490,-25,-189,-174,-209,-705,-366,-1214,-399,-849,-111,-466,-32,-274,90,-167,130,-81,171,634,2040],[3393742,7832225,-124,193,-58,234,1124,3321,1644,4962,2771,8451,1733,5172,1814,5555,852,-271,-909,-2616,1056,-354,878,2617,788,-254,-2299,-7049,-3444,-10343,-3430,-10422,-804,270,862,2623,-1073,338,-877,-2585],[3411633,7862888,1915,5823,2679,8073,246,630,236,185,296,-27,258,-89,4013,-8751,6349,-13797,6895,-15036,5821,-12644,-441,-716,-711,-599,-2510,-1749,-3419,-1625,-2553,-711,-786,-132,-996,-86,-697,77,-730,523,-1014,1184,-1478,2272,-1610,3101,-2415,5190,-2920,6344,-3245,7090,-2878,6322,-785,2047,-478,1491,632,1976,894,2374],[3405018,7921980,-751,1609,-74,510,-12,487,264,502,324,332,385,183,8593,-954,5681,-622,2410,-5085,1162,-3261,378,-1235,147,-1103,-362,-1178,-2142,-6602,-2750,-8431,-404,-1156,-279,-206,-360,28,-305,283,-10403,22681],[3468070,7912467,-1847,-323,-1780,-70,-1841,-6,-2326,89,-11865,1358,-2912,418,-2003,379,-1307,258,-1556,497,-1155,468,-796,417,-1208,956,-538,624,-485,1153,-254,1042,-44,953,191,1096,440,318,12353,-1347,17166,-1908,2035,-2484,309,-450,116,-532,-34,-634,-166,-906],[3455349,7810790,-6150,13395,-41,1460,1338,1285,816,577,1951,1251,1604,878,1259,525,468,97,634,-13,548,-116,651,-267,1210,-871,1732,-1198,711,-459,1111,528,486,-31,377,-177,289,-344,7425,-14768,1591,-3251,934,-1945,398,-1277,182,-1485,-133,-1352,-254,-1095,-473,-1430,-484,-921,-740,-1001,-1015,-1038,-1009,-721,-1175,-569,-1257,-398,-1125,-168,-1080,-63,-1034,148,-1158,319,-1091,445,-732,459,-795,625],[3395520,7976131,4541,-9833,1071,-2539,1022,-2877,390,-1659,245,-1528,-103,-929,-142,-759,-199,-420,-575,-200,-1017,-64,-1224,194,-1073,296,-1069,529,-4610,3330,-1500,1215,-1517,1363,-1308,1275,-1655,1895,-1240,1506,-1607,2191,-1232,1908,-881,1308,-5778,12665,-4362,9419,-152,976,9,487,199,419,563,645,1998,1505,1050,614,4656,2150,551,52,487,-9,547,-117,713,-353,730,-543,850,-885,1093,-1397,1454,-2421,777,-1369,2921,-6323],[3404248,7978603,1155,-1483,1169,-1865,1225,-2246,2069,-4486,2392,-5253,748,-1771,762,-2132,489,-1999,222,-1591,-1,-1101,-142,-780,-243,-482,-348,-480,-323,-268,-257,-143,-297,-58,-424,-55,-444,30,-400,114,-630,245,-750,587,-1327,1381,-864,1202,-1414,2335,-1163,2181,-1479,3310,-1927,4165,-952,2135,-563,1472,-660,1917,-533,1915,-225,1465,-18,1185,144,886,309,650,304,375,602,454,574,136,529,-10,756,-291,835,-566],[3509813,7957101,-797,-703,-767,-260,-911,-45,-823,101,-925,293,-985,486,-1085,762,-1520,1236,-1933,1753,-2052,2157,-1096,1292,-2154,2371,-1421,1954,-1294,1951,-1039,2010,-691,1474,-741,2068,-573,2042,-586,2446,-931,4251,-1062,6158,-1008,5712,385,334,3955,-4333,6629,-7200,15511,-16985,420,-1323,117,-1568,-88,-1226,-176,-1393,-300,-1285,-455,-1578,-425,-1134,-572,-1089],[3513260,7906571,-1242,342,-735,269,-502,306,-538,625,-427,876,-213,999,-96,2583,28,360,199,419,283,375,375,235,13239,-1449,12922,-1465,10685,-1144,12881,-1400,553,-358,479,-412,494,-708,304,-662,154,-765,-17,-825,-182,-652,-439,-775,-586,-729,-642,-389,-598,-284,-680,-135,-1228,-39,-2582,30,-1986,125,-2049,210,-4857,520,-28759,3156,-1878,270],[3430620,7884508,-1264,692,-2038,1295,-1487,1045,-1375,1075,-1761,1606,-1549,1433,1848,5635,2278,6768,652,860,514,292,493,85,539,-43,473,-136,361,-213,249,-259,383,-706,2845,-6168,1460,-3187,1046,-2449,771,-1936,659,-1950,502,-1882,166,-1242,13,-952,-62,-697,-86,-348,-199,-424,-719,-224,-869,160,-2580,1178],[3422727,7936273,382,34,442,-136,436,-410,826,-1011,781,-1137,738,-1222,1545,-2876,-6905,709,-541,465,-299,662,-219,703,-30,614,103,929,313,819,306,524,455,498,535,286],[3426235,7943633,231,471,406,468,419,310,1121,485,1181,310,1352,147,1604,79,1476,3,2093,-105,2883,-296,3959,-428,807,-112,1834,-354,1754,-384,1073,-339,1369,-582,1006,-513,564,-376,482,-454,246,-401,181,-480,10,-302,-97,-887,-184,-456,-423,-516,-530,-354,-705,-319,-973,-251,-1291,-260,-1400,-147,-1857,-10,-1887,85,-2361,206,-5446,648,-1977,357,-1817,401,-1089,324,-977,353,-1211,532,-846,572,-530,487,-370,531,-179,606,-21,541],[3424695,7921268,50,1438,404,678,5617,-641,547,-1755,373,-1425,151,-2014,-5850,625,-637,944,-465,1088],[3387732,8008535,585,-393,966,-358,1306,-301,549,-53,445,33,362,120,1459,-3246,910,-2091,820,-2408,452,-1766,73,-551,-38,-846,-220,-1498,-460,-1853,-569,-1978,-1142,-3151,-1515,2569,-714,1326,-1827,3888,-2312,5020,-2819,6150,2885,1382],[3518823,7785092,4108,1882,1156,-2499,-4901,-2219,-2585,-1504,-2917,-1434,-3000,-1606,-3749,-2528,-7725,-5338,-2783,-1912,-1916,4212,8578,3958,1570,732,-377,966,6673,3008,-215,535,6713,3120],[3390810,8018956,-1105,-510,-2890,6311,-2326,5126,2060,-1756,1153,-1070,574,-678,709,-1046,842,-1541,978,-1876,1110,-2450],[3586662,7897518,-5743,622,-248,-1815,-1351,176,57,511,40,34,159,1393,-605,694,-1519,159,-17,-113,-7672,898,-647,423,-1040,894,-1232,1958,-367,663,-404,982,-123,1251,210,1732,8257,-906,668,5912,-8467,974,256,2219,69,1353,-82,1187,145,460,302,312,343,205,724,218,784,90,889,-18,10684,-1207,1019,-1925,449,223,-429,750,-99,383,133,272,236,144,699,49,552,95,597,200,706,409,772,513,356,-176,165,-215,59,-234,-322,-2364,12725,-1430,365,-228,122,-272,24,-382,-1186,-8515,-828,-5713,-62,-479,-211,-249,-242,-170,-286,-58,-9027,1021,-92,-680],[3568399,7892255,6072,-623,-79,-786,-8379,922,956,410],[3489388,7960980,397,817,525,879,278,375,485,450,775,-126,851,-287,833,-445,862,-525,595,-440,-649,-670,-1504,-1430,-341,-390,-182,-346,-194,-186,-808,63,-9,334,-524,26,-48,-632,502,-343,760,-63,62,-81,12,-206,-130,-1126,-354,-3405,-1053,544,-593,504,-385,563,-285,831,-367,1484,-91,1017,47,777,214,1170],[3382309,8010896,-1350,2895,-3326,7240,-1031,2433,-580,1663,-456,1532,-333,1340,-149,1019,-19,1185,100,781,245,609,306,502,282,333,428,224,425,97,572,10,632,-118,650,-309,813,-630,849,-906,1031,-1375,861,-1372,1161,-2266,2074,-4231,2171,-4699,-1433,-2892,-268,-672,-55,-655,74,-551,282,-704,732,-1518,-776,-703,-2563,-1156],[3394970,8007111,-669,1467,2066,927,681,-1633,467,-1279,323,-1292,291,-1339,-41,-459,-163,-1013,-279,-1248],[3395875,7987002,242,990,504,1915,652,1934,828,2248,2476,-5298,2008,-4378,-1057,85,-2067,337,-2357,619,-1471,558],[3399423,8009182,-638,1433,1651,777,89,-304,52,-572,-64,-808,-211,-1059,-241,-900],[3372009,8033607,-2262,6727,5619,-3953,-1058,-518,-739,-430,-597,-512,-455,-530,-261,-328],[3394174,8020532,-1611,3571,3230,-2779],[3501255,7942388,130,1037,791,-143,1375,-297,1199,-373,820,-271,755,-348,486,-295,-622,-131,-1066,-137,-954,-108,-3043,29],[3515111,7930549,-1019,640,-530,455,-385,610,-243,561,-374,1118,-82,668,-128,1542,-55,1192,1408,-203,1644,-350,1389,-377,931,-272,566,-266,626,-457,1062,-862,1341,-1169,1168,-1150,1336,-1440,1195,-1357,713,-823,108,-193,-2360,253,-2753,420,-1977,373,-2163,567],[3511539,7923751,527,943,564,708,472,308,683,283,1106,295,1337,185,1800,70,1671,-54,5050,-355,7284,-844,12606,-1373,5722,-643,3335,-426,2384,-365,1856,-355,1704,-499,1260,-491,962,-548,750,-586,534,-815,404,-961,86,-996,-166,-928,-397,-796,-434,-542,-516,-381,-15212,1736,-13810,1481,-12712,1397,-8761,1042,-419,363,-285,535,-94,636,116,506],[3481361,7910403,-670,394,-582,520,-740,1073,-427,897,-102,1251,-26,804,167,949,284,460,366,289,608,272,25930,-2866,424,-462,161,-427,-10,-507,-978,-3409,-568,-877,-836,-555,-767,-239,-1208,-103,-2497,8,-1690,139,-11361,1222,-1497,241,-2465,557],[3497999,7863279,319,1934,2672,-1951,-2646,-4841,1565,-855,-613,-1033,-2034,1172,254,2233,627,-262,524,1257,-986,412],[3493834,7877092,-92,-933,-779,431,67,591],[3496483,7921904,-3521,403,-11318,1220,-418,384,-289,408,-114,637,16,804,141,695,313,840,393,627,584,602,686,452,917,363,978,234,1168,189,2139,105,2538,-72,2747,-245,2702,-308,2343,-322,2234,-446,1978,-548,1512,-601,1026,-550,666,-542,537,-667,365,-790,109,-891,-38,-846,-205,-757,-394,-649,-561,-517,-433,-220],[3581304,7892700,-1508,163,121,1062,99,181,176,99,208,60,230,-5,847,-80],[3469644,7942121,1963,-245,1898,-355,1848,-450,1561,-523,1023,-433,706,-395,703,-570,419,-484,152,-337,-39,-332,-53,-285,-351,-897,-327,-470,-517,-482,-515,-339,-1023,-376,-1260,-292,-1193,-135,-1303,-69,-1778,-28,-1935,70,-1916,197,-1806,211,-1724,304,-1121,244,-1122,245,-1232,342,-1023,417,-1164,531,-673,442,-515,455,-294,387,-168,352,-101,463,50,951,168,441,440,578,579,370,911,347,1499,319,939,156,811,79,2714,-23,1094,-37,1062,-69],[3486161,7934232,-828,620,-388,468,-90,272,-56,382,37,269,368,929,279,439,583,575,642,400,880,316,1100,248,1304,132,-236,-2280,-261,-328,6546,-813,129,457,1580,1207,1580,1238,1945,-356,1549,-301,1074,-276,1103,-387,975,-448,769,-428,562,-471,435,-485,137,-304,9,-334,-70,-316,-368,-961,-344,-516,-532,-450,-658,-352,-689,-320,-1260,-324,-1511,-160,-1731,-45,-2046,57,-2267,140,-1932,214,-1694,240,-2007,421,-1752,463,-1593,524],[3465748,8015149,-644,3748,342,292,6214,-6748,5300,-5861,1560,-2574,1244,-2352,994,-2136,1127,-2922,817,-2513,769,-2851,755,-3528,452,-2781,171,-2056,-33,-1608,-153,-1351,-229,-863,-240,-355,-298,-79,-315,112,-5987,6447,-3107,3384,-1508,1871,-1174,1590,-637,944,-511,899,-463,1194,-937,2897,-821,3423,-1496,6654,-547,3375],[3473365,7980975,-561,1556,-497,1618,-336,1170,-213,1020,-32,488,152,230,235,79,232,-47,228,-194,869,-991,1115,-1398,845,-1138,615,-1028,511,-878,363,-917,257,-894,155,-702,-48,-316,-133,-294,-366,-289,-811,-365,-318,-14,-252,111,-418,262,-371,452,-450,834],[3495297,7956434,291,280,-1242,1421,-322,-247,-309,419,-89,335,55,348,230,408,502,482,921,807,499,355,2385,-2175,902,-922,1398,-1536,2967,-3202,1459,-1648,122,-272,-288,-121,-1492,14,-1380,59,-2011,215,-2253,2410],[3502823,7946269,-1142,39,215,2027,824,-80,996,-195,1437,-377,1135,-388,519,-201,597,-329,-1052,-233,-971,-124,-1256,-102]],
  LSZI: [[-1092016,8529817,296,-1085,9758,2666,-593,2169,-9757,-2666],[-1080302,8534504,-782,-224,333,-1165,1878,537,75,-263,1137,324,-580,2032,-2226,-654],[-1128467,8528778,51379,13494,-1474,5664,-51457,-13453]],
  LSZJ: [[-7677497,5042852,-1264,-535,604,-1429,3793,1605,-604,1428],[-7673068,5043569,480,203,51,-122,2060,871,-762,1802,-2060,-871,187,-441,-480,-203],[-7670108,5044641,913,386,-57,135,459,194,-368,869,-1371,-580],[-7667651,5047750,-1411,-596,592,-1400,1411,596],[-7663139,5046922,3009,1303,-738,1705,-3009,-1304],[-7684611,5032873,-1695,-777,1223,-2661,9973,4592,7916,3672,8065,3701,8434,3910,7881,3606,8484,3925,-1190,2644,-33836,-15621]],
  LSZK: [[5005343,7002714,889,-775,730,838,-889,775],[4992818,7011483,-57,55,-2623,-3068,-1991,-2473,-4846,3232,-8664,5696,-17340,11471,-9492,6332,-441,199,-253,37,-350,-41,-320,-152,-291,-248,-1227,-1833,-120,-442,7,-428,324,-483,656,-528,9438,-7192,10669,-7728,18052,-12663,-2372,-2876,5254,-3775,3155,-2298,2020,-1508,2589,-2128,8835,10577,712,567,706,318,-1707,1274,76,654,1756,2103,-2324,1510,-251,-259,-8011,7726],[4966701,7014174,-7381,5239,-6309,4675,-6433,5022,-320,523,467,688,9103,-5958,12350,-8151],[4970636,7011358,-3257,2287,1454,2135,4242,-2792,13415,-8922,-2139,-2391,-5572,3965]],
  LSZL: [[5840306,-6490845,228,-1897,50,-168,782,117,232,326,22940,4294,18342,3476,1379,226,288,-42,381,-100,366,-246,244,-335,125,-360,252,-1989,1418,171,-159,1286,782,90,809,143,401,177,270,285,190,274,114,381,103,514,9,463,44,237,95,130,161,90,530,55,145,-42,77,-108,889,128,121,130,121,64,530,69,171,-43,117,-95,942,153,94,91,134,76,279,61,300,34,136,-56,125,-108,41,-186,276,-2109,798,99,-250,2062,25,211,77,147,139,82,330,57,307,25,147,-66,93,-97,59,-213,242,-2064,804,99,-202,1829,-31,424,96,196,174,90,318,46,-103,782,-371,8,-196,83,-90,134,-192,1631,-7,344,96,156,200,89,451,57,-58,425,73,355,205,300,187,102,2360,310,636,41,263,-45,798,-426,303,-99,264,-18,7875,968,-207,1655,100,13,-345,2701,-2853,-365,-1422,-216,-3737,-464,-393,3078,-119,-15,-131,874,210,450,216,229,35,147,-18,159,-104,108,-473,168,-357,-956,-66,-93,-85,-31,-424,-44,-93,668,78,158,-29,169,-103,140,-168,35,-170,-39,-119,-124,-3,-138,71,-149,83,-108,71,-657,-827,-100,-258,344,-7,169,-81,160,-115,66,-138,3,-139,-61,-108,-104,-24,-147,40,-149,125,-98,126,-45,165,-225,-1177,-124,140,-1078,65,8,345,-2697,3710,474,79,-631,-5991,-744,5,-42,-3453,-429,-1691,-194,1484,761,2880,1742,660,727,939,934,139,39,112,-25,-130,1008,-1909,-2087,-323,-290,-973,-541,-201,14,-225,407,26,253,-92,139,-147,46,-159,-18,-162,-135,-56,-157,-440,-309,-360,-35,-470,316,-114,119,70,347,-200,47,-71,-254,-1558,1300,-173,1249,-2302,-314,-70,543,-3827,-493,129,-1004,212,27,267,-2069,3615,464,-57,443,2316,295,1085,-895,68,-176,-171,-597,-144,-304,-162,-187,-246,-112,-583,-94,-722,-81,-221,57,-219,142,-684,-100,-42,341,-1666,-209,-14,108,-2756,-355,-36,257,-992,-140,101,-717,-4026,-565,174,-1244,1080,151,102,-722,1494,210,-127,907,1452,204,126,-898,204,29,275,-1962,533,70,194,-1985,-6322,-806,-264,27,-200,46,-199,89,-414,452,-530,-63,372,-410,7,-190,-129,-104,-1400,-217,-226,1748,-1229,-158,277,-2151,-1175,-173,-120,922,-1833,-236,172,-1335,119,16,108,-860,265,27,212,-5,136,-76,61,-129,192,-1485,-66,-168,-140,-103,-19127,-3619,-6539,-1264,-885,84,-789,188,-668,330,-1892,1321,-597,541,-322,443,-228,507,-341,2797,1022,1362,1144,160,113,-842,1581,201,166,-1380,1576,207,-422,3183,11252,1398,110,-2528,-784,-48,104,-2224,1950,173,-137,2150,-710,-38,-107,2569,6645,842,-408,3194,763,106,-179,1298,-750,-103,-422,3309,109,13,-521,4109,151,15,-23,147,-782,282,-220,102,-197,139,-639,555,-303,425,-108,198,-378,1221,-7398,-925,-3070,-354,-232,1727,-360,-48,-144,1070,1457,193,-109,825,-2244,-293,-230,1743,-1360,-178,256,-1943,574,76,65,-494,-1080,-145,311,-2308,-17,-224,-95,-117,-187,-63,-4057,-527,-464,-31,-209,97,-102,200,4,199,111,275,257,299,295,206,399,85,543,68,427,-498,499,-181,1591,206,595,649,-164,1048,-691,504,-1604,-180,-442,-296,-337,-636,-520,-64,-206,-1,-232,31,-247,90,-204,109,-193,158,-215,321,-573,-78,380,-3147,1033,-7908,37,-509,-53,-268,-164,-299,-194,-186,-286,-169,-756,-91,-342,73,-301,151,-258,323,-164,440,-263,2055,-634,5342,-1294,10180,52,205,148,283,187,195,241,146,342,80,5208,1001,2175,387,3584,669,4780,936,12213,2323,6266,1211,2828,526,942,153,211,-17,196,-123,232,-282,114,-294,326,-2889,407,-3095,-62,-293,803,-12,-122,299,-775,6236,17,296,154,336,226,186,575,179,1678,298,11416,2158,626,92,2252,-1695,303,-197,262,-90,329,15,6839,1282,-361,1963,-1522,7700,-32857,-6316,-24734,-4732,-21266,-4048,1901,-9678,5487,1094,1056,187,310,100,247,143,324,375,1494,2202,215,207,300,153,510,117,2124,402,221,-47,210,-109,198,-153,123,-182,87,-435,2183,-17882,-112,-262,-140,-204,-177,-139,-192,-84,-263,-58,-3540,-437,-333,14,-197,68,-204,115,-187,138,-165,83,-174,43,-182,20,-191,-28,-200,-76,-169,-123,-130,-140,-107,-189,-59,-197,-12,-198,28,-183,60,-168,100,-153,124,-137,180,-131,181,-67,198,-20,215,12,191,60,322,215,115,189,114,132,297,177,215,43,3675,451,182,-4,190,-43,197,-84,172,-122,124,-145,83,-171,832,-6555,272,-2280,179,-1147,179,-758],[5841571,-6491186,-279,330,-177,305,-76,518,-39,437,72,62,167,21,135,-27,2198,-1567,-47,-356,-604,-91,-453,-7,-442,120],[5842469,-6482285,-1213,-122,-1156,850,-221,1727,-63,848,76,475,221,471,337,351,375,204,1092,169,330,-46,262,-111,261,-178,233,-269,125,-333,529,-3869],[5892217,-6479730,127,-24,135,-119,69,-234,201,-1633,-25,-180,-66,-125,-107,-83,-213,-70,-372,-35,-147,46,-135,108,-71,139,-57,319,-146,1219,5,222,46,169,119,135,128,71],[5824447,-6458617,-243,5,-263,101,-219,131,-165,204,-112,246,-126,563,-288,1508,38,296,104,201,155,204,338,239,14690,2761,7143,1379,252,-62,283,-164,165,-215,111,-256,360,-2134,-16,-243,-79,-242,-141,-198,-172,-113,-298,-100],[5872904,-6485861,-172,-10,-171,57,-78,94,-61,226,-149,1167,17,171,82,131,173,76,597,80,-57,464,45,251,109,170,214,141,253,61,1166,135,199,10,183,-97,143,-108,89,-174,140,-968,100,-928,-3,-185,-56,-144,-174,-116,-319,-73],[5887846,-6480860,66,83,107,72,328,36,158,-35,125,-129,60,-181,156,-1199,-4,-190,-88,-147,-170,-81,-224,-59,-138,-8,-125,87,-81,161,-68,308,-130,933,-6,191],[5896110,-6479236,159,-14,125,-66,82,-129,58,-286,163,-1358,6,-243,-45,-158,-119,-125,-181,-49,-414,-66,-168,35,-136,98,-82,150,-75,467,-134,1240,3,159,77,147,108,93,160,60],[5869977,-6475858,-1872,-234,229,-1832,1872,233],[5870866,-6478510,-26,-1688,1693,-26,26,1688],[5876974,-6466351,347,-2806,4431,547,-349,2832,866,113,-25,2698,-2453,-321,-330,19,-205,124,-95,121,-87,292,-719,5027,-595,12,194,-1538,522,-3674,-30,-171,-84,-210,-174,-142,-253,-61,-2491,-268,282,-2412,-40,-5,33,-340],[5867887,-6474336,-261,-32,277,-1012,1859,509,-140,513,164,20,-231,1852,-1870,-233],[5871517,-6477976,1049,-16,29,1826,409,-6,26,1722,-409,6,26,1654,409,-6,26,1721,-409,7,26,1635,409,-6,26,1739,-1458,23],[5899471,-6444270,-15464,-2941,-5820,-1132,-296,16,-304,123,-219,194,-153,268,-458,2002,-5,240,58,263,132,241,140,156,221,142,12336,2312,9347,1816,261,-35,231,-100,188,-151,164,-236,98,-383,164,-850,-2388,-451,84,-425,2379,430,92,-689,-48,-306,-121,-209,-205,-187],[5886774,-6477305,-133,1033,1897,238,256,-2062,-1887,-243],[5883681,-6482610,161,-1207,-7434,-1386,-144,29,-131,95,-75,200,-266,1950,17,184,96,144,134,116,928,114,245,339,5304,675,264,-18,289,-86,391,-312,101,-226,-1511,-169,149,-1153,1140,136,-69,543],[5856489,-6463799,1839,-27,15,1077,957,-14,51,3573,-437,7,25,1734,-1234,17,-25,-1733,-107,1,-48,-3281,-1016,15],[5874586,-6471717,-881,19,-37,-1733,1695,-37,37,1733],[5860820,-6460103,-28,-1561,906,-16,2,152,1149,-20,22,1271,-1148,20,3,138],[5848545,-6453996,-231,47,-200,99,-175,194,-122,267,-160,490,-336,1689,36,211,78,231,142,240,378,256,13633,2559,13184,2555,283,-23,220,-78,220,-153,165,-204,111,-246,339,-2101,-15,-243,-100,-242,-163,-208,-236,-154,-288,-100,-7136,-1340,-19415,-3740],[5890246,-6482458,-189,-12,-147,35,-167,109,-71,150,-165,1304,25,180,98,135,181,71,382,55,169,-13,136,-67,103,-171,174,-1368,-24,-106,-76,-136,-129,-92,-224,-70],[5915175,-6511754,315,-1255,7277,1827,-316,1256],[5893739,-6481940,-114,108,-59,202,-198,1771,56,158,118,103,171,50,403,66,138,-3,146,-77,103,-139,220,-1698,-3,-180,-35,-136,-76,-105,-128,-82,-255,-58,-276,-26],[5835889,-6507353,19691,3777,29418,5594,19625,3694,-576,2952,-68713,-13086],[5839763,-6517518,-1856,-355,562,-3000,39980,7698,19116,3628,9613,1789,-589,3070,-9559,-1873,-19038,-3669,-19674,-3735]],
  LSZM: [[7317297,3770532,-493,-286,-572,-74,-654,98,-609,245,-417,347,-307,514,-196,787,1880,8343,2453,10532,568,899,368,416,470,202,510,117,359,-29,421,-114,440,-220,478,-433,203,-470,111,-764,-79,-823,-1253,-5520,-2291,-9837,-627,-2823,-310,-671],[7323217,3771858,1773,7769,-1811,438,-692,310,-501,349,-326,641,-155,723,1553,6783,216,1265,-1,1037,-232,1084,-510,963,-702,881,-791,651,-817,418,-863,258,-3837,827,-2653,-11524,-4602,-19786,-3969,-17274,-7286,-31492,-12702,-55117,-9989,-43033,4642,-1034,511,2276,-162,363,-157,616,-4,681,4375,18962,1256,5689,964,345,2566,-543,335,-197,121,-277,-3704,-15968,-1923,-8405,-715,-2849,1021,-238,2676,11493,2817,12239,3023,13272,1527,6530,674,3055,307,544,434,499,406,204,510,117,655,-56,582,-11,-118,1391,-393,79,-482,242,-414,474,-282,683,-5,846,5607,24395,284,438,364,205,318,36,2626,-626,-259,-1121,793,-155,1530,-354,90,387,1127,-261,79,9,54,234,1632,-378,498,2153,-2262,524,289,1317,-2666,585,114,551,1173,-267,266,1176,1714,-394,1423,6195,-4130,948,320,1532,4151,-932,543,2505,153,-35,305,1329,-154,35,346,1508,153,-35,168,734,-154,35,350,1535,-4237,945,-31,-139,-2186,474,7630,33129,325,375,320,141,318,-6,1538,-327,1119,4105,-1494,452,-440,221,-245,449,-76,404,2596,11376,243,524,279,309,334,165,442,70,338,-59,407,-180,309,-306,180,-378,57,-438,99,-372,193,-242,272,-193,732,-242,738,2858,687,9,563,354,414,71,491,-41,7901,-2538,8957,-2972,7160,-2269,13357,-4329,346,-166,154,-225,95,-241,426,986,266,974,-521,-328,-335,-88,-332,38,-9114,3007,-11133,3634,-8974,2876,-8421,2771,-1624,476],[7316239,3768416,350,-494,279,-852,-10,-508,-1646,-7225,-1526,-6467,-373,-691,-431,-372,-618,-242,-531,-74,-675,119,-480,306,-416,368,-308,472,-179,575,3169,13587,740,1001,494,392,535,307,616,114,528,-74],[7301837,3701575,-424,-1832,-344,-1326,-219,-356,-300,-205,-381,7,-2211,510,-399,177,-227,280,-162,384,2063,8995,9586,41457,647,601,492,286,552,74,613,-34,546,-201,459,-327,308,-492,181,-448,54,-488,-99,-697,-4766,-20475,-2596,-11333],[7272240,3646751,1812,-404,557,2502,-1812,403],[7285919,3646405,-770,672,4215,18242,392,564,431,372,660,241,635,9,632,-140,482,-285,351,-409,241,-682,51,-614,-2203,-9670,-2012,-8573,-238,-249,-255,-59],[7293387,3667588,-786,-196,-635,34,-588,223,-500,370,-349,578,-261,704,1781,7604,2008,8707,2396,10527,287,465,268,193,319,86,370,-20,1979,-408,356,-176,227,-280,120,-341,-7,-380,-6070,-26396,-312,-798],[7301522,3690860,-274,-1155,1919,-455,274,1154],[7304938,3693889,155,748,2916,-640,-232,-1001,-1722,398,-96,-416,-647,179,-502,116],[7311185,3694553,-216,-917,2081,-490,579,2458,-914,215,100,425,-1167,275]],
  LSZN: [[3114482,5487345,2297,-1014,900,-240,1045,-116,10247,-284,-6,-1344,-2408,34,-17,-1212,2419,-34,-2,-571,393,-7,-30,-1730,4922,-84,1640,6,4731,-82,31,1767,-67,1,64,1055,242,217,164,251,165,330,176,854,194,186,287,58,28174,-736,1365,36,432,134,355,295,212,313,136,442,126,2939,22,1889,-9836,243,-21573,589,-28492,727,-10073,280,-54,-1951,-12,-1180,85,-478,199,-417,326,-355,454,-279,791,-159,8758,-159,681,-61],[3117550,5486791,-662,252,-1526,681,-867,303,-680,125,-713,45,-7726,154,-1046,117,-441,167,-281,244,-167,352,-57,351,40,396,214,360,500,218,8520,-169,19386,-482,167,-136,124,-161,27,-255,-135,-2791,-179,-202,-303,-74,-13658,384],[3135893,5484434,33,1004,227,88,1137,-9,2525,-90,488,-49,196,-110,128,-228,-18,-250,-141,-447,-245,-313,-227,-114,-346,-113,-900,-8,-1059,576,-344,34],[3133040,5486445,-68,87,-59,207,65,2459,39,364,99,205,261,127,7772,-234,30125,-791,434,-300,185,-274,58,-287,-39,-1935,-166,-394,-291,-232,-351,-120,-334,-41,-8598,235,-12041,288,-16719,492,-301,53],[3104725,5493679,7910,-190,16118,-441,14002,-280,20072,-559,7929,-199,58,2897,-7809,195,-20092,561,-13902,337,-26183,702,-80,-2976]],
  LSZO: [[756766,4974201,2472,335,-879,6477,-1455,-195,-72,496,-1155,-157,125,-917,130,14],[780755,4985792,-997,-149,132,-886,1994,297,-132,886],[782830,4982942,-105,373,-1391,-392,310,-1105,1052,296,278,-1107,1195,301,-467,1853],[786822,4974613,1192,-5248,2028,461,-2384,10497,-2028,-461],[774616,4963783,-8198,19368,-3860,-557,3860,-9363,5270,-12326,5638,-13763,5190,-12365,3995,1389,-5414,12369],[785522,4958889,-2187,5434,-3616,8881,-4605,11028,-3507,-740,772,-1904,3668,-8644,3650,-8787,7899,-19363,3602,738,-4218,9734]],
  LSZP: [[-6175879,3973558,1149,-1467,3667,2871,-1149,1467],[-6169242,3978369,1378,-1708,2618,2113,-1160,1436,-1151,-929,-219,271],[-6206581,3929374,-1447,-1331,1763,-1847,7276,6641,7372,6825,7114,6432,17317,15940,3975,3585,3291,3175,4554,4143,-685,807,-959,998,-7585,-6873,-14354,-13182,-14606,-13330]],
  LSZQ: [[-8108494,7365586,16,-202,634,-1744,4348,1471,7454,2468,37053,12345,7077,2335,19915,6643,-660,1922,-2570,1327,-587,271,-486,103,-561,-30,-501,-104,-4959,-1650,-473,167,-163,156,-1283,3408,-3081,-1048,-129,-18,-79,63,-658,2102,-1460,-467,-584,322,-559,138,-535,60,-549,-27,-1297,-396,-81,235,-3091,-1028,-248,-255,-8,-450,-418,-353,102,-316,-1479,-873,-644,-255,-7335,-2382,1706,-5557,61,-376,-64,-169,-304,-236,-13235,-4365,-6706,-2259,-5700,-1874,-5502,-1848,-4090,-1347,-3630,-1212,-1110,-423,-452,-271,-382,-376],[-8107122,7366149,99,237,1496,2022,594,599,400,251,7447,2451,5095,1732,899,282,362,-59,224,-222,418,-1418,-18,-352,-142,-291,-13005,-4295,-3696,-1204],[-8088886,7371832,-300,122,-224,211,-246,648,-243,844,7,311,159,194,11266,3752,18346,6045,7134,2374,217,-56,202,-295,494,-1243,43,-415,-125,-258],[-8054648,7387228,-306,912,-7,170,25,179,78,178,740,1419,59,-31,266,332,218,190,248,116,291,51,187,-13,450,-130,35,70,1690,-786,155,-162,351,-949,7,-222,-47,-221,-131,-167,-161,-134,-3318,-1117,-189,-24,-169,10,-161,44,-153,98],[-8051295,7384723,-169,397,-413,1139,-14,290,76,185,168,101,8463,2813,4718,1594,1453,468,469,43,414,-61,454,-154,1757,-937,163,-159,1,-258,-5124,-1720,-12034,-3984,-219,95],[-8048915,7388619,-254,94,-200,169,-124,206,-143,486,56,253,119,202,209,199,1451,469,179,9,215,-93,201,-169,110,-231,106,-409,-5,-267,-55,-177,-143,-150,-272,-173,-1182,-411],[-8045665,7389690,-203,54,-201,144,-137,181,-179,589,4,203,94,215,221,199,1439,469,204,22,203,-55,177,-118,148,-232,166,-639,-43,-216,-131,-188,-233,-148,-1363,-483],[-8050242,7391390,-220,759,214,202,428,683,370,-1194,48,-245,8,-148,-88,-146,-182,-113,-371,-46,-95,55],[-8051869,7394824,284,56,311,35,236,-18,-1088,-799,-430,-525,-311,941],[-8043201,7393994,433,189,575,-79,407,-293,39,489,367,475,435,171,-371,293,-241,561,82,466,-466,-194,-596,75,-401,304,-40,-469,-395,-526,-409,-167,374,-264,247,-584]],
  LSZR: [[10982329,8259942,77,-120,35,-226,-50,-501,-73,-343,-97,-236,-137,-235,-226,-196,-230,-139,-280,-87,-304,-34,-5130,750,-540,143,-446,868,60,317,123,235,216,221,255,167,280,100,291,34,383,-34,157,-69,129,-175,44,-251,-43,-357,38,-120,183,-96,3472,-347,66,25,69,131,63,501,95,157,161,90,291,7,937,-98],[10970212,8243704,-466,9,-417,-168,-9399,1409,-17382,2514,-1852,-2745,2493,-405,-167,-971,2687,-391,1365,-181,1180,828,76510,-11210,48658,-7102,24645,-3579,5190,-776,1142,8672,952,7472,-9,593,-95,552,-266,471,-413,516,-500,412,-544,286,-590,138,-8671,1315,-238,195,905,6458,-567,186,-21,-222,-793,117,10,71,-2695,397,-542,-3681,2694,-397,13,82,847,-119,-46,-682,-279,-2105,-323,-173,-4915,753,-377,198,-167,151,-79,256,34,655,68,253,194,165,235,80,1055,-126,348,2375,99,-14,342,2401,-505,72,17,119,-1508,215,178,1263,-2144,303,-322,-2277,65,-9,-214,-1505,40,-5,-223,-1699,-254,5,-76,-675,1265,-195,188,-130,124,-172,38,-191,-142,-780,-259,-270,-321,-142,-2005,251,-1198,405,-207,237,-59,255,54,570,429,288,1287,-174,259,1746,415,-59,59,410,-322,46,629,4399,-4669,667,-628,-4399,-340,48,-58,-410,473,-67,-291,-1720,1308,-217,329,-472,-204,-673,-173,-208,-1356,-58,-3727,563,-995,350,-588,837,110,893,85,-12,1045,7186,-3602,524,18,125,-3661,533,-19,-127,-630,43,-1355,299,91,426,-3972,847,-68,-317,-1263,283,-1027,374,-230,-275,-309,-1724,-711,137,251,1203,-868,181,221,1103,-1628,318,-1899,276,-1153,293,7,349,-854,175,-133,-330,-822,191,-1077,85,-918,161,-347,86,-172,162,-28,143,38,333,-1723,336,-20,-206,377,-182,-3,-127,-53,-285,-4140,908,-83,-173,-473,136,-457,199,-719,538,-539,27,-29,-378,-897,124,76,548,-93,13,57,413,-1861,259,-58,-413,-102,14,-71,-508,-1473,205,-288,-2076,-594,78,-307,-565,-1640,-539,-956,-192,-100,-739,393,-473,-994,-4234,-821,-852,-278,-163,-701,-114,-762,-27,-19708,2867,-334,240,-164,257,-37,276,132,1297,383,-55,712,4957,-3637,522,-711,-4958,424,-60,-281,-1369,-89,-252,-237,-186,-212,-59,-10674,1547,-455,247,-250,212,-309,403,-103,414,8,397,722,5207,549,481,1567,-205,361,2960,-1994,310,-1320,661,-11,222,-681,887,410,3848,-297,276,-803,318,-1568,174,-104,-1094,-5347,545,-1788,206,-951,97,-1119,139,-5133,524,-570,35,-1111,114,-158,-1540,-281,29,-183,-1790,2205,-225,-261,-2831,-3739,382,-137,-1343,-473,48,-172,-1679,-237,24,-211,-2091,507,-73,208,-174,60,-191,-54,-592,443,-72,397,-241,206,-300,-5,-233,-133,-314,-449,-245,-1036,62,-2006,209,-33,214,44,540,-1630,231,71,510,1211,-169,216,1546,-1544,216,-158,-1132,-813,113,91,651,66,-9,197,1484,-2353,320,44,330,-495,66,52,388,-512,34,-465,62,-226,-1697,-478,64,-45,-340,-351,46,-209,-1567,-1087,125,-1825,168,-45,-25,-36,-449,-1002,97,-116,-1204,683,-65,-102,-1056,83,-8,-207,-2268,-1585,-1314,-81,62,-930,-81,-175,56,-6098,2745,-502,-731,10202,-4650,8432,-3807,1006,-507,731,-459,726,-755,411,-579,222,-576,76,-446,-17,-846,-162,-695,-284,-439,-323,-269],[10987361,8261203,134,1453,2826,-289,125,1225,3838,-393,166,1628,253,-176,156,-280,71,-280,-399,-2743,-165,-341,-244,-286,-374,-204,-346,-72,-5781,564],[11063303,8249380,1810,-386,-73,-286,543,-128,-390,-2076,-59,-152,-446,-305,-373,-188,-342,-92,-3809,547,-243,192,-171,178,-137,272,-41,334,460,2404,163,203,161,140,159,12,743,-161,-15,-68],[10973098,8244134,-118,446,8,381,1521,11609,176,356,257,164,761,-36,9981,-1446,410,394,24357,-3453,24832,-3621,24670,-3646,15869,-2310,41,328,17351,-2551,8715,-1252,165,-194,60,-170,-74,-549,11,-487,185,-279,272,-174,802,-101,463,-115,294,-112,228,-237,142,-320,37,-297,-1448,-11459,-3358,486,-1095,-825,-24730,3623,-25258,3654,-23527,3472,-35702,5194,-14770,2198,-678,423,-500,412],[10964927,8252788,-225,-9,-264,45,-3907,1745,-221,189,-114,240,-36,186,29,105,108,117,253,88,279,60,502,-23,3907,-395,284,-336,-133,-1399,-85,-290,-177,-221],[10967614,8251587,-279,323,-229,449,-136,352,-68,572,138,1347,354,278,3501,-355,379,-71,300,-117,250,-179,295,-340,198,-416,86,-462,6,-508,-262,-2010,-67,-174,-180,-266,-241,-122,-255,-90,-206,4,-474,152,-2343,1094,-360,229],[10986648,8257013,234,2416,97,223,135,155,187,89,225,22,5385,-556,290,-59,276,-98,260,-217,167,-241,126,-346,6,-331,-93,-726,-140,-354,-178,-327,-322,-245,-388,-178,-424,-57],[11041842,8249500,-193,-221,-183,-122,-135,-57,-197,28,-117,85,-189,215,-71,130,-77,285,-6,148,436,1853,1136,-236],[11035542,8250071,-206,256,-88,253,76,474,304,1304,277,-6,115,474,560,200,333,1435,-722,279,133,738,517,1392,4274,-561,92,-41,77,-121,-948,-4452,-392,-1751,-83,-183,-176,-195,-200,-102,-345,-73,-3310,502],[10967619,8272720,-174,-1698,2282,-233,-52,-511,1842,-188,252,2467,-1848,189,-27,-259],[10967412,8269971,-80,-765,4413,-461,80,766],[10979069,8274353,-1868,217,-59,-572,7481,-774,49,479],[11016865,8256697,1373,-197,988,6882,357,-51,-636,-4427,2736,-393,359,2498,-705,101,428,2977,702,-101,140,979,-3974,570,-254,-1767,-2327,335,-805,-5611,464,-67,-220,-1531],[11029544,8258348,685,5097,-1238,167,-686,-5097],[11031732,8258055,1123,-151,631,4688,-1123,151],[11042223,8257570,-143,29,153,1704,200,62,317,-7,999,-297,78,-81,38,-80,-127,-574,-861,180,-214,-1027],[11041167,8257956,-684,78,55,399,61,195,76,544,951,-132,-34,-457],[11026089,8258832,683,5081,-1226,165,-683,-5081],[11008694,8261650,1075,-157,981,6706,-2151,314,-980,-6705],[11048430,8248132,-153,-49,-160,24,-151,177,-198,286,-151,283,-125,307,-48,204,-11,248,192,1169,666,-138,243,1166,696,-169,104,-87,31,-71,2,-115,-522,-2477,-85,-280,-88,-228,-110,-157],[11045965,8248924,-676,-403,-154,23,-103,60,-123,130,-55,105,-32,115,660,3172,35,86,56,73,75,55,132,38,415,-86,-241,-1163,716,-149,-294,-1443,-57,-159,-79,-150,-153,-195],[11050403,8247779,-475,62,-222,164,-102,160,-89,201,532,2806,69,144,151,121,116,33,342,-42,-230,-1105,696,-144,101,-262,-297,-1621,-69,-144,-189,-194],[11051843,8247685,-128,240,-21,278,361,1796,824,-171,357,1717,242,-71,171,-82,142,-149,36,-199,-643,-3095,-125,-262,-389,-270,-672,106],[11043607,8248768,-567,83,-117,92,-98,114,-75,129,-64,216,367,2038,752,-156,245,1181,401,-84,82,-39,69,-60,51,-76,27,-88,3,-91,-585,-2802,-81,-128,-155,-167],[11056915,8246796,-110,248,-170,210,-28,175,212,1134,868,-180,278,1337,431,-105,155,-193,49,-208,-330,-1665,-136,-484,-238,-228,-286,-144],[11055229,8247046,-887,132,-290,254,-139,209,-11,270,352,1739,226,186,208,59,411,-72,-179,-865,1074,-224,-241,-1161,-85,-253,-194,-170],[11046307,8252826,-385,81,-122,102,-54,91,-28,104,2,106,30,102,57,90,79,72,148,60,106,5,322,-67],[11044603,8252912,-444,77,151,722,351,-71,140,-79,70,-82,46,-98,16,-107,-13,-107,-42,-99,-68,-84,-137,-84],[11046574,8254112,-378,79,-84,56,-66,76,-43,92,-17,99,10,101,37,94,61,80,81,62,101,38,93,10,353,-74],[11049501,8252595,-97,-29,-252,3,82,398,267,-55,98,-84,27,-59,7,-97],[11050675,8252165,-209,110,-90,160,-9,199,96,196,147,77,173,23,247,-37,-161,-774],[11049706,8253455,-167,-39,-643,135,157,757,717,-178,73,-59,55,-136,-5,-73,-61,-285,-55,-70],[11045180,8256791,-220,46,246,1184,-841,175,89,401,161,116,724,-160,236,-124,155,-188,61,-239,-33,-370,-121,-738,-224,-86],[11046323,8255564,-51,85,-26,95,1,98,28,95,52,83,74,66,88,43,490,-67,-143,-690,-353,80,-88,45],[11046607,8256740,-79,98,-28,123,285,1267,147,35,100,2,387,-86,-323,-1558,-415,78],[11049606,8254754,-443,79,144,692,732,-198,71,-55,57,-110,5,-62,-64,-258,-69,-76,-106,-50,-83,-6],[11049883,8256087,-438,103,324,1560,624,-140,136,-97,58,-84,34,-97,1,-153,-199,-1021,-227,-146],[11054863,8250717,-171,178,-12,191,51,205,130,124,159,45,400,-95,-150,-722],[11053376,8252221,179,857,139,-47,236,-150,245,-283,-70,-197,-121,-130,-227,-88],[11055337,8252231,-205,68,-138,240,36,190,99,189,176,91,446,-53,-162,-779],[11058589,8250532,-441,68,206,993,507,-114,125,-146,28,-175,-88,-411,-178,-187],[11058928,8252430,-386,66,206,990,390,-76,203,-179,59,-223,-38,-301],[11050674,8254109,123,196,147,90,173,36,224,-42,-165,-791,-247,43,-170,109,-89,161],[11051171,8255144,-144,122,-74,266,320,1449,110,209,175,129,279,74,124,-19,-481,-2316,-178,31],[11054423,8254418,-201,-115,-412,3,544,2618,342,-78,117,-81,142,-201,35,-213,-365,-1765],[11055357,8254040,-12,175,51,173,161,124,159,29,350,-71,-150,-720,-404,112],[11056233,8255277,-294,85,-173,98,-107,209,-11,222,52,237,131,188,321,200,325,-69],[11003282,8248287,-115,-1024,8863,-1255,1966,-287,51122,-7475,18189,-2689,230,2027,-71150,10427,-8989,1300]],
  LSZS: [[13542408,-2388040,1192,-658,1234,-617,742,-264,917,-143,872,-17,922,153,768,218,754,328,679,407,696,547,543,659,466,707,8622,15861,2878,5240,6163,11360,15217,27819,7409,13642,5886,10757,13943,25617,20459,37484,406,849,267,867,112,933,-15,842,-185,845,-308,956,-435,835,-516,696,-566,541,-599,464,-923,548,-2477,1354,710,1320,-1298,723,-731,-1330,-1119,605,-7272,-13263,-9758,-17964,-34900,-63919,-6017,-11132,-13306,-24358,-376,-242,-329,-56,-311,38,-2219,1197,-415,304,-210,378,-116,439,-21,499,165,511,6664,12207,-2768,1526,745,1462,-666,364,-755,-1454,-1499,827,768,1443,-916,496,473,2132,3983,566,1803,334,-344,2097,-7127,-1167,393,-512,-196,-1398,-491,-1921,-289,-877,-2950,1530,-2966,-5716,888,-461,-322,-547,-674,-1300,-483,251,-874,-1685,1622,-842,-1752,-2932,2988,-1773,-239,-484,-2499,1326,-542,-1021,-1227,651,-1063,-2003,1263,-669,-308,-618,-381,202,-463,-976,-956,-1867,1351,-711,162,-47,405,763,-116,66,279,524,594,-307,31,60,880,-455,272,66,198,390,-22,39,290,555,-109,214,-160,124,267,526,44,-23,214,404,2707,-1405,532,908,5688,-3089,198,-253,119,-283,27,-417,-15734,-29006,1080,-599,-697,-1320,1291,-747,720,1339,1137,-630],[13544904,-2386770,-344,837,-149,834,218,1173,4159,7708,6864,12644,471,446,441,240,564,114,560,-32,433,-134,2240,-1228,511,-426,364,-527,236,-628,133,-626,-12,-623,-159,-658,-1322,-2411,-6903,-12742,-1665,-2958,-602,-1013,-649,-597,-784,-427,-810,-316,-943,-65,-829,100,-770,292,-683,457],[13562686,-2363238,-625,-92,-580,74,-619,220,-1810,950,-533,343,-305,339,-262,400,-136,439,-12,457,85,622,12650,23126,6121,11298,7704,14128,450,392,425,179,438,115,406,8,465,-87,371,-132,2004,-1115,476,-353,364,-474,285,-582,160,-549,50,-624,-74,-575,-214,-588,-14001,-25644,-6857,-12598,-4013,-7440,-645,-1068,-509,-551,-590,-382],[13538941,-2355160,-323,-635,839,-429,654,1279,-1067,546,-330,-645],[13548255,-2342238,-1789,-3344,-689,357,1746,3367],[13588610,-2310049,-1079,559,-476,337,-305,349,-210,424,-115,486,-6,452,119,496,12259,22476,22484,41123,2055,3791,502,437,487,192,469,84,436,-39,418,-118,2235,-1197,506,-431,273,-364,211,-347,178,-456,68,-484,34,-670,-122,-606,-278,-680,-5644,-10326,-6486,-11930,-12518,-22903,-10610,-19483,-418,-661,-399,-475,-396,-289,-488,-255,-579,-144,-515,-52,-514,41,-496,104],[13625594,-2237783,-353,240,-229,254,-88,298,64,481,1464,2699,304,351,301,259,489,302,487,193,578,66,591,-11,544,-105,587,-261,507,-322,475,-430,395,-491,330,-645,266,-738,93,-796,-13,-623,-135,-543,-198,-541,-808,-1480,-304,-383,-316,-196,-374,-40,-342,69],[13607961,-2251668,42,-25,7131,13051,-690,333,-7092,-12995]],
  LSZT: [[6801815,8650817,-1623,-841,446,-860,1156,599,37,-71,515,267,-199,384,1957,984,185,-273,1435,-3626,-5914,-2956,1343,-2693,15836,7832,39220,19576,-1364,2694,-23446,-11680,-13863,-6877,-2400,4465,-583,1028,-253,-130,-349,687,-540,1002,-64,8,-190,373,-2089,-1063,206,-405,-5827,-2965,-148,291,-1260,-641,148,-291,-897,-457,58,-112,-903,-493,-92,179,-67,-34,-68,133,-92,107,-161,314,-763,-391,303,-591,-1311,-671,1096,-2139,140,72]],
  LSZU: [[1514521,5794254,-59,-17,919,-3238,175,49,77,-270,1855,526,348,-1248,1679,469,-340,1219,238,67,-112,359,174,76,-647,2077,-1173,4189,125,276,175,168,2133,844,866,300,264,-19,224,-70,261,-164,168,-202,1604,-4436,546,187,-2042,5702,-4239,12253,-1548,4281,-1688,-547,124,-370,422,116,179,23,305,-20,327,-178,155,-189,1152,-3237,1464,-4195,1679,-4703,724,-2153,84,-429,-60,-343,-166,-380,-338,-371,-402,-236,-2052,-792,-278,-8,-184,70,-103,134,-716,2580,-2555,554,-1023,-244,-259,957,-385,-111,244,-984,-198,-22,131,-1378,227,61,1675,-5903,-428,-121],[1517161,5785676,850,-3008,1851,524,-850,3007],[1515929,5823812,5869,-16700,15880,-45327,2319,853,-3229,9204,-3218,9059,-3140,9056,-12828,36524,-2305,-814]],
  LSZV: [[8754398,8481572,-1230,779,-94,811,384,183,5724,1330,8737,1969,5947,1374,5372,1210,24698,5699,636,67,428,-40,647,-172,676,-331,689,-474,672,-505,590,-678,384,-627,318,-768,342,-1165,525,84,-265,1006,-256,703,-305,641,-510,692,-574,631,-626,472,-904,1621,-6454,-1474,-283,130,-129,122,-180,310,-626,2552,-254,1722,22,423,83,223,292,240,43,-46,1507,1405,-4737,5081,-1508,-1405,110,-117,-1112,-964,4636,-4959,909,-4198,33,-331,-71,-263,-205,-261,-13552,-3111,-365,7,-205,83,-218,211,-211,560,-643,2742,-22,493,149,346,242,202,526,116,-121,505,548,205,494,228,496,321,311,364,234,445,114,394,21,436,-16,490,-131,743,-211,706,-229,467,-489,658,-2021,2130,-755,3295,-1373,-312,-22,96,-2329,-533,1160,-5070,1612,369,122,-543,-405,-91,112,-506,2167,482,-179,806,352,-39,-61,279,566,-144,418,-286,364,-311,373,-510,267,-574,235,-812,68,-570,-36,-488,-143,-500,-353,-483,-390,-322,-481,-229,-520,-133,-106,440,-5005,-1106,-729,29,-655,2890,-2230,-506,185,-816,-1925,-436,460,-2028,-1223,-266,307,-1323,414,55,977,-4304,-6,-318,-69,-284,-226,-202,-352,-151,-5900,-1375,-16294,-3707,312,-1070,2963,-1836,782,222],[8775300,8489346,-111,233,-810,3498,-24,265,49,262,207,185,229,128,729,145,276,-27,224,-167,108,-139,785,-3542,31,-353,-105,-291,-81,-126,-173,-179,-712,-126,-340,49],[8777788,8490058,-81,221,-795,3503,14,277,192,254,106,122,376,187,4237,792,286,10,189,-99,202,-178,167,-400,703,-2966,23,-413,-37,-270,-115,-204,-321,-200,-3556,-849,-883,-195,-439,108],[8759066,8482067,219,-981,18894,4339,18639,4311,9246,2070,-469,1961,-27774,-6383,-18973,-4337]],
  LSZW: [[-3905763,243990,-2429,3055,-4719,-3835,49914,-62462,4597,3679]],
  LSZX: [[7100958,4728846,2205,-7006,2038,-6590,143,-236,697,-585,3567,-2416,506,-1577,1371,423,-1215,4098,203,260,58,237,-611,1837,-382,114,-154,241,-2655,8676,25,227,109,124,125,76,1961,566,1446,-4451,1421,-4642,468,149,-2665,8571,110,479,291,248,1708,490,404,-1231,399,119,-403,1278,606,163,435,-1295,382,88,-402,1309,191,44,459,-972,831,774,-159,497,888,279,-110,349,795,251,-1867,5938,-1789,-563,37,-116,-1753,-562,-2383,7377,-2360,7940,-1235,-356,2227,-7176,2640,-8140,-2034,-673,-4329,13767,-536,1801,-3840,12297,-4286,-1317,-482,-425,-462,-351,342,-1393,112,-235,167,-109,963,-483,341,-409,5764,-18219,-71,-358,-2456,-2195],[7102185,4726238,-2836,9011,-7,304,72,303,272,365,1533,1305,461,-271,2113,-6814,-29,-623,-149,-844,-695,-3001,-212,-36,-171,30,-249,111],[7102976,4724133,80,699,169,486,176,235,241,141,985,324,358,19,239,-95,4006,-12750,-417,-166,-2975,2056,-181,215,-127,241,-2500,7985],[7103342,4737009,-7088,22667,81,253,152,187,246,133,713,218,276,26,295,-69,272,-122,220,-152,211,-274,4000,-12756,2216,-7218,2101,-6581,-1592,-498,-301,-2,-245,76,-211,163,-165,171],[7103358,4726056,745,3374,923,-2849],[7105082,4731408,113,372,195,242,153,116,1702,539,1564,-4967,-2012,-612,-174,25,-229,173],[7110986,4728380,-1666,-511,-1583,4944,788,298,351,72,316,-54,313,-196,231,-354,1298,-4185]]
};
const EDGE = 'Airport outline'; let edgeNow = null;
function groundEdge() {
  if (!edgeNow || edgeNow.code !== S.code) edgeNow = { code: S.code, rings: (OUTLINES[S.code] || []).map(q => { const P = []; let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) { x += q[i]; y += q[i + 1]; P.push([x / 100, y / 100]); } return P; }) };
  return edgeNow.rings;
}
function drawEdge(W, H) {
  const R = groundEdge(); if (!R.length || S.hidden.has('g:' + EDGE)) return;
  const all = () => { for (const P of R) { P.forEach((p, i) => { const q = toScreen(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); } };
  ctx.save(); ctx.lineJoin = 'round'; ctx.beginPath(); ctx.rect(-9, -9, W + 18, H + 18); all(); ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fill('evenodd');
  ctx.beginPath(); all(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,25,30,.75)'; ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#00ffee'; ctx.stroke(); ctx.restore();
}
/* Painted lines that lie more than 2 m outside the outline. Only a warning. */
function linesOutside() {
  const R = groundEdge(), out = []; if (!R.length) return out;
  const off = p => { let on = false; for (const P of R) if (insideOf(P, p)) on = !on; return !on && !R.some(P => P.some((q, i) => nearestOnSegment(p, q, P[(i + 1) % P.length]).d <= 2)); };
  for (const it of S.items) if (it.pts && it.layer === 'markings' && !/fence|hedge|rail|wall|patch/i.test(it.type + groupOf(it))) { const P = path(it), L = lengthOf(P), n = Math.max(1, Math.ceil(L / 3)); let k = 1, s = 0, hit = off(P[0]); for (let i = 1; i <= n && !hit; i++) { const want = L * i / n; while (k < P.length - 1 && s + dist(P[k - 1], P[k]) < want) { s += dist(P[k - 1], P[k]); k++; } const l = dist(P[k - 1], P[k]); hit = off(lerp(P[k - 1], P[k], l ? Math.min(1, (want - s) / l) : 0)); } if (hit) out.push(it.id); }
  return out;
}
function outsideBox() {
  if (!groundEdge().length) return [];
  const go = () => { const L = linesOutside(); if (!L.length) return message('No line is more than 2 m outside the airport outline.'); const i = S.astray && S.astray.code === S.code ? (L.indexOf(S.astray.id) + 1) % L.length : 0, it = S.items.find(x => x.id === L[i]); S.astray = { code: S.code, id: it.id }; S.sel = new Set([it.id]); fit([it]); refresh(); message(`${i + 1} of ${L.length} lines more than 2 m outside the airport outline. Nothing was changed.`); };
  return [btn('Lines outside the outline', go, { title: 'Shows them one after the other. Changes nothing.' })];
}
/* The runways on the map's ground: both ends of the paved surface (or of the runway itself where the asphalt goes on), and its width measured across the outline all along the runway, without turn pads. A 0 at the end: no ground yet, only a rough width. */
const GROUND_RUNWAYS = {
  LFHN: [[-178852.4, -64481.0, -178761.7, -63821.0, 18.5]],
  LSFR: [[-35109.3, -16852.9, -35004.4, -16653.0, 30, 0]],
  LSGB: [[-87257.1, -52014.7, -87015.5, -52398.0, 30.9]],
  LSGC: [[-98969.0, 40314.6, -99949.0, 39651.2, 29.9]],
  LSGE: [[-78515.5, 2835.4, -79310.9, 2925.9, 23.8]],
  LSGG: [[-156292.7, -53636.1, -153412.2, -51004.2, 50]],
  LSGK: [[-67099.4, -27407.1, -65649.4, -27164.8, 39.7]],
  LSGL: [[-114728.3, -19972.9, -114640.9, -19072.1, 22.8]],
  LSGN: [[-94150.0, 25961.3, -94717.4, 25546.1, 19.7]],
  LSGP: [[-142511.7, -33817.8, -142895.8, -34242.9, 30.5]],
  LSGR: [[-32907.1, -13445.0, -33481.1, -14137.8, 39.5]],
  LSGS: [[-60145.5, -56867.2, -61755.6, -57325.4, 41.2]],
  LSGT: [[-77890.3, -15487.2, -77961.8, -14617.1, 57.8]],
  LSGY: [[-114556.4, 4282.7, -113869.1, 4892.3, 18.2]],
  LSMA: [[13386.2, 21483.1, 13671.6, 22793.9, 40.1]],
  LSMC: [[13811.7, -27181.0, 14641.2, -26593.6, 45, 0]],
  LSMD: [[42473.0, 72301.6, 40791.2, 72848.9, 39.9]],
  LSMI: [[-18271.4, -7594.0, -17026.9, -6433.3, 39.7]],
  LSMJ: [[-32137.4, -48359.8, -30007.5, -48060.0, 45, 0]],
  LSML: [[67345.8, -49730.1, 67637.7, -50567.0, 40.6]],
  LSMM: [[885.0, -83.2, -946.4, 147.6, 39.9]],
  LSMP: [[-89988.2, 13764.3, -91689.0, 12339.2, 39.5]],
  LSPA: [[71309.4, 92096.5, 72011.6, 92052.4, 38.2]],
  LSPD: [[-45911.9, 78218.7, -45528.0, 78071.4, 29.3]],
  LSPF: [[32835.0, 105228.5, 32268.3, 105000.7, 46.5]],
  LSPG: [[11371.5, 18662.1, 10961.6, 17860.3, 38.9]],
  LSPH: [[50765.6, 85148.4, 50964.6, 85877.7, 62.1]],
  LSPL: [[-27067.8, 49558.4, -27537.8, 49208.9, 17.5]],
  LSPM: [[43829.9, -25690.5, 45218.8, -26037.0, 39.6]],
  LSPN: [[-1858.9, 54042.0, -1568.1, 53548.2, 14.7]],
  LSPO: [[-15858.9, 67086.7, -16583.5, 66533.0, 31.0]],
  LSPU: [[11163.3, -29530.3, 11821.2, -28949.2, 38.3]],
  LSPV: [[57757.1, 51002.7, 58242.7, 51098.7, 18.2]],
  LSTA: [[-23342.5, -48313.8, -22439.6, -48339.3, 39.8]],
  LSTB: [[-74275.7, 27614.0, -73700.6, 27737.1, 57.0]],
  LSTO: [[-113771.4, 21546.8, -113330.3, 21980.5, 30.0]],
  LSTR: [[-130962.0, -13772.3, -131194.7, -14178.8, 38.6]],
  LSTS: [[-54442.0, -25655.5, -53245.0, -26919.1, 39.8]],
  LSTZ: [[-56102.0, -19919.1, -56028.8, -20598.9, 39.8]],
  LSXV: [[75070.5, -56855.1, 75721.7, -56786.2, 30, 0]],
  LSZA: [[60908.1, -82998.4, 61352.9, -81654.1, 30.6]],
  LSZB: [[-45753.1, 19030.0, -46897.0, 20457.8, 30.4]],
  LSZC: [[21610.0, 25344.0, 22770.5, 25889.0, 40.0]],
  LSZD: [[51261.5, -65596.8, 51214.7, -65134.0, 20, 0]],
  LSZE: [[104889.7, 29922.9, 104458.5, 30161.5, 10.6]],
  LSZF: [[9893.6, 77806.1, 10651.2, 77927.2, 19.3]],
  LSZG: [[-51422.6, 49874.2, -52344.5, 49479.0, 23.0]],
  LSZH: [[33180.1, 79379.7, 35664.5, 79109.9, 60], [32989.7, 82070.6, 35215.9, 79634.7, 60], [33076.6, 81236.4, 34626.0, 77865.1, 60]],
  LSZI: [[-11292.8, 85316.4, -10778.2, 85450.9, 58.8]],
  LSZJ: [[-76856.9, 50307.6, -76349.1, 50541.6, 28.9]],
  LSZK: [[50002.0, 69965.9, 49460.1, 70323.3, 25.0]],
  LSZL: [[58216.3, -64541.2, 59005.0, -64390.2, 24.3]],
  LSZM: [[73170.7, 37959.5, 72766.5, 36175.0, 39.7]],
  LSZN: [[31726.9, 54897.9, 31026.4, 54915.7, 18.6]],
  LSZO: [[7844.3, 49354.0, 7644.7, 49829.6, 38.4]],
  LSZP: [[-62071.8, 39271.2, -61561.1, 39738.8, 25.7]],
  LSZQ: [[-81081.9, 73645.1, -80322.7, 73897.2, 17.7]],
  LSZR: [[109410.5, 82456.3, 111035.3, 82229.1, 30.2]],
  LSZS: [[136275.6, -22275.0, 135379.5, -23919.2, 40.3]],
  LSZT: [[68555.3, 86704.9, 68004.5, 86430.2, 30.3]],
  LSZU: [[15164.3, 58260.8, 15388.4, 57622.0, 24.4]],
  LSZV: [[88058.4, 84927.9, 87590.6, 84820.7, 19.9]],
  LSZW: [[-38606.7, 1826.1, -39106.1, 2451.1, 59.7]],
  LSZX: [[71108.7, 47106.1, 70951.9, 47602.8, 15.3]]
};
/* The runway next to a place, seen from its nearer end: a = that end, d = direction, L = length, wide = width between the outer sides of its edge lines. */
function runwayAt(p, reach = 60, past = 150) {
  const over = (a, d, q) => [(q[0] - a[0]) * d[1] - (q[1] - a[1]) * d[0], (q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]], way = (a, b) => { const l = dist(a, b); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  let best = null; const take = (a, b, name = '') => { const L = dist(a, b); if (L < 100) return; const d = way(a, b), [x, y] = over(a, d, p), off = Math.hypot(x, Math.max(0, -y, y - L)); if (Math.abs(x) <= reach && y > -past && y < L + past && (!best || off < best.off)) best = { a, b, L, off, name }; };
  for (const i of S.items) if (/^runway_/.test(i.type) && i.pts) take(i.pts[0], i.pts.at(-1), i.type);
  const marks = S.items.filter(i => i.pts && i.layer === 'markings').map(i => ({ i, a: i.pts[0], b: i.pts.at(-1), l: dist(i.pts[0], i.pts.at(-1)) })).filter(m => m.l > 5);
  const ground = GROUND_RUNWAYS[S.code] || []; let ends = 'drawn';
  if (!best) {                                                 // no runway for AI planes: its own paint shows where it is, else the ground
   const own = marks.filter(m => /^marking_runway_(center|border)$/.test(m.i.type)), one = own.map(m => ({ m, d: nearestOnSegment(p, m.a, m.b).d })).sort((u, v) => u.d - v.d)[0]; if (one) {
    const a = one.m.a, d = way(a, one.m.b), all = own.filter(m => Math.abs(over([0, 0], d, way(m.a, m.b))[0]) < .01 && Math.abs(over(a, d, m.a)[0]) < 80), Q = all.flatMap(m => [over(a, d, m.a), over(a, d, m.b)]), X = Q.map(q => q[0]), Y = Q.map(q => q[1]);
    const x = Math.max(...X) - Math.min(...X) < 4 && /border/.test(one.m.i.type) ? over(a, d, p)[0] : (Math.max(...X) + Math.min(...X)) / 2, end = y => [a[0] + x * d[1] + y * d[0], a[1] - x * d[0] + y * d[1]];
    take(end(Math.min(...Y)), end(Math.max(...Y))); }
    const paint = best; best = null; for (const g of ground) take(g.slice(0, 2), g.slice(2, 4)); if (paint && (!best || paint.L > .6 * best.L)) best = paint; else ends = 'ground'; if (!best) return null;
  }
  let { a, b, L, name } = best; if (over(a, way(a, b), p)[1] > L / 2) [a, b] = [b, a];
  const d = way(a, b), edges = marks.filter(m => (m.i.type === 'marking_runway_border' ? m.l > 20 : typeOf(m.i).fam === 'white' && typeOf(m.i).w >= .29 && typeOf(m.i).w <= 1 && m.l > 100) && Math.abs(over([0, 0], d, way(m.a, m.b))[0]) < .01).map(m => ({ x: over(a, d, m.a)[0], w: typeOf(m.i).w })).filter(e => Math.abs(e.x) > 6 && Math.abs(e.x) < 40);
  const side = k => edges.filter(e => e.x * k > 0).sort((u, v) => Math.abs(u.x) - Math.abs(v.x))[0], l = side(-1), r = side(1), known = !!(l || r), under = known ? null : ground.find(g => { const e = way(g, g.slice(2, 4)), [x, y] = over(g, e, p), m = over(a, d, g)[0]; return Math.abs(over([0, 0], d, e)[0]) < .05 && Math.abs(m) < 40 && Math.abs(x) < 90 && y > -400 && y < dist(g, g.slice(2, 4)) + 400; }), from = known ? 'edges' : under && under.length < 6 ? 'ground' : 'guess';
  let wide = l && r ? r.x - l.x + (l.w + r.w) / 2 : known ? 2 * Math.abs((l || r).x) + (l || r).w  : under ? under[4] : /_20m/.test(name) ? 18 : 30, mid = l && r ? (l.x + r.x) / 2 : 0; if (Math.abs(mid) > 3) mid = 0;
  wide = [18, 23, 30, 45, 60].find(v => Math.abs(v - wide) < 1.2) || +wide.toFixed(1);
  return { a: [a[0] + mid * d[1], a[1] - mid * d[0]], d, L, wide, from, ends, over: q => over([a[0] + mid * d[1], a[1] - mid * d[0]], d, q), rot: (Math.atan2(d[0], d[1]) * 180 / Math.PI + 360) % 360 };
}
const stripesFor = w => w >= 60 ? 16 : w >= 45 ? 12 : w >= 30 ? 8 : w >= 23 ? 6 : w >= 14 ? 4 : 2;
/* Place and size of the aiming point for a landing distance: start, length, width, room between the bars. On a narrow runway the bars keep 3 m from the edge. */
function aimingFor(d, wide) { const [start, len, w, gap] = d < 800 ? [150, 30, 4, 6] : d < 1200 ? [250, 30, 6, 9] : d < 2400 ? [300, 45, 6, 18] : [400, 60, 10, 18]; return { start, len, w, gap: Math.max(3, Math.min(gap, +(wide - 2 * w - 4).toFixed(1))) }; }
/* The yellow centre line at a place, followed both ways through lines that join it: two paths that start there. */
function centreAt(p) {
  const all = S.items.filter(i => i.pts && i.layer === 'markings' && typeOf(i).fam === 'yellow' && typeOf(i).w <= .5 && visible(i)).map(i => ({ i, P: path(i) })), near = [];
  for (const c of all) { let s = 0; for (let k = 1; k < c.P.length; k++) { const n = nearestOnSegment(p, c.P[k - 1], c.P[k]), l = dist(c.P[k - 1], c.P[k]); if (n.d < 3 && (!c.d || n.d < c.d)) { c.d = n.d + 1e-9; c.s = s + n.t * l; } s += l; } c.L = s; if (c.d && s > 5) near.push(c); }
  const c = near.sort((u, v) => (v.i.type === 'marking_taxi') - (u.i.type === 'marking_taxi') || v.L - u.L)[0]; if (!c) return null;
  const follow = P => {
    const used = new Set([c.i.id]);
    for (let n = 0; n < 30 && lengthOf(P) < 200; n++) {
      if (P.length < 2) break; const e = P.at(-1), f = P.at(-2), go = Math.atan2(e[1] - f[1], e[0] - f[0]); let best = null;
      for (const o of all) if (!used.has(o.i.id)) for (const Q of [o.P, [...o.P].reverse()]) if (dist(Q[0], e) < .6) { const q = Q.find(v => dist(v, Q[0]) > .3); if (!q) continue; const t = Math.abs(Math.atan2(Math.sin(Math.atan2(q[1] - Q[0][1], q[0] - Q[0][0]) - go), Math.cos(Math.atan2(q[1] - Q[0][1], q[0] - Q[0][0]) - go))); if (t < .7 && (!best || t < best.t)) best = { t, Q, id: o.i.id }; }
      if (!best) break; used.add(best.id); P = [...P, ...best.Q.slice(1).map(q => q.slice(0, 3))];
    }
    return P;
  };
  return { ways: [follow(pieceOf(c.P, c.s, c.L)), follow(pieceOf(c.P, 0, c.s).reverse())], w: typeOf(c.i).w, off: Math.max(0, c.d - .3) };
}
/* Where a click tool goes, and its numbers for this runway. Numbers typed before on this airport stay. */
function icaoPlace(tool, p) {
  const t = TYPES[tool], q = t.q, mine = t.mine && t.mine.code === S.code ? t.mine : {};
  if (t.icao === 'enh') {
    const c = centreAt(p); if (!c) return 'No yellow centre line here. Click exactly on one.';
    const r = runwayAt(p, 3000, 3000), far = P => { const e = pieceOf(P, 0, 47).at(-1); return !e ? -1e9 : r ? Math.abs(r.over(e)[0]) : lengthOf(P); }; c.way = far(c.ways[0]) >= far(c.ways[1]) ? 0 : 1; return c;
  }
  const r = runwayAt(p); if (!r) return 'No runway found close to this place. Draw the runway for AI planes or the runway edge first.';
  let y = r.over(p)[1]; if (r.ends === 'ground' && Math.abs(y) < 25) y = 0;      // nothing drawn: the end of the asphalt is the threshold
  const at = [r.a[0] + y * r.d[0], r.a[1] + y * r.d[1], height(p)], left = Math.round(r.L - y), it = { at, rot: r.rot, wide: r.wide, from: r.from };
  if (t.icao === 'thr') { q.wide[1] = r.wide; q.w[1] = 1.8; q.len[1] = 30; q.start[1] = 6; q.edge[1] = 3; if (mine.wide) q.wide[1] = mine.wide; q.count[1] = stripesFor(q.wide[1]); q.across[1] = false; }
  else {
    q.dist[1] = left; Object.entries(aimingFor(left, r.wide)).forEach(([k, v]) => { q[k][1] = v; });
    const lamps = S.items.filter(i => i.at && /papi/i.test(i.type)).map(i => r.over(i.at)).filter(([u, v]) => Math.abs(u) < 80 && v - y > 60 && v - y < Math.min(600, .6 * left)).map(([, v]) => v - y).sort((u, v) => u - v);
    it.papi = lamps.length ? +lamps[0].toFixed(1) : null; q.papi[1] = !!it.papi; if (it.papi) q.start[1] = it.papi;
  }
  q.side[1] = 0; q.along[1] = 0; for (const k of Object.keys(mine)) if (q[k]) q[k][1] = mine[k];
  return it;
}
function icaoItems(it, t) {
  const v = k => t.q[k][1], name = (ink, w) => `marking_line_${ink}_${WIDTHS.reduce((a, b) => Math.abs(b / 100 - w) < Math.abs(a / 100 - w) ? b : a)}`;
  if (t.icao === 'thr') {
    const half = Math.min(27, v('wide') / 2 - v('edge')), n = Math.max(1, Math.floor(v('count') / 2)), step = half / n, gap = step - v('w');
    return [...(v('across') ? barOf(it.at, it.rot, v('side'), v('along') + .9, 1.8, v('wide'), 'white', true) : []), ...[-1, 1].flatMap(k => [...Array(n)].flatMap((_, i) => barOf(it.at, it.rot, v('side') + k * (gap + i * step + v('w') / 2), v('along') + v('start') + v('len') / 2, v('w'), v('len'), 'white')))];
  }
  if (t.icao === 'aim') return [-1, 1].flatMap(k => barOf(it.at, it.rot, v('side') + k * (v('gap') + v('w')) / 2, v('along') + v('start') + v('len') / 2, v('w'), v('len'), 'white'));
  if (t.icao === 'enh') {
    const P = it.ways[it.way], from = Math.max(0, v('start') - it.off), to = Math.min(lengthOf(P), from + v('len')), o = it.w / 2 + v('clear') + v('w') / 2, out = [];
    if (v('black')) { const w = 2 * (o + v('w') / 2 + .1), k = WIDTHS.find(q => q >= w * 100 - .5) || 200, B = pieceOf(P, from, to); if (B.length > 1) out.push(inkLine(`marking_line_black_${k}_low`, B)); }
    for (let a = from; a < to - .3; a += v('dash') + v('gap')) { const Q = pieceOf(P, a, Math.min(to, a + v('dash'))); if (Q.length > 1) for (const k of [-1, 1]) out.push(inkLine(name('yellow', v('w')), parallel(Q, k * o))); }
    return out;
  }
  const P = path(it), L = lengthOf(P);
  if (t.icao === 'lamps') {      // as with the light lines: the first colour is seen when looking along the line, so its beam points back
    const out = []; along(P, v('every'), (p, a) => { const r = ((90 - a * 180 / Math.PI + lampTurn(v('kind')) + (v('turn') ? 180 : 0)) % 360 + 360) % 360; out.push(...(v('kind') === 'pair' ? pairItems(p, r) : [newObject(lampOf(v('kind')), r, p)])); }); return out;
  }
  if (t.icao === 'ladder') {
    const o = v('w') / 2 - .15, n = Math.max(1, Math.round(L / (.9 + v('pair')))), out = [-o, o].map(d => inkLine('marking_line_yellow_30', parallel(P, d)));
    for (let i = 0; i < n; i++) for (const k of [-.3, .3]) { const m = (i + .5) * L / n + k, [a, b] = pieceOf(P, m - .01, m + .01), l = dist(a, b), c = lerp(a, b, .5), r = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], h = o - .15; out.push(inkLine('marking_line_yellow_30', [[c[0] - r[0] * h, c[1] - r[1] * h, c[2]], [c[0] + r[0] * h, c[1] + r[1] * h, c[2]]])); }
    return out;
  }
  const n = Math.max(1, Math.round((L + v('gap')) / (v('dash') + v('gap')))), d = n > 1 ? Math.min(v('dash'), L / n) : Math.min(L, v('dash')), step = n > 1 ? (L - d) / (n - 1) : 0;      // the gaps change a little, so that a stripe stands at both ends
  return [...Array(n)].map((_, i) => inkLine(name(t.ink, v('w')), pieceOf(P, i * step, i * step + d)));
}
function icaoBox(t, f) {
  const q = t.q, it = S.cut && TYPES[S.cut.tool] === t ? S.cut.it : null, keep = (k, v) => { if (!t.mine || t.mine.code !== S.code) t.mine = { code: S.code }; if (!/^(dist|side|along|papi)$/.test(k) && !(t.icao === 'aim' && k === 'start')) t.mine[k] = v; };
  const set = (k, v) => {
    q[k][1] = v; keep(k, v); if (k === 'w' && t.icao !== 'enh') t.w = v;
    if (t.icao === 'thr' && k === 'wide') { q.count[1] = stripesFor(v); delete t.mine.count; }
    if (t.icao === 'aim' && (k === 'dist' || k === 'papi')) { const a = aimingFor(q.dist[1], it ? it.wide : 30); if (k === 'dist') for (const n of ['len', 'w', 'gap']) { q[n][1] = a[n]; delete t.mine[n]; } q.start[1] = q.papi[1] && it && it.papi ? it.papi : a.start; }
    if (t.icao === 'aim' && k === 'start') q.papi[1] = false;
    if (t.icao === 'thr' && Math.min(27, q.wide[1] / 2 - q.edge[1]) / Math.max(1, Math.floor(q.count[1] / 2)) - q.w[1] < .1) message('The stripes touch each other: take fewer or narrower ones.');
    f();
  };
  const out = Object.entries(q).filter(([k]) => k !== 'papi' || it && it.papi).map(([k, [n, v, list]]) => {
    if (typeof v === 'boolean') return row(n, el('input', { type: 'checkbox', checked: v, onchange: e => set(k, e.target.checked) }));
    if (k === 'kind') { const s = el('select', { onchange: e => set(k, e.target.value) }, ...list.map(([w, n]) => el('option', { value: w, textContent: n }))); s.value = v; return row(n, s); }
    if (list) { const s = el('select', { onchange: e => set(k, +e.target.value) }, ...list.map(w => el('option', { value: w, textContent: w.toFixed(2) + ' m' }))); s.value = v; return row(n, s); }
    const low = /^(side|start|edge|clear)$/.test(k) ? 0 : k === 'count' ? 2 : k === 'every' ? 1 : .1; return row(n, num(v, x => k === 'side' || k === 'along' || x >= low && x <= (k === 'dist' ? 6000 : k === 'count' ? 40 : 600) && !(k === 'dash' && x + q.gap[1] < .5) ? set(k, k === 'count' ? 2 * Math.round(x / 2) : x) : refresh()));
  });
  if (it && t.click && t.icao !== 'enh' && it.from !== 'edges') out.unshift(el('p', { textContent: it.from === 'ground' ? `Runway width from the ground of the map: ${it.wide} m.` : 'No runway edge is drawn yet, so the runway width is a guess. Please check it.' }));
  if (it && t.icao === 'enh') out.push(btn('Other direction', () => { S.cut.it.way = 1 - S.cut.it.way; f(); }, { title: 'The dashes go to the other side of the hold line.' }));
  return out;
}
/* The yellow centre line stops 0.9 m before the hold line drawn last and starts again 0.9 m behind it. */
function openCentre() {
  const { it, tool, ids } = S.cut, t = TYPES[tool], H = path(it), half = (t.icao ? t.q.w[1] : t.w) / 2 + .9, swap = new Map(); let n = 0;
  for (const i of S.items) {
    if (!i.pts || i.layer !== 'markings' || ids.includes(i.id) || typeOf(i).fam !== 'yellow' || typeOf(i).w > .5 || !editable(i)) continue;
    const P = path(i), L = lengthOf(P), cuts = []; let s = 0;
    for (let k = 1; k < P.length; k++) {
      const a = P[k - 1], b = P[k], l = dist(a, b);
      for (let m = 1; m < H.length; m++) {
        const c = H[m - 1], d = H[m], h = dist(c, d), x = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (!l || !h || Math.abs(x) / l / h < .35) continue;
        const u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / x, v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / x;
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) { const e = half / (Math.abs(x) / l / h); cuts.push([s + u * l - e, s + u * l + e]); }
      }
      s += l;
    }
    if (!cuts.length) continue; n++; let from = 0; const parts = [];
    for (const [a, b] of cuts.sort((p, q) => p[0] - q[0])) { if (a - from > .05) parts.push([from, a]); from = Math.max(from, b); }
    if (L - from > .05) parts.push([from, L]);
    swap.set(i.id, parts.map(([a, b], k) => { const line = inkLine(i.type, pieceOf(P, a, b)); return k ? line : { ...edit(i, { pts: line.pts, smooth: false }) }; }));
  }
  if (!n) return message('No yellow centre line crosses this hold line, or it is open already.');
  commit(S.items.flatMap(i => swap.get(i.id) || [i]), ids); message('The centre line now stops 0.9 m before and behind the hold line.');
}
/* The tools that draw a line and cut it at once. S.cut remembers the whole line, so the pieces can still be changed. */
function cutLine(it, tool, old = []) {
  const t = TYPES[tool], line = { ...it, type: t.line }, n = t.icao ? icaoItems(line, t) : t.hold ? holdLines(line, t) : t.comb ? combLines(line, t) : t.zip ? zipped(line, ...t.cut) : cornered(line) ? boxDashes(line, ...t.cut) : dashes(line, path(line), ...t.cut), ids = n.map(i => i.id);
  S.cut = { it, tool, ids }; commit([...S.items.filter(i => !old.includes(i.id)), ...n], ids);
}
/* ---------- gates and fences ---------- */
/* A fence has to end exactly at the post of a gate. A gate put on a fence opens it; when the gate is moved, turned or gets another size, the fence follows. */
const isFence = i => !!i.pts && i.layer === 'markings' && !!(typeOf(i).arms || /fence/i.test(i.type));
const postsOf = g => { const h = gateHalf(g.type), a = g.rot * Math.PI / 180; return [-h, h].map(x => [g.at[0] + x * Math.cos(a), g.at[1] - x * Math.sin(a), g.at[2]]); };
const gateHalf = type => TYPES[type].obj.half || TYPES[type].box[2] - .08,      // an open gate: the fence ends at the posts, the leaf stands behind it
   GATE_NEAR = 4, JOINED = .1;
const spread = (P, s) => pieceOf(P, 0, s).at(-1) || P[0];
const endsOf = f => { const P = path(f); return [P[0], P[P.length - 1]]; };
/* The fence with one end (k = 0 or 1) at p: a small difference moves the end, a larger one adds a straight piece. */
function fenceTo(f, k, p) {
  const P = f.pts.slice(), i = k ? P.length - 1 : 0, q = P[i], h = [p[0], p[1], q[2]];
  if (dist(q, p) < .7 || P.length > 2 && dist(P[k ? i - 1 : 1], p) < dist(P[k ? i - 1 : 1], q) && dist(q, p) < 1.5) P[i] = [...h, ...q.slice(3)];
  else { P[i] = [q[0], q[1], q[2], f.smooth ? 1 : 0, 0]; const n = [...h, f.smooth ? 1 : 0, 0]; k ? P.push(n) : P.unshift(n); }
  return edit(f, { pts: P });
}
/* Where a new gate goes at p: into a gap between two fence ends, or onto a fence. Null: no fence here. */
function gateSpot(type, p) {
  if (!$('magnet').checked || S.objRot !== null) return null;
  const half = gateHalf(type), F = S.items.filter(i => isFence(i) && visible(i) && editable(i)), reach = Math.max(1.5, Math.min(4, 14 / S.view.k));
  const face = (a, b) => (Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI + 360) % 360, E = F.flatMap(f => endsOf(f));
  let gap = null, gd = reach;
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
    const l = dist(E[i], E[j]); if (l < 1 || l > 2 * half + 2 * GATE_NEAR || l < 2 * half - GATE_NEAR) continue;
    if (F.some(f => { const P = path(f), e = endsOf(f); return e.includes(E[i]) && e.includes(E[j]) && lengthOf(P) < l + 1; })) continue;      // the two ends of one straight fence are no gap
    const d = nearestOnSegment(p, E[i], E[j]).d; if (d < gd) { gd = d; gap = { at: [(E[i][0] + E[j][0]) / 2, (E[i][1] + E[j][1]) / 2], rot: face(E[i], E[j]) }; }
  }
  if (gap) return gap;
  let best = null, bd = reach;
  for (const f of F) { const P = path(f); let s = 0; for (let i = 1; i < P.length; i++) { const h = nearestOnSegment(p, P[i - 1], P[i]); if (h.d < bd) { bd = h.d; best = { P, s: s + dist(P[i - 1], h.p) }; } s += dist(P[i - 1], P[i]); } }
  if (!best) return null;
  /* both posts on the fence, also in a bend: the straight distance between them is the width of the gate */
  const { P } = best, L = lengthOf(P); if (L < 2 * half) { const h = spread(P, best.s), b = spread(P, Math.min(L, best.s + .5)), a = spread(P, Math.max(0, best.s - .5)); return { at: h, rot: face(a, b) }; }
  let a = Math.min(Math.max(0, best.s - half), L - 2 * half), lo = a, hi = L; const A = spread(P, a);
  if (dist(A, spread(P, hi)) < 2 * half) { const h = spread(P, best.s), n = spread(P, Math.min(L, best.s + .5)), m = spread(P, Math.max(0, best.s - .5)); return { at: h, rot: face(m, n) }; }
  lo = a + 2 * half - .001; let q = lo; while (q < L && dist(A, spread(P, q)) < 2 * half) q = Math.min(L, q + .25); hi = q; lo = Math.max(a, q - .25);
  for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2; dist(A, spread(P, m)) < 2 * half ? lo = m : hi = m; }
  const B = spread(P, hi); return { at: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], rot: face(A, B) };
}
/* Opens every fence at these gates and brings the nearest fence ends to the posts. Gives the new list of pieces. */
function joinGates(items, gates) {
  let n = 0;
  for (const g of gates) {
    const posts = postsOf(g), half = gateHalf(g.type), swap = new Map();
    for (const f of items) {
      if (!isFence(f) || !editable(f)) continue;
      const P = path(f), L = lengthOf(P); let s = 0, from = null; const cuts = [];
      if (!P.some((p, i) => i && nearestOnSegment(g.at, P[i - 1], p).d < half + 1)) continue;
      for (let i = 1; i < P.length; i++) {                     // the part of the fence inside the gate
        const a = seenFrom(g, P[i - 1]), b = seenFrom(g, P[i]), l = dist(a, b); if (l < 1e-6) continue;
        let u = 0, v = 1; for (const [k, w] of [[0, half], [1, 1.5]]) { const d = b[k] - a[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(a[k]) > w) v = -1; continue; } const t = [(-w - a[k]) / d, (w - a[k]) / d].sort((x, y) => x - y); u = Math.max(u, t[0]); v = Math.min(v, t[1]); }
        if (v > u) { const c = [s + u * l, s + v * l], z = cuts.at(-1); if (z && c[0] - z[1] < .01) z[1] = c[1]; else if (c[1] - c[0] > .02) cuts.push(c); }
        s += l;
      }
      if (!cuts.length) continue;
      const parts = []; from = 0; for (const [a, b] of cuts) { if (a - from > 1 && (!from || a - from > 3 * half)) parts.push([from, a]); from = b; }      // a short piece from one post to the other is the corner that the gate cuts off
      if (L - from > 1) parts.push([from, L]);
      swap.set(f.id, parts.map(([a, b], k) => { const line = inkLine(f.type, pieceOf(P, a, b)), q = { pts: line.pts.map(p => [p[0], p[1], p[2], 0, 0]), smooth: false }; return k ? { ...line, ...q } : edit(f, q); })); n++;
    }
    items = items.flatMap(i => swap.get(i.id) || [i]);
    for (const p of posts) {
      let best = null, bd = GATE_NEAR; const other = posts.find(q => q !== p);
      if (items.some(f => isFence(f) && endsOf(f).some(e => dist(e, p) < .005))) continue;
      for (const f of items) if (isFence(f) && editable(f)) endsOf(f).forEach((e, k) => { const d = dist(e, p); if (d < bd && d < dist(e, other) && !items.some(o => isGate(o) && o.id !== g.id && postsOf(o).some(q => dist(q, e) < JOINED))) { bd = d; best = { f, k }; } });
      if (best) { const now = fenceTo(best.f, best.k, p); items = items.map(i => i.id === now.id ? now : i); if (bd > .02) n++; }
    }
  }
  return { items, n };
}
/* The fence follows its gate. Fences that were changed by hand in the same step stay as they are. */
function followGates(before, after, busy) {
  const old = new Map(before.map(i => [i.id, i])), moves = [];
  for (const b of after) { const a = b.at && isGate(b) && old.get(b.id); if (a && a !== b && isGate(a) && (dist(a.at, b.at) > .001 || a.rot !== b.rot || a.type !== b.type)) postsOf(a).forEach((p, k) => moves.push([p, postsOf(b)[k]])); }
  if (!moves.length) return after;
  return after.map(f => {
    const a = old.get(f.id); if (!a || !isFence(f) || !editable(f) || (busy ? busy.has(f.id) : a !== f)) return f;
    const P = a.pts.slice(); let hit = false;
    for (const k of [0, P.length - 1]) { const m = moves.find(([p]) => dist(p, P[k]) < JOINED); if (m) { P[k] = [m[1][0], m[1][1], ...P[k].slice(2)]; hit = true; } }
    return hit ? edit(a, { pts: P }) : f;
  });
}
/* Posts that do not meet their fence: a fence end close by does not touch, or the fence runs on behind the gate. */
function looseJoints() {
  const L = S.items.filter(i => isFence(i) && visible(i)), E = L.flatMap(endsOf); if (!L.length) return [];
  return S.items.filter(i => isGate(i) && visible(i)).flatMap(g => {
    const posts = postsOf(g), [a, b] = posts, behind = [.25, .5, .75].some(u => { const q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; return L.some(f => path(f).some((p, i, P) => i && nearestOnSegment(q, P[i - 1], p).d < .5)); });
    return posts.filter(p => { const d = Math.min(...E.map(e => dist(e, p))); return d > JOINED && (behind || d < GATE_NEAR); });
  });
}
function joinNow(gates) {
  const r = joinGates(S.items, gates.filter(visible)); if (!r.n) return message('Fences and gates already meet, or no fence end is within 4 m of a gate.');
  commit(r.items); message(`${r.n} ${r.n === 1 ? 'place' : 'places'} joined: the fence now ends at the post of the gate. Ctrl+Z takes it back.`);
}
const joinBox = gates => { const all = S.items.filter(isGate), n = looseJoints().length; return !all.length ? [] : [...(gates ? [btn('Join the fence to ' + (gates.length > 1 ? 'these gates' : 'this gate'), () => joinNow(gates), { title: 'Opens the fence at the gate and brings the fence ends to the posts.' })] : []), ...(n || !gates ? [btn('Join all fences and gates', () => joinNow(all))] : []), ...(n ? [el('p', { textContent: `${n} ${n === 1 ? 'post has' : 'posts have'} a fence that does not end exactly there (orange rings).` })] : [])]; };
function cutBox(tool, f) {
  if (TYPES[tool].icao) return icaoBox(TYPES[tool], f);
  if (TYPES[tool].hold) return holdBox(TYPES[tool], f);
  if (TYPES[tool].comb) return combBox(TYPES[tool], f);
  const t = TYPES[tool], set = (k, v) => { if (v >= (t.zip && k ? .02 : .1)) { t.cut[k] = v; f(); } };
  return [widthBox(t.line, ownPaint(t.line) ? TYPES[t.line].fam : t.zip || t.c === WHITE ? 'white' : 'yellow', v => { t.line = v; t.w = TYPES[v].w; f(); }), row(t.zip ? 'Piece, m' : 'Dash, m', num(t.cut[0], v => set(0, v), { min: .1 })), row(t.zip ? 'Step, m' : 'Gap, m', num(t.cut[1], v => set(1, v), { min: .02 }))];
}
function finish(cancel) {
  const d = S.draft, tool = S.tool; S.draft = null; S.snap = null;
  if (!cancel) S.tool = null;
  if (d && d.extend) {
    const it = byId(d.extend), P = d.reverse ? flip(d.pts) : d.pts; S.tool = null;
    if (it && !cancel && d.pts.length > d.start) commit(replace(new Map([[it.id, edit(it, penLine(P))]])), [it.id]);
  } else if (d && !cancel && d.pts.length > 1) {
    const it = { id: newId(), layer: isLight(tool) ? 'lights' : isTaxi(tool) ? 'taxi' : 'markings', src: null, dirty: true, type: TYPES[tool].route || tool, ...penLine(TYPES[tool].arms && S.armsRight ? flip(d.pts) : d.pts) };
    if (TYPES[tool].strip) placeStrip(it); else
    if (TYPES[tool].park) { S.park = null; placeSpots(it); } else
    if (TYPES[tool].cut) cutLine(it, tool); else commit([...S.items, it], [it.id]);
  }
  refresh();
}
/* Enter: finish this line and be ready for the next one of the same kind. With no tool: take the last one again. */
function again() {
  const d = S.draft, tool = S.tool; if (d) finish();
  if (d && !d.extend) { S.tool = tool; S.again = true; refresh(); } else if (!d && !tool && S.last) setTool(S.last);
}
function setTool(t) {
  if (t === 'strip' && S.items.some(i => /^runway_/.test(i.type))) message('This airport already has a runway for AI planes (dashed orange line). Draw a second one only for a second runway.');
  if (isTaxi(t)) { if (!S.layers.includes('taxi')) return message('Parking spots need a restart of the editor: close its black window and start "Helvetia Airport Editor.bat" again.'); S.locked.delete('g:' + TAXI); S.hidden.delete('g:' + TAXI); }
  finish(true); S.tool = S.tool === t && !S.again ? null : t; S.again = false; if (S.tool) S.sel.clear(); S.realSel.clear(); if (S.tool === 'real') S.hidden.delete('g:' + REAL); S.point = null; S.snap = null; refresh(); canvas.focus(); }

/* A new object stands like the last one of its kind; the first one is square to the nearest line. Number in the panel: S.objRot. */
function objectRot(p) {
  if (S.objRot !== null) return S.objRot;
  const last = S.items.filter(i => i.type === S.tool).at(-1); return last ? last.rot : /^obj:emb_spot_/.test(S.tool) ? numberRot(p) : lineRot(p);      // runway lamps: along the runway
}

/* ---------- mouse ---------- */
addEventListener('keydown', e => { if (e.key === 'Escape' && S.tracing) S.stop = true; }, true);
const at = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
canvas.addEventListener('pointerdown', e => {
  canvas.focus(); canvas.setPointerCapture(e.pointerId);
  const s = at(e), w = toWorld(s); S.mouse = s;
  if (e.button === 1 || e.button === 2) { S.drag = { kind: 'pan', from: s, view: { ...S.view }, button: e.button }; return; }
  if (e.button !== 0) return;
  if (S.tool === 'real') { S.drag = { kind: 'auto', from: s, real: true, add: e.ctrlKey || e.shiftKey }; return; }
  if (S.tool) {
    S.last = S.tool; const p = S.snap || w, t = TYPES[S.tool];
    if (t.auto) { S.drag = { kind: 'auto', from: s, net: t.net, miss: t.miss }; return; }
    if (e.ctrlKey && !S.draft) {
      if (paintOf(S.tool) === null) { message('Ctrl and click follows a painted line. It works with the yellow, white and red lines, not with this one.'); return; }
      S.drag = { kind: 'auto', from: s, as: S.tool }; return;
    }
    if (S.tool === 'number') { const n = numberItems(p, numberRot(p)); commit([...S.items, ...n], n.map(i => i.id)); S.tool = null; return refresh(); }
    if (t.click) { const tool = S.tool, it = icaoPlace(tool, w); if (typeof it === 'string') message(it); else { S.tool = null; cutLine(it, tool); } return refresh(); }
    if (t.pad) { const tool = S.tool; S.tool = null; placePad(tool, p, padRot(p)); S.tool = countOn(tool); return refresh(); }
    if (t.write) { const n = signItems(S.tool, p, lineRot(p), undefined, undefined, undefined, undefined, S.redEdge); if (n.length) commit([...S.items, ...n], n.map(i => i.id)); S.tool = countOn(S.tool); return refresh(); }
    if (t.board) { const n = boardItems(w, litRot(w), t.board); if (!n.length) message('Type a text first.'); else { commit([...S.items, ...n], n.map(i => i.id)); S.tool = null; } return refresh(); }
    if (t.lit || t.papi) { const n = setOf(w); if (!n.length) message(t.papi ? 'No runway for AI planes close to this place, or the editor needs a restart.' : 'Type a text first.'); else { commit([...S.items, ...n], n.map(i => i.id)); S.tool = null; } return refresh(); }
    if (isGate({ type: S.tool })) { const g = gateSpot(S.tool, w), it = { id: newId(), layer: 'objects', src: null, dirty: true, type: S.tool, rot: g ? g.rot : objectRot(w), at: g ? [g.at[0], g.at[1], height(g.at)] : [w[0], w[1], height(w)] }; commit(g ? joinGates([...S.items, it], [it]).items : [...S.items, it], [it.id]); S.tool = null; message(g ? 'The fence is open here and ends at both posts. Move or turn the gate: the fence follows.' : ''); return refresh(); }
    if (t.obj) { const it = { id: newId(), layer: t.obj.mark ? 'markings' : 'objects', src: null, dirty: true, type: S.tool, rot: objectRot(w), at: [w[0], w[1], height(w)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (t.solo) { const it = soloSpot(w); commit([...S.items, it], [it.id]); return refresh(); }      // the tool stays on for the next one
    if (t.spot) { const it = { id: newId(), layer: 'taxi', src: null, dirty: true, type: t.spot, rot: (lineRot(p) + 270) % 360, at: [p[0], p[1], p[2] || height(p)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (t.zutritt || t.nowalk) { const it = { id: newId(), layer: 'markings', src: null, dirty: true, type: t.zutritt ? zutrittType(t.zutritt) : nowalkType(t.nowalk), rot: lineRot(p), at: [p[0], p[1], p[2] || height(p)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (t.octagon || t.road) { const it = { id: newId(), layer: 'markings', src: null, dirty: true, type: t.octagon ? octagonType(t.octagon) : roadType(t.road), rot: lineRot(p), at: [p[0], p[1], p[2] || height(p)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (t.halt) { const it = { id: newId(), layer: 'markings', src: null, dirty: true, type: haltType(t.halt), rot: lineRot(p), at: [p[0], p[1], p[2] || height(p)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (t.warn) { const it = { id: newId(), layer: 'markings', src: null, dirty: true, type: warnType(t.warn), rot: lineRot(p), at: [p[0], p[1], p[2] || height(p)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (t.dot) { const it = { id: newId(), layer: 'markings', src: null, dirty: true, type: dotAt(p), rot: 0, at: [p[0], p[1], p[2] || height(p)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (t.size) { const it = { id: newId(), layer: 'markings', src: null, dirty: true, type: S.tool + (t.sign && S.signSize[S.tool] ? '_' + S.signSize[S.tool] : ''), rot: t.sign ? lineRot(p) : (numberRot(p) + (t.arrow ? 90 : 0)) % 360, at: [p[0], p[1], p[2] || height(p)] }; commit([...S.items, it], [it.id]); S.tool = null; return refresh(); }
    if (!S.draft) S.draft = { pts: [] };
    const L = S.draft.pts, spot = penSpot(w, e.shiftKey), q = [spot[0], spot[1], spot[2] || height(spot), 1, 0];
    if (closes(q)) { L.push(L[0].slice()); return finish(); }
    const end = L[L.length - 1];                                    // a click on the last curve point: straight from there
    if (end && (end[5] || end[6]) && Math.hypot(...[0, 1].map(k => toScreen(end)[k] - s[k])) < 9) { L[L.length - 1] = withHandles(end, [0, 0], handlesOf([end], 0)[1]); S.snap = null; return refresh(); }
    if (!L.length || dist(L[L.length - 1], q) * S.view.k > 3) { L.push(q); S.drag = { kind: 'pen', i: L.length - 1, from: s }; }
    S.snap = null; return refresh();
  }
  const h = handles().filter(h => Math.hypot(h.p[0] - s[0], h.p[1] - s[1]) < 9).sort((a, b) => 'pt,ctl,round,plus,mid'.indexOf(a.kind) - 'pt,ctl,round,plus,mid'.indexOf(b.kind))[0];
  if (h && h.kind === 'turn') { const items = chosen(), c = toScreen(pivot(items)); S.drag = { kind: 'turn', items, c, start: Math.atan2(h.p[1] - c[1], h.p[0] - c[0]), before: S.items, from: s, deg: 0 }; return; }
  if (h && h.kind === 'size') { S.drag = { kind: 'size', sign: signOf(chosen()), before: S.items, from: s }; return; }
  if (h) {
    const it = chosen()[0];
    if (h.kind === 'plus') {
      const P = (h.i === 0 ? flip(it.pts) : it.pts).map(p => it.smooth ? p.slice() : [p[0], p[1], p[2], 1, p[4] || 0]); S.tool = it.type;
      S.draft = { pts: P, extend: it.id, reverse: h.i === 0, start: P.length }; return refresh();
    }
    if (h.kind === 'ctl' || h.kind === 'pt' && e.altKey) { S.point = h.i; S.drag = { kind: 'ctl', id: it.id, i: h.i, side: h.side || 0, both: h.kind === 'pt', before: S.items, from: s }; return refresh(); }
    if (h.kind === 'round') { S.point = h.i; S.drag = { kind: 'round', id: it.id, h, before: S.items, from: s }; return refresh(); }
    S.point = h.kind === 'pt' ? h.i : null; S.drag = { kind: h.kind, id: it.id, i: h.i, before: S.items, from: s }; return refresh();
  }
  if (e.shiftKey) { S.drag = { kind: 'box', from: s }; return; }
  const it = hit(s);
  if (it && S.sel.has(it.id) && !e.ctrlKey && editable(it)) S.drag = { kind: 'move', copy: e.altKey, from: s, w, before: S.items, items: chosen().filter(editable) };
  else S.drag = { kind: 'pan', from: s, view: { ...S.view }, button: 0, click: it, add: e.ctrlKey };
});
canvas.addEventListener('pointermove', e => {
  const s = at(e), w = toWorld(s), d = S.drag; S.mouse = s; S.shift = e.shiftKey;
  const far = d && Math.hypot(s[0] - d.from[0], s[1] - d.from[1]) > 3;
  if (!d) S.snap = S.tool && !TYPES[S.tool].auto && !TYPES[S.tool].obj && TYPES[S.tool].g !== OBJECTS ? snap(w, S.draft && S.draft.extend) : null;
  else if (d.kind === 'pan') { if (far || d.moved) { d.moved = true; S.view.e = d.view.e - (s[0] - d.from[0]) / S.view.k; S.view.n = d.view.n + (s[1] - d.from[1]) / S.view.k; } }
  else if (d.kind === 'pen') { if (far || d.moved) { d.moved = true; const p = S.draft.pts[d.i]; S.draft.pts[d.i] = [p[0], p[1], p[2], 0, 0, w[0] - p[0], w[1] - p[1]]; } }
  else if (d.kind === 'ctl') {
    if (far || d.moved) {
      d.moved = true; const it = byId(d.id), P = it.pts.map(p => it.smooth ? p : [p[0], p[1], p[2], 1, p[4] || 0]), p = P[d.i];
      const H = handlesOf(P, d.i), v = [w[0] - p[0], w[1] - p[1]]; H[d.side] = v; if (d.both || e.altKey) H[1 - d.side] = [-v[0], -v[1]];
      P[d.i] = withHandles(p, ...H); S.items = replace(new Map([[it.id, edit(it, { pts: P, smooth: true })]]));
    }
  } else if (d.kind === 'turn' && (far || d.moved)) {
    d.moved = true; let deg = (Math.atan2(s[1] - d.c[1], s[0] - d.c[0]) - d.start) * 180 / Math.PI; deg = ((deg + 540) % 360) - 180;
    if (e.shiftKey) deg = Math.round(deg / 15) * 15;
    d.deg = deg; S.items = d.before; const f = turned(d.items, deg, 1); S.items = followGates(d.before, replace(new Map(d.items.map(i => [i.id, edit(i, f(i))]))), new Set(d.items.map(i => i.id)));
  } else if (d.kind === 'size' && (far || d.moved)) {
    d.moved = true; const want = dist(w, d.sign.at) / halfOf(d.sign), zk = nearest(d.sign.look, want);
    if (zk !== d.zk) {
      d.zk = zk; const n = signItems(d.sign.kind, d.sign.at, d.sign.rot, d.sign.text, zk, d.sign.wide, d.sign.roof, d.sign.edge).filter(i => d.sign.ring || typeOf(i).sign !== 'ring');
      S.items = [...d.before.filter(i => !d.sign.all.includes(i)), ...n]; S.sel = new Set(n.map(i => i.id)); drawProps();
    }
  } else if (d.kind === 'round' && (far || d.moved)) {
    d.moved = true; const it = byId(d.id), c = toScreen(it.pts[d.h.i]), out = (s[0] - c[0]) * d.h.dir[0] + (s[1] - c[1]) * d.h.dir[1] - 20;
    setRadius(it, d.h.i, Math.min(500, Math.max(0, out) / S.view.k / d.h.per));
  } else if ((d.kind === 'pt' || d.kind === 'mid') && (far || d.moved)) {
    if (d.kind === 'mid') {                                     // bend: the new point is a curve, the points that were there stay corners
      const x = byId(d.id), P = x.pts.map(p => x.smooth ? p : [p[0], p[1], p[2], 1, p[4] || 0]); P.splice(d.i, 0, [w[0], w[1], P[d.i][2], 0]);
      S.items = replace(new Map([[x.id, edit(x, { pts: P, smooth: true })]])); d.kind = 'pt'; S.point = d.i;
    }
    d.moved = true; const it = byId(d.id), P = it.pts.slice(); S.snap = snap(w, it.id); const p = S.snap || w;
    P[d.i] = [p[0], p[1], ...P[d.i].slice(2)]; S.items = replace(new Map([[it.id, edit(it, { pts: P })]]));
  } else if (d.kind === 'move' && (far || d.moved)) {
    d.moved = true; const de = w[0] - d.w[0], dn = w[1] - d.w[1];
    if (d.copy) {                                               // Alt: leave the pieces where they are and move copies
      if (!d.made) { d.made = true; d.items = copies(d.items, () => ({})); S.items = [...S.items, ...d.items]; S.sel = new Set(d.items.map(i => i.id)); }
      S.step = [de, dn];
    }
    S.items = replace(new Map(d.items.map(i => [i.id, edit(i, shift(i, de, dn))]))); if (!d.copy) S.items = followGates(d.before, S.items, new Set(d.items.map(i => i.id)));
  }
  const ll = toLonLat(w[0] + ORIGIN_E, w[1] + ORIGIN_N), g = swissGrid(...ll);
  $('coords').textContent = `E ${g[0].toFixed(1)}  N ${g[1].toFixed(1)}`;
  canvas.style.cursor = S.tool === 'real' && !d ? (realAt(s) ? 'pointer' : 'default') : S.tool ? 'crosshair' : d && d.kind === 'pan' && d.moved ? 'grabbing' : hit(s) ? 'pointer' : 'default';
  draw();
});
function drop(e) {
  const d = S.drag; S.drag = null; if (!d) return;
  if (d.kind === 'pan' && !d.moved) {
    if (d.button === 2 && S.draft) finish();
    else if (d.button === 0) { S.point = null; if (!d.add) S.sel.clear(); if (d.click) { const on = S.sel.has(d.click.id); for (const i of wholeOf(d.click)) on ? S.sel.delete(i.id) : S.sel.add(i.id); } }
  } else if (/pt|move|round|ctl|size|turn/.test(d.kind) && d.moved) { const now = S.items; S.items = d.before; commit(now); }
  else if (d.real) { if (e.type === 'pointerup') realDrop(d, at(e)); }
  else if (d.kind === 'auto') { const q = at(e), a = toWorld(d.from), b = toWorld(q); if (e.type === 'pointerup' && d.miss) { if (Math.hypot(q[0] - d.from[0], q[1] - d.from[1]) >= 6) findMissed(a, b); else { const i = missedNow().findIndex(m => m.P.some((p, k) => k && nearestOnSegment(a, m.P[k - 1], p).d < 9 / S.view.k)); if (i >= 0) S.missed.i = i; } refresh(); } else if (e.type === 'pointerup' && d.net) { Math.hypot(q[0] - d.from[0], q[1] - d.from[1]) < 6 ? makeRoutes(a) : makeRoutes(a, b); refresh(); } else if (e.type === 'pointerup') Math.hypot(q[0] - d.from[0], q[1] - d.from[1]) < 6 ? trace(a, null, d.as) : trace(a, b, d.as); }
  else if (d.kind === 'box') {
    const a = toWorld(d.from), b = toWorld(at(e)), [x0, x1] = [a[0], b[0]].sort((p, q) => p - q), [y0, y1] = [a[1], b[1]].sort((p, q) => p - q);
    for (const it of S.items) if (visible(it) && editable(it) && (it.pts ? path(it) : [it.at]).every(p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1)) S.sel.add(it.id);
  }
  S.snap = null; refresh();
}
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('dblclick', e => {
  if (S.draft) return finish();
  const s = at(e), h = handles().find(h => h.kind === 'pt' && Math.hypot(h.p[0] - s[0], h.p[1] - s[1]) < 9), it = chosen()[0];
  const c = !h && handles().find(h => h.kind === 'ctl' && Math.hypot(h.p[0] - s[0], h.p[1] - s[1]) < 9);
  if (c) return change([it], x => ({ pts: x.pts.map((p, i) => { if (i !== c.i) return p; const H = handlesOf(x.pts, i); H[c.side] = [0, 0]; return withHandles(p, ...H); }) }));
  const g = !h && hit(s); if (g && wholeOf(g).length > 1) { S.sel = new Set(wholeOf(g).map(i => i.id)); return refresh(); }
  if (h) change([it], x => ({ smooth: true, pts: x.pts.map((p, i) => i === h.i ? [p[0], p[1], p[2], x.smooth && p[3] ? 0 : x.smooth ? 1 : 0] : x.smooth ? p : [p[0], p[1], p[2], 1, p[4] || 0]) }));
});
canvas.addEventListener('wheel', e => {
  e.preventDefault(); const s = at(e), w = toWorld(s), [W, H] = size();
  S.view.k = Math.max(.02, Math.min(60, S.view.k * Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016))));
  S.view.e = w[0] - (s[0] - W / 2) / S.view.k; S.view.n = w[1] + (s[1] - H / 2) / S.view.k; draw();
}, { passive: false });
addEventListener('keydown', e => {
  if ($('dialog').open || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox' && e.target.type !== 'range') return;
  const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'z' && S.draft) { e.preventDefault(); if (S.draft.pts.length > (S.draft.start || 0)) S.draft.pts.pop(); if (!S.draft.pts.length) S.draft = null; refresh(); }
  else if (c && k === 'z') { e.preventDefault(); e.shiftKey ? step('redo', 'undo') : step('undo', 'redo'); }
  else if (c && k === 'y') { e.preventDefault(); step('redo', 'undo'); }
  else if (c && k === 'd') { e.preventDefault(); duplicate(chosen(), i => shift(i, ...S.step)); }
  else if (k === 'escape') { if (S.draft) finish(true); else if (S.tool) setTool(null); else { S.sel.clear(); refresh(); } }
  else if (k === 'enter' && (S.draft || e.target.tagName !== 'BUTTON')) { e.preventDefault(); again(); }
  else if (k === 'delete' || k === 'backspace') {
    e.preventDefault();
    if (S.draft) { if (S.draft.pts.length > (S.draft.start || 0)) S.draft.pts.pop(); if (!S.draft.pts.length) S.draft = null; draw(); } else removeSelected();
  } else if (k.startsWith('arrow') && document.activeElement === canvas && chosen().length) {
    e.preventDefault(); const m = e.shiftKey ? 1 : .1, v = { arrowleft: [-m, 0], arrowright: [m, 0], arrowup: [0, m], arrowdown: [0, -m] }[k];
    change(chosen(), i => shift(i, ...v));
  } else if (k === 'f' && !c) fit(S.tool === 'real' && S.realSel.size ? realChosen().map(b => ({ pts: b.out })) : chosen());
});
new ResizeObserver(draw).observe(canvas);

/* ---------- real buildings: swisstopo's own, placed by another tool. Here they can only be deleted and brought back. A deleted one is an item of the layer "real", so undo, the draft and a helper's file know it. ---------- */
const realItem = b => ({ id: 'real:' + b.name, layer: 'real', type: 'real:' + b.name, src: null, dirty: false, at: b.at, rot: 0 });
const realGone = () => new Set(S.items.filter(i => i.layer === 'real').map(i => i.type.slice(5)));
const realShown = () => S.real.length > 0 && !S.hidden.has('g:' + REAL), realChosen = () => S.real.filter(b => S.realSel.has(b.name));
/* The smallest box around the outline: middle, length, width, and the compass direction of the long side. */
function realBox(b) {
  if (b.box) return b.box; let best = null; const P = b.out;
  for (let i = 0; i < P.length; i++) {
    const q = P[(i + 1) % P.length], a = Math.atan2(q[1] - P[i][1], q[0] - P[i][0]), c = Math.cos(a), s = Math.sin(a), u = P.map(p => p[0] * c + p[1] * s), v = P.map(p => p[1] * c - p[0] * s);
    const u0 = Math.min(...u), u1 = Math.max(...u), v0 = Math.min(...v), v1 = Math.max(...v), w = u1 - u0, h = v1 - v0; if (best && w * h >= best.area) continue;
    const x = (u0 + u1) / 2, y = (v0 + v1) / 2; best = { area: w * h, mid: [x * c - y * s, x * s + y * c], long: Math.max(w, h), wide: Math.min(w, h), dir: (90 - (w >= h ? a : a + Math.PI / 2) * 180 / Math.PI + 720) % 360 };
  }
  return b.box = best;
}
const realKind = b => ({ hall: 'Hall', house: 'House', office: 'Office building', open: 'Open shed', util: 'Small building', work: 'Workshop', depot: 'Store' })[b.kind] || 'Building';
const realSize = b => { const r = realBox(b); return `${r.long.toFixed(1)} x ${r.wide.toFixed(1)} m, ${b.h.toFixed(1)} m high`; };
function insideOf(P, p) { let on = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > p[1] !== P[j][1] > p[1] && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) on = !on; return on; }
function realAt(s) {
  if (!realShown()) return null; const p = toWorld(s), tol = 6 / S.view.k; let best = null;
  for (const b of S.real) if ((!best || realBox(b).area < realBox(best).area) && (insideOf(b.out, p) || b.out.some((q, i) => nearestOnSegment(p, q, b.out[(i + 1) % b.out.length]).d < tol))) best = b;
  return best;
}
function drawReal(W, H) {
  if (!realShown()) return; const gone = realGone(), on = S.tool === 'real';
  ctx.save(); ctx.lineJoin = 'round';
  for (const b of S.real) {
    const P = b.out.map(toScreen); if (!inView(P, W, H)) continue; const sel = on && S.realSel.has(b.name), off = gone.has(b.name);
    ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath();
    if (sel) { ctx.fillStyle = '#ff2fa82e'; ctx.fill(); }
    ctx.setLineDash(off ? [6, 5] : []); ctx.lineWidth = (sel ? 3 : on ? 1.8 : 1.1) + 1.6; ctx.strokeStyle = '#1b103899'; ctx.stroke(); ctx.lineWidth = sel ? 3 : on ? 1.8 : 1.1; ctx.strokeStyle = sel ? '#ff2fa8' : off ? '#ff9a8a' : '#cdb4ff'; ctx.stroke();
  }
  ctx.restore();
}
function drawRealTip(W) {
  if (S.tool !== 'real' || !S.mouse || S.drag) return; const b = realAt(S.mouse); if (!b) return;
  const t = `${realKind(b)}${realGone().has(b.name) ? ', deleted' : ''}: ${realSize(b)}`; ctx.save(); ctx.font = '13px Arial, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const w = ctx.measureText(t).width + 14, x = Math.max(4, Math.min(W - w - 4, S.mouse[0] + 14)), y = Math.max(16, S.mouse[1] - 20); ctx.fillStyle = '#0a1420e0'; ctx.fillRect(x, y - 12, w, 24); ctx.fillStyle = '#fff'; ctx.fillText(t, x + 7, y); ctx.restore();
}
function realDrop(d, s) {
  if (Math.hypot(s[0] - d.from[0], s[1] - d.from[1]) < 6) {
    const b = realAt(s), on = b && S.realSel.has(b.name); if (!d.add) S.realSel.clear(); if (b) d.add && on ? S.realSel.delete(b.name) : S.realSel.add(b.name);
  } else {
    const a = toWorld(d.from), q = toWorld(s), [x0, x1] = [a[0], q[0]].sort((m, n) => m - n), [y0, y1] = [a[1], q[1]].sort((m, n) => m - n); if (!d.add) S.realSel.clear();
    for (const b of S.real) if (b.out.every(p => p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1)) S.realSel.add(b.name);
  }
  refresh();
}
function realDelete() { const gone = realGone(), n = realChosen().filter(b => !gone.has(b.name)); if (n.length) commit([...S.items, ...n.map(realItem)]); }
function realBack() { const n = new Set(realChosen().map(b => 'real:' + b.name)); if (S.items.some(i => i.layer === 'real' && n.has(i.type))) commit(S.items.filter(i => i.layer !== 'real' || !n.has(i.type))); }
/* One of our own models in the place of a deleted building: middle on middle, long side along long side. */
const ownModels = () => MODELS.filter(m => /^Swiss/.test(m.group) && !m.mark);
const ownMid = i => { const b = typeOf(i).box, x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, a = i.rot * Math.PI / 180; return [i.at[0] + x * Math.cos(a) + y * Math.sin(a), i.at[1] - x * Math.sin(a) + y * Math.cos(a)]; };
const ownIn = b => S.items.find(i => i.layer === 'objects' && typeOf(i).obj && /^Swiss/.test(typeOf(i).obj.group) && dist(ownMid(i), realBox(b).mid) < 1);
function ownSpot(b, type, rot) { const m = ownMid({ type, layer: 'objects', at: [0, 0], rot }), r = realBox(b); return { rot, at: [r.mid[0] - m[0], r.mid[1] - m[1], b.at[2]] }; }
const fits = (m, b) => { const w = m.box[2] - m.box[0], l = m.box[3] - m.box[1], r = realBox(b); return Math.max(Math.abs(Math.max(w, l) / r.long - 1), Math.abs(Math.min(w, l) / r.wide - 1)); };
function putOwn(b, name) {
  const type = 'obj:' + name, x = TYPES[type].box, old = ownIn(b), rot = (realBox(b).dir + (x[2] - x[0] >= x[3] - x[1] ? 270 : 0)) % 360;
  commit([...S.items.filter(i => i !== old), { id: newId(), layer: 'objects', src: null, dirty: true, type, ...ownSpot(b, type, rot) }]);
}
const flipOwn = b => { const i = ownIn(b); if (i) commit(replace(new Map([[i.id, edit(i, ownSpot(b, i.type, (i.rot + 180) % 360))]]))); };
/* Where this building really stands at the open airport: [east, north, heading], the nearest one if there are several. From assets/real_spots.json, kept in the list of buildings. */
const spotOf = i => { const s = i.at && (typeOf(i).obj || {}).spots, L = s && s[S.code]; return L && L.length ? [...L].sort((a, b) => dist(a, i.at) - dist(b, i.at))[0] : null; };
const onSpot = (i, s) => dist(i.at, s) < .02 && Math.abs((i.rot - s[2] + 540) % 360 - 180) < .02;
const toSpot = i => { const s = spotOf(i); return { at: [s[0], s[1], height(s)], rot: s[2] }; };
const offSpot = () => S.items.filter(i => { const s = i.layer === 'objects' && editable(i) && spotOf(i); return s && !onSpot(i, s); });
/* All of them in one undo step. One that stands more than 15 m away is left alone: it may be there on purpose. */
function allOnSpots() {
  const L = offSpot(), near = L.filter(i => dist(i.at, spotOf(i)) <= 15), far = L.length - near.length;
  if (!L.length) return message(S.items.some(i => i.layer === 'objects' && spotOf(i)) ? 'Nothing to move: every unlocked building with a known real spot stands on it.' : 'No Swiss building with a known real spot is placed here.');
  if (near.length) change(near, toSpot);
  message((near.length === 1 ? '1 building was' : near.length + ' buildings were') + ' put on the real spot.' + (far ? ' ' + far + (far === 1 ? ' stands' : ' stand') + ' more than 15 m away and stayed.' : ''));
}
/* Our own models that stand on a real building that is still there: more than 30 % of the smaller outline is covered. m.foot = the parts of a building that does not fill its box. */
const footOf = i => { const m = typeOf(i).obj, b = m.box, a = i.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return (m.foot || [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]]).map(P => P.map(([x, y]) => [i.at[0] + x * c + y * s, i.at[1] - x * s + y * c])); };
const areaOf = P => Math.abs(P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + (p[0] - P[0][0]) * (q[1] - P[0][1]) - (q[0] - P[0][0]) * (p[1] - P[0][1]); }, 0)) / 2;
function covered(A, B) {        // share of the smaller of two outlines (each a list of parts) that lies on the other one
  const size = X => X.reduce((t, P) => t + areaOf(P), 0), [S1, S2] = size(A) <= size(B) ? [A, B] : [B, A], P = S1.flat(), lim = k => [Math.min(...P.map(p => p[k])), Math.max(...P.map(p => p[k]))], [x0, x1] = lim(0), [y0, y1] = lim(1), on = (X, p) => X.some(Q => insideOf(Q, p)); let n = 0, both = 0;
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) { const p = [x0 + (i + .5) * (x1 - x0) / 32, y0 + (j + .5) * (y1 - y0) / 32]; if (on(S1, p)) { n++; if (on(S2, p)) both++; } }
  return n ? both / n : 0;
}
const under = new Map();        // the answers for models that did not move
function standsOn() {
  const gone = realGone(), out = [];
  for (const i of S.items) {
    if (i.layer !== 'objects' || !i.at) continue; const m = typeOf(i).obj; if (!m || m.mark || !/^Swiss/.test(m.group)) continue;
    const key = [S.code, m.name, ...i.at.slice(0, 2), i.rot].join(' ');
    if (!under.has(key)) {
      if (under.size > 500) under.clear(); const F = footOf(i), P = F.flat(), x = P.map(p => p[0]), y = P.map(p => p[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y);
      under.set(key, S.real.filter(b => b.out.some(p => p[0] > x0) && b.out.some(p => p[0] < x1) && b.out.some(p => p[1] > y0) && b.out.some(p => p[1] < y1) && covered([b.out], F) > .3).map(b => b.name));
    }
    const names = under.get(key).filter(n => !gone.has(n)); if (names.length) out.push({ i, title: m.title, names });
  }
  return out;
}
function deleteUnder(id) { const w = standsOn().find(w => w.i.id === id); if (w) commit([...S.items, ...S.real.filter(b => w.names.includes(b.name)).map(realItem)]); }
function realPanel() {
  const c = realChosen(), gone = realGone(), off = c.filter(b => gone.has(b.name)).length, out = [el('p', { textContent: 'Click a building, or drag a box around several. Ctrl or Shift: add more. Then delete it, or bring it back. The right mouse button moves the map.' })];
  if (!c.length) return [...out, el('p', { textContent: `${S.real.length} buildings here, ${S.real.filter(b => gone.has(b.name)).length} deleted. Deleted ones have a dashed outline.` })];
  out.push(el('p', { textContent: c.length === 1 ? `${realKind(c[0])}${off ? ', deleted' : ''}: ${realSize(c[0])}.` : `${c.length} chosen, ${off} of them deleted.` }));
  const g = el('div', { className: 'grid' }); if (off < c.length) g.append(btn(c.length === 1 ? 'Delete building' : `Delete ${c.length - off} buildings`, realDelete, { className: 'danger', title: 'Delete key' })); if (off) g.append(btn('Bring back', realBack)); out.push(g);
  if (c.length === 1 && off) {
    const b = c[0], here = ownIn(b), M = ownModels().sort((p, q) => fits(p, b) - fits(q, b)), good = M.filter(m => fits(m, b) <= .1); if (!M.length) return out;
    const o = m => el('option', { value: m.name, textContent: `${m.title}, ${[m.box[2] - m.box[0], m.box[3] - m.box[1]].sort((p, q) => q - p).map(v => v.toFixed(0)).join(' x ')} m` }), s = el('select', {});
    if (good.length) s.append(el('optgroup', { label: 'Fits this place' }, ...good.map(o))); s.append(el('optgroup', { label: good.length ? 'Other sizes' : 'None fits, nearest first' }, ...M.slice(good.length).map(o))); s.value = here ? typeOf(here).obj.name : M[0].name;
    out.push(row('Own model', s), btn(here ? 'Change to this model' : 'Put own model here', () => putOwn(b, s.value))); if (here) out.push(btn('Turn it by 180°', () => flipOwn(b), { title: 'The green edge shows the door side' }));
  }
  return out;
}
/* What "Put into the map" will write: [deleted since the last time, brought back]. */
function realNews() { const gone = realGone(); return [S.real.filter(b => !b.gone && gone.has(b.name)).length, S.real.filter(b => b.gone && !gone.has(b.name)).length]; }
const realWords = ([a, b]) => `Real buildings: ${a} deleted, ${b} brought back.`;
const realButton = el('button', { hidden: true, title: 'Outlines of the real buildings on the map', onclick: () => { S.button = 'real'; setTool('real'); } }, el('span', {}, 'Real buildings', el('small', { textContent: 'delete them or bring them back', style: 'display:block' }))); realButton.dataset.tool = 'real'; $('models').prepend(realButton);

/* ---------- panels ---------- */
function el(tag, props = {}, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
function showTab(objects) {
  $('palette').hidden = objects; $('models').hidden = !objects;
  $('tabLines').setAttribute('aria-selected', !objects); $('tabObjects').setAttribute('aria-selected', objects);
}
$('tabLines').onclick = () => showTab(false); $('tabObjects').onclick = () => showTab(true);
/* The list of buildings, by kind, with a small picture and the size. */
function buildModels() {
  const words = $('modelSearch').value.trim().toLowerCase().split(/\s+/), out = []; let g = null;
  for (const m of MODELS.filter(m => !m.tile && !m.part).sort((a, b) => (/^Swiss/.test(b.group) * 2 + !!b.mark) - (/^Swiss/.test(a.group) * 2 + !!a.mark))) {
    if (!words.every(w => (m.title + ' ' + m.name + ' ' + m.group).toLowerCase().includes(w))) continue;
    if (m.group !== g) {
      out.push(el('h2', { textContent: g = m.group }));
      if (g === 'Swiss buildings') { const all = btn('Put all on their real spots', allOnSpots, { title: 'All Swiss buildings of this airport that stand within 15 m of their real spot. One undo brings them all back.' }); all.style.cssText = 'display:block;width:calc(100% - 16px);margin:4px 8px 8px;text-align:center'; out.push(all);
        const see = el('input', { type: 'checkbox', checked: seeBuildings, onchange: e => { seeBuildings = e.target.checked; localStorage.seeBuildings = seeBuildings ? '1' : ''; draw(); } }), lab = el('label', { title: 'Shows the lines under the buildings, so you can see and click them' }, see, ' See through buildings'); lab.style.cssText = 'display:block;margin:4px 8px 8px;cursor:pointer'; out.push(lab); }
    }
    const id = idOf(m), b = m.box, size = id === gateType('airbase', 6) && TYPES[gateType('airbase', 4)] ? '1.2 to 10 m wide, for people and cars' : id === gateType('bar', 15) ? '6 to 30 m wide, for cars and planes' : id === gateType('bar_open_r', 10) ? '6 to 30 m wide, leaf right or left' : id === gateType('airbase_open', 6) ? '1.2 to 10 m wide, for people and cars' : m.high ? `line, ${m.high} m high` : m.arms ? 'line, 2 m high' : m.mark === 'line' ? `line, ${m.wide} m wide` : [b[2] - b[0], b[3] - b[1], ...(m.mark ? [] : [b[4]])].map(v => +v.toFixed(v < 10 ? 1 : 0)).join(' x ') + ' m';
    const r = el('button', { onclick: () => { S.button = id; S.objRot = null; setTool(id); }, title: m.arms ? TALL : m.name }, el('img', m.pic.includes('s') ? { src: PICS + encodeURIComponent(m.name) + '.side.png', alt: '', loading: 'lazy' } : { hidden: true }), el('span', {}, m.title, el('small', { textContent: size })));
    r.dataset.tool = id; r.setAttribute('aria-pressed', S.tool === id); out.push(r);
  }
  if (!words[0] && TYPES['obj:course_0']) for (const id of ['papi', 'lit']) {
    const r = el('button', { onclick: () => { S.button = id; S.objRot = null; setTool(id); } }, el('span', {}, TYPES[id].n, el('small', { textContent: id === 'lit' ? '10-28, A1, arrows' : 'turns to the runway by itself' }))); r.dataset.tool = id; r.setAttribute('aria-pressed', S.tool === id); out.unshift(r);
  }
  $('modelList').replaceChildren(...(out.length ? out : [el('p', { textContent: MODELS.length ? 'Nothing found.' : 'The list of buildings is not installed yet.' })]));
}
$('modelSearch').oninput = buildModels;
/* Search in the list of lines, signs and lights: every word must be in the name or in the name of the group. */
const toolSearch = el('input', { type: 'search', id: 'toolSearch', placeholder: 'Search, for example green light', oninput: () => {
  const words = toolSearch.value.trim().toLowerCase().split(/\s+/).map(w => w.length > 3 ? w.replace(/s$/, '') : w); let head = null, n = 0;
  for (const e of $('palette').children) {
    if (e.tagName === 'H2') { head = e; e.hidden = true; }
    else if (e.dataset.tool) { e.hidden = !words.every(w => (e.textContent + ' ' + head.textContent).toLowerCase().includes(w)); if (!e.hidden) { head.hidden = false; n++; } }
  }
  nothing.hidden = n > 0;
} }), nothing = el('p', { textContent: 'Nothing found.', hidden: true });
toolSearch.setAttribute('aria-label', 'Search lines, signs and lights'); toolSearch.style.cssText = 'width:calc(100% - 16px);margin:8px 8px 0'; nothing.style.margin = '8px';
const FIRST = ['board', 'afb_spot_red_green', 'lamp_pair', 'lamp_row', 'lamp_one'], first = id => FIRST.includes(id) ? FIRST.indexOf(id) : 9;      // first in the list of lights: people look for them
function buildPalette() {
  $('palette').append(toolSearch, nothing);
  for (const g of [...GROUPS, TAXI]) {
    if (g === OBJECTS || g === WEAR) continue;
    $('palette').append(el('h2', { textContent: g }));
    for (const [id, t] of Object.entries(TYPES).sort((a, b) => first(a[0]) - first(b[0]))) {
      if (t.g !== g || t.sub) continue;
      const c = el('canvas', { width: 92, height: 44 }), x = c.getContext('2d'); x.fillStyle = t.g === 'Lights' ? '#33402f' : '#55585a'; x.fillRect(0, 0, 92, 44);
      if (t.write) t.write === 'paint' ? [...'abc'].forEach((q, i) => drawSymbol(x, TYPES['marking_stand_' + q], [46 + (i - 1) * 13, 22], 0, 11)) : (t.write === 'stand' ? ['marking_stand_circle', 'marking_stand_7'] : [0, 1, 2]).forEach((q, i) => t.write === 'stand' ? drawSymbol(x, TYPES[q], [46, 22], 0, 4.4) : drawSymbol(x, TYPES[`marking_${t.write === 'mixed' ? ['yellow', 'black', 'yellow'][i] : t.write}_${t.chars ? CHARS[t.chars[i]] || t.chars[i] : 'abc'[i]}`], [46 + (i - 1) * (t.write === 'white' ? 13 : 8.4), t.roof ? 26 : 22], 0, t.write === 'white' ? 13 : 20)), t.roof && drawSymbol(x, TYPES[`marking_roof_${boxOf(t.write)}_3`], [46, 5], 0, 20);
      else if (t.pad) { const z = t.icon || { circle: 4.2, panel: 7 }[t.pad] || 10; drawPad(x, id, [0, 0, 1], 0, z, q => [46 + q[0] * z, 22 - q[1] * z]); }
      else if (t.zutritt) drawSymbol(x, TYPES.marking_zutritt_a_400, [46, 21], 0, 13);
      else if (t.nowalk) drawSymbol(x, TYPES.marking_nowalk_100, [46, 21], 0, 30);
      else if (t.octagon) drawSymbol(x, TYPES.marking_octagon_stop_210, [46, 21], 0, 15);
      else if (t.road) drawSymbol(x, TYPES.marking_roadarrow_straight_640, [46, 21], 90, 7);
      else if (t.halt) drawSymbol(x, TYPES.marking_nostop_300, [46, 21], 0, 10);
      else if (t.warn) drawSymbol(x, TYPES.marking_warn_left_200, [46, 27], 0, 22);
      else if (t.dot) drawSymbol(x, TYPES.marking_dot_blue_edge, [46, 22], 0, 26);
      else if (t.board) { x.fillStyle = '#b3202c'; x.fillRect(8, 10, 50, 20); x.fillStyle = '#111'; x.fillRect(58, 10, 26, 20); x.strokeStyle = '#ffd21f'; x.lineWidth = 1.5; x.strokeRect(59, 11, 24, 18); x.fillStyle = '#ccc'; x.fillRect(16, 30, 3, 6); x.fillRect(72, 30, 3, 6); x.font = 'bold 14px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('10-28', 33, 21); x.fillStyle = '#ffd21f'; x.fillText('A1', 71, 21); }
      else if (t.sign) drawSymbol(x, t, [46, 22], 0, 9);
      else if (t.text || t.size) drawSymbol(x, { ...t, size: 9 }, [46, 22], 0, 3.4);
      else if (id === 'lamp_pair') { drawBeams(x, [[0, GLOW.green]], [50, 13], 0, 32); drawLamp(x, [], [50, 13], 0, 6, GLOW.green); drawBeams(x, [[Math.PI, GLOW.red]], [42, 31], 0, 32); drawLamp(x, [], [42, 31], 0, 6, GLOW.red); }
      else if (id === 'lamp_one' || t.icao === 'lamps') { x.lineWidth = 1; for (const v of id === 'lamp_one' ? [46] : [12, 80]) { drawBeams(x, TYPES.emb_spot_white_white_30m.beams, [v, 22], 0, id === 'lamp_one' ? 30 : 0); drawLamp(x, [], [v, 22], 0, 6, '#fff'); } if (t.icao) stroke(x, [[22, 22], [70, 22]], 1.5, '#fff', [5, 4]); }
      else if (t.icao) { const bar = (a, b, w, h) => { x.fillStyle = t.c; x.fillRect(a, b, w, h); };
        if (t.icao === 'thr') for (const v of [0, 1, 2, 3]) { bar(26, 5 + v * 4.4, 40, 2.4); bar(26, 24 + v * 4.4, 40, 2.4); }
        else if (t.icao === 'aim') { bar(26, 7, 40, 8); bar(26, 29, 40, 8); }
        else if (t.icao === 'enh') { bar(0, 20.5, 92, 3); for (const v of [4, 34, 64]) { bar(v, 14, 23, 3); bar(v, 27, 23, 3); } }
        else if (t.icao === 'ladder') { bar(0, 10, 92, 5); bar(0, 29, 92, 5); for (const v of [14, 24, 62, 72]) bar(v, 15, 5, 14); }
        else for (const v of t.ink === 'white' ? [4, 54] : [5, 27, 49, 71]) bar(v, 19.5, t.ink === 'white' ? 34 : 13, 5); }
      else if (t.hold) drawLine(x, t, [[0, 22], [100, 22]], t.hold.ils ? 22 : 32 / t.w);
      else if (t.comb) drawLine(x, t, t.comb.side ? [[4, 14], [92, 14]] : [[8, 22], [92, 22]], t.comb.side ? 5 : 8);
      else drawLine(x, { ...t, cut: t.cut && (t.zip ? [1, .2] : [.9, .6]), gap: t.gap && Math.max(2, t.gap / 10) }, [[0, 22], [92, 22]], t.g === 'Lights' ? 11 : t.w > 2 ? (t.w > 4 ? 5 : 8) : t.w > .7 ? 22 : 20);
      const b = el('button', { onclick: () => { S.button = id; if (id === 'lamp_one' || id === 'lamp_pair') S.objRot = null; if (id === 'board') S.objRot = null; setTool(id === 'lamp_one' ? S.kept[id] || 'obj:emb_spot_white_white' : S.kept[id] || narrowEdge(id) || id); }, title: t.icao ? t.hint : '' }, c, t.n); b.dataset.tool = id; b.setAttribute('aria-pressed', 'false'); $('palette').append(b);
    }
  }
}
/* The runway edge is 0.45 m wide on runways narrower than 30 m, 0.90 m on wider ones. */
function narrowEdge(id) { if (id !== 'marking_runway_border') return null; const r = runwayAt(toWorld([canvas.clientWidth / 2, canvas.clientHeight / 2]), 3000, 3000); return r && r.wide < 30 ? 'marking_line_white_45' : null; }
const lampKind = () => { const s = el('select', { onchange: () => { S.tool = S.kept.lamp_one = 'obj:emb_spot_' + s.value; canvas.focus(); refresh(); } }, ...LAMPS.map(([w, n]) => el('option', { value: w, textContent: n }))); s.value = S.tool.slice(13); return row('Colours', s); };
const row = (label, input) => el('label', { className: 'row' }, label, input);
const btn = (t, f, o = {}) => el('button', { textContent: t, onclick: f, ...o });
const num = (v, f, o = {}) => el('input', { type: 'number', value: v, step: 'any', onchange: e => Number.isFinite(e.target.valueAsNumber) && f(e.target.valueAsNumber), ...o });
/* The thickness chosen last, for the next line of this kind: with Enter and with its button on the left. */
function keepWidth(v) { const b = TYPES[S.button]; if (b && b.fam === TYPES[v].fam) { S.kept[S.button] = v; S.last = v; } }
const widthBox = (now, fam, f) => {
  now = lowOf(now);
  const own = now && !TYPES[now].sub, plain = own ? now : S.button && TYPES[S.button].fam === fam ? S.button : Object.keys(TYPES).find(k => TYPES[k].fam === fam && !TYPES[k].sub);
  const s = el('select', { onchange: e => f(e.target.value) }, el('option', { value: plain, textContent: `Standard, ${TYPES[plain].w} m` }), ...widthsOf(fam).map(w => el('option', { value: `marking_line_${fam}_${w}`, textContent: w / 100 + ' m' })));
  s.value = now; return row('Thickness', s);
};
/* A line cut into dashes: the pieces as new lines. */
function dashes(it, P, on, off, type = it.type) {
  const out = []; let piece = [P[0]], left = on, draw = true;
  const close = () => { if (draw && piece.length > 1) out.push({ id: newId(), layer: it.layer, src: null, dirty: true, type, pts: simplify(piece, .02).map(p => [p[0], p[1], p[2], 1, 0]) }); };
  for (let i = 1; i < P.length; i++) {
    let a = P[i - 1]; const b = P[i];
    for (let l = dist(a, b); l > left;) { const f = left / l, m = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * f); piece.push(m); close(); draw = !draw; left = draw ? on : off; piece = [m]; a = m; l = dist(a, b); }
    left -= dist(a, b); if (dist(a, b) > .001) piece.push(b);
  }
  close(); return out;
}
/* A square or box from its first side: the other three sides stand on it, to the right of the drawing direction (minus: left). */
function boxFrom(it, depth) {
  const [a, b] = it.pts, l = dist(a, b), n = [(b[1] - a[1]) / l * depth, -(b[0] - a[0]) / l * depth];
  return [a, b, [b[0] + n[0], b[1] + n[1], b[2]], [a[0] + n[0], a[1] + n[1], a[2]], a].map(p => [p[0], p[1], p[2], 0, 0]);
}
/* Make rectangular: every side goes along or across the main direction, so all corners are exactly 90 degrees. Sides near 45 degrees keep their slant.
   Lines that meet at a corner within 1 m are joined there. Returns the new points of each line. */
function squared(items) {
  const L = items.map(it => simplify(it.pts, .15).map(p => [p[0], p[1], p[2], 0, p[4] || 0]));
  let c4 = 0, s4 = 0; for (const P of L) P.slice(1).forEach((q, i) => { const l = dist(P[i], q), t = 4 * Math.atan2(q[1] - P[i][1], q[0] - P[i][0]); c4 += l * Math.cos(t); s4 += l * Math.sin(t); });
  const main = Math.atan2(s4, c4) / 4, cs = Math.cos(main), sn = Math.sin(main), V = [], up = [[], []], sum = [], root = (k, i) => { while (up[k][i] !== i) i = up[k][i]; return i; }, join = (k, i, j) => { up[k][root(k, j)] = root(k, i); };
  const ids = L.map(P => P.map(p => { up[0].push(V.length); up[1].push(V.length); return V.push([p[0] * cs + p[1] * sn, p[1] * cs - p[0] * sn]) - 1; }));
  const across = (a, b) => { const t = Math.abs(Math.atan2(V[b][1] - V[a][1], V[b][0] - V[a][0])) * 180 / Math.PI; return t < 30 || t > 150 ? 1 : t > 60 && t < 120 ? 0 : -1; };      // the coordinate that a side holds still
  const sides = [], ends = [];
  for (const I of ids) {
    I.slice(1).forEach((b, i) => { const a = I[i], k = across(a, b); if (k >= 0) { join(k, a, b); sides.push([k, a, b]); } });
    if (I.length > 3 && dist(V[I[0]], V[I.at(-1)]) < 1) { join(0, I[0], I.at(-1)); join(1, I[0], I.at(-1)); }
    else if (I.length > 1) ends.push([I[0], across(I[0], I[1])], [I.at(-1), across(I.at(-2), I.at(-1))]);
  }
  const mate = e => ends.filter(f => f[1] >= 0 && e[1] >= 0 && f[1] !== e[1] && dist(V[e[0]], V[f[0]]) < 1).sort((p, q) => dist(V[e[0]], V[p[0]]) - dist(V[e[0]], V[q[0]]))[0];
  for (const e of ends) { const f = mate(e); if (f && mate(f) === e) { join(0, e[0], f[0]); join(1, e[0], f[0]); } }
  const add = (k, i, v, w) => { const r = root(k, i), t = sum[2 * r + k] ||= [0, 0]; t[0] += v * w; t[1] += w; };
  V.forEach((p, i) => { add(0, i, p[0], 1e-6); add(1, i, p[1], 1e-6); });
  for (const [k, a, b] of sides) add(k, a, (V[a][k] + V[b][k]) / 2, dist(V[a], V[b]));                 // long sides count more
  const at = i => [0, 1].map(k => { const t = sum[2 * root(k, i) + k]; return t[0] / t[1]; });
  return L.map((P, n) => {
    const Q = ids[n].map(at), out = [];
    for (let i = 0; i < P.length; i++) {
      const I = ids[n], cut = i > 0 && i < P.length - 2 && across(I[i], I[i + 1]) < 0 && dist(Q[i], Q[i + 1]) < 3 && across(I[i - 1], I[i]) + across(I[i + 1], I[i + 2]) === 1;      // a short slant in a corner: only the corner stays
      const k = cut && across(I[i - 1], I[i]), q = cut ? k ? [Q[i + 1][0], Q[i][1]] : [Q[i][0], Q[i + 1][1]] : Q[i]; if (cut) i++;
      if (!out.length || dist(q, out.at(-1).q) > .01) out.push({ q, p: P[i] });
    }
    for (let i = out.length - 2; i > 0; i--) { const [a, b, c] = [out[i - 1].q, out[i].q, out[i + 1].q]; if (Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) < 1e-6) out.splice(i, 1); }
    return out.length < 2 ? items[n].pts : out.map(({ q, p }) => [q[0] * cs - q[1] * sn, q[0] * sn + q[1] * cs, p[2], 0, p[4]]);
  });
}
/* One line for the light tools: which way they shine, as in ED's lamp models. */
const lightHint = id => id === 'afb_spot_red_green' ? 'Green shines to the left of the line, red to the right.' : /^(emb_)?afb_spot_|_inline$/.test(id) ? 'They shine to the left of the line.' : /^(emb_)?app_/.test(id) ? 'They shine along the line: draw from the runway outward.' : id === 'taxi_spot_green' ? 'They shine both ways along the line.' : /^emb_spot_(white_yellow|white_red|red_yellow)_/.test(id) ? 'Looking along the line you see the first colour, from the other side the second.' : '';
function drawProps() {
  const box = $('props'), c = chosen(); box.replaceChildren();
  if (S.tool) {
    const t = TYPES[S.tool]; box.append(el('h2', { textContent: t.n }));
    if (t.g === 'Lights' && lightHint(S.tool)) box.append(el('p', { textContent: lightHint(S.tool) }));
    if (t.real) return box.append(...realPanel(), btn('Done', () => setTool(null)));
    if (S.tool === 'number') box.append(row('Runway', el('input', { type: 'text', value: S.number, size: 5, maxLength: 3, oninput: e => { S.number = e.target.value.trim(); } })), el('p', { textContent: 'For example 04, 22 or 24L. Click on the runway to place it. It turns to match the runway.' }));
    else if (t.net) box.append(el('p', { textContent: 'Click a yellow centre line, or drag a box around several: they become taxi routes for AI planes. Existing routes stay as they are.' }), btn('Whole airport', () => { makeRoutes(); refresh(); }),
      ...[['main', 'Through routes'], ['end', 'To parking']].map(([k, n]) => { const s = routeSize(t.net[k], v => { t.net[k] = v; canvas.focus(); }); s.firstChild.textContent = n; return s; }), el('p', { textContent: 'A wide aircraft needs a wide route all the way from the runway. Then put a parking spot on each red ring.' }));
    else if (t.miss) box.append(...missedBox());
    else if (t.auto) box.append(el('p', { textContent: 'Click on a painted line in the photo: it is drawn to its end.' }), el('p', { textContent: 'Or drag a box: all lines inside are drawn.' }), ...autoBox(t), el('p', { textContent: 'Roofs, fences and letters can look like paint. Draw the box close around the lines, and check them.' }));
    else if (t.write) box.append(row('Text', el('input', { type: 'text', value: t.text, size: 14, maxLength: 24, oninput: e => { t.text = e.target.value; draw(); } })), t.write === 'mixed' ? row('Ready ones', el('select', { onchange: e => { t.text = e.target.value; canvas.focus(); refresh(); } }, el('option', { value: '', textContent: 'Choose…' }), ...[['<B>', 'Letter, arrow on both sides'], ['<B', 'Letter, arrow left'], ['B>', 'Letter, arrow right'], ['| B>', 'Bar, letter, arrow right'], ['<B |', 'Arrow left, letter, bar'], ['<A | H2B1>', 'Two directions with a bar'], ['[C1] <C> [C1]', 'Black, yellow, black'], ['<C [B] C>', 'Yellow, black, yellow'], ['B^', 'Letter, arrow straight on'], ['(B', 'Letter, slanted arrow left'], ['B)', 'Letter, slanted arrow right'], ['↙M)', 'Letter, slanted arrows down and up']].map(([v, n]) => el('option', { value: v, textContent: n + ':  ' + v })))) : row('Second line', el('input', { type: 'text', value: t.text2 || '', size: 14, maxLength: 24, oninput: e => { t.text2 = e.target.value; draw(); } })), ...(/yellow|black|mixed|blue|green|orange/.test(t.write) ? [row('Add an arrow', el('span', {}, ...['←', '→', '↑', '↓', '↖', '↗', '↙', '↘'].map(v => btn(v, () => { t.text += v; canvas.focus(); refresh(); }, { title: 'Puts this arrow at the end of the text' }))))] : []), el('p', { textContent: t.hint + ' Letters, digits, dot, dash and slash work.' + (/yellow|black|mixed|blue|green|orange/.test(t.write) ? ' Arrows: type < > ^ or ( and ) for slanted ones.' : '') }), el('p', { textContent: 'Click on the map to place it. It follows the nearest yellow line; use "Turn by" to turn it.' }));
    else if (t.pad) box.append(...padBox(S.tool, () => { canvas.focus(); refresh(); }), ...(t.text === undefined ? [] : countBox(t)), el('p', { textContent: 'Click on the map to place it. You can change the sizes afterwards too.' }));
    else if (t.board) box.append(...boardBox(t.board, v => { Object.assign(t.board, v); canvas.focus(); refresh(); }), row('Heading °', num(S.objRot, v => { S.objRot = (v % 360 + 360) % 360; canvas.focus(); draw(); }, { placeholder: 'auto' })), el('p', { textContent: 'Click on the map to place it. It stands upright beside the taxiway; the drawing shows its face lying on the ground, on the side from where you read it. Turn it with the green dot.' }));
    else if (t.lit || t.papi) box.append(...litBox(t));
    else if (t.obj) box.append(...(S.button === 'lamp_one' ? [lampKind()] : []), ...(isGate({ type: S.tool }) ? [gateBox(S.tool, v => { S.tool = v; canvas.focus(); refresh(); }), el('p', { textContent: 'Click on a fence: the gate turns into it and the fence opens by itself. It also fits into a gap between two fences.' }), ...joinBox()] : []), el('p', { textContent: 'Click on the map to place it. Enter: place another one like it.' + (t.obj.front ? ' The green edge with the arrow is the ' + (t.obj.door === 'Door' ? 'door' : 'front') + ' side.' : '') + (t.obj.doors ? ' The white numbers are the door numbers; zoom in if you do not see them.' : '') }), row('Heading °', num(S.objRot, v => { S.objRot = (v % 360 + 360) % 360; canvas.focus(); draw(); }, { placeholder: 'auto' })), el('p', { textContent: 'Size: ' + [t.box[2] - t.box[0], t.box[3] - t.box[1], t.box[4]].map(v => v.toFixed(1)).join(' x ') + ' m (width, length, height).' }));
    else if (t.click) return box.append(el('p', { textContent: t.hint }), el('p', { textContent: 'You can change all sizes after the click. The photo is right when it differs. Enter: place another one.' }), btn('Stop drawing', () => setTool(null)));
    else if (t.size) box.append(el('p', { textContent: 'Click on the map to place it.' }));
    else if (t.icao !== 'lamps') box.append(...[...(paintOf(S.tool) === null ? [] : ['Ctrl and click on a painted line: drawn by itself, in this type. Ctrl and drag a box: all lines of this colour.']), 'Click: straight line with a sharp corner.', 'Click and drag: curve.', 'After a curve, click its point again: straight from there.', 'Shift: steps of 45°.', 'Crooked box: click it, then "Make rectangular".', 'Square: draw one side, press Enter and Esc, then "Box to the left" or "right".', 'Click the first point: close the shape.', 'Enter: finish and draw the next one. Esc: stop drawing.', 'Double-click or right mouse button: finish and change this line.'].map(t => el('p', { textContent: t })));
    if (t.arms) { box.append(el('p', { textContent: ARMS }), el('p', { textContent: TALL })); if (!(S.draft && S.draft.extend)) box.append(btn('Turn sides', () => { S.armsRight = !S.armsRight; canvas.focus(); refresh(); }, { title: 'The barbed wire leans to the other side.' })); }
    if (t.fam && !(S.draft && S.draft.extend)) box.append(widthBox(S.tool, t.fam, v => { S.tool = v; keepWidth(v); canvas.focus(); refresh(); }));
    if (t.park) box.append(...parkBox(() => { canvas.focus(); refresh(); }), el('p', { textContent: 'Start on a taxi route (dashed blue line), draw to the middle of the parking spot, and press Enter. The aircraft drives in along the last piece and parks with the nose (red dot) back towards the route.' }));
    if (t.solo) box.append(spotSize(t.solo, v => { t.solo = v; canvas.focus(); refresh(); }), row('Nose towards °', num(t.turn === null ? null : (t.turn + 180) % 360, v => { t.turn = (v % 360 + 540) % 360; canvas.focus(); draw(); }, { placeholder: 'auto' })), el('p', { textContent: NOSE }), el('p', { textContent: 'Click near the end of a taxi route (dashed blue line): the spot joins it and turns by itself. Click again for the next one, Esc to stop.' }), el('p', { textContent: 'Away from a route it follows the nearest yellow line. A red ring means that no taxi route leads there yet, so AI planes cannot taxi to it.' }));
    if (t.spot) { const z = el('select', { onchange: e => { t.spot = e.target.value; canvas.focus(); refresh(); } }, ...HELI.map(v => el('option', { value: v, textContent: metres(v.slice(6, -8)) }))); z.value = t.spot; box.append(row('Size', z), el('p', { textContent: t.hint })); }
    if (t.route) box.append(routeSize(t.route, v => { t.route = v; canvas.focus(); refresh(); }), el('p', { textContent: t.strip ? 'Click where the aircraft starts at one end, then at the other end, and press Enter. The runway line and both end markers are made. Then lead a taxi route to each end marker.' : 'Start and end exactly on another route: the light blue ring shows that it connects.' }));
    if (t.icao) box.append(el('p', { textContent: t.hint }));
    if (S.button === 'marking_runway_border') box.append(el('p', { textContent: 'Runways narrower than 30 m have an edge of 0.45 m, wider ones 0.90 m.' }));
    if (t.comb) box.append(el('p', { textContent: t.hint + ' Press Enter, then change the numbers until it fits.' }));
    if (t.cut) box.append(...cutBox(S.tool, () => { canvas.focus(); refresh(); }));
    if (t.zutritt) box.append(...zutrittBox(t.zutritt, v => { Object.assign(t.zutritt, v); canvas.focus(); refresh(); }), el('p', { textContent: 'Click on the middle of the sign. Then turn it with the green dot.' }));
    if (t.nowalk) box.append(sizeRow(t.nowalk, WALK_SIZES, 'Width', v => { Object.assign(t.nowalk, v); canvas.focus(); refresh(); }), el('p', { textContent: 'Click on the middle of the sign. Then turn it with the green dot.' }));
    if (t.octagon) box.append(...octagonBox(t.octagon, v => { Object.assign(t.octagon, v); canvas.focus(); refresh(); }), el('p', { textContent: 'Click on the middle of the sign. Then turn it with the green dot.' }));
    if (t.road) box.append(...roadBox(t.road, v => { Object.assign(t.road, v); canvas.focus(); refresh(); }), el('p', { textContent: 'Click on the middle of the arrow. Then turn it with the green dot.' }));
    if (t.halt) box.append(...haltBox(t.halt, v => { Object.assign(t.halt, v); canvas.focus(); refresh(); }), el('p', { textContent: 'Click on the middle of the sign. Then turn it with the green dot.' }));
    if (t.warn) box.append(...warnBox(t.warn, v => { Object.assign(t.warn, v); canvas.focus(); refresh(); }), el('p', { textContent: 'Click on the middle of the triangle. Then turn it with the green dot.' }));
    if (t.dot) box.append(...dotBox(t.dot, v => { Object.assign(t.dot, v, v.colour ? { auto: false } : {}); canvas.focus(); refresh(); }), row('Colour of the line beside it', el('input', { type: 'checkbox', checked: t.dot.auto, onchange: e => { t.dot.auto = e.target.checked; canvas.focus(); refresh(); } })), el('p', { textContent: 'Click on the middle of the dot. Within 3 m of the end of a line it takes the colour of that line.' }));
    if (t.write || t.sign) box.append(sizeBox(S.signSize[S.tool], v => { S.signSize[S.tool] = v; canvas.focus(); draw(); }, t.write && S.wide[S.tool] ? 'wide' : S.tool));
    if (S.tool === 'red') box.append(row('ICAO edge 0.5 m', el('input', { type: 'checkbox', checked: !!S.redEdge, onchange: e => { S.redEdge = e.target.checked; canvas.focus(); draw(); } })));
    if (t.write) box.append(...countBox(t));
    if (t.write === 'stand' || t.write === 'paint') box.append(letterBox(S.wide[S.tool], v => { S.wide[S.tool] = v; if (v) S.signSize[S.tool] = nearest('wide', SIZES[S.signSize[S.tool]][1]); canvas.focus(); refresh(); }));
    return box.append(btn('Stop drawing', () => setTool(null)));
  }
  if (!c.length) return box.append(el('h2', { textContent: 'Nothing selected' }), el('p', { textContent: 'Pick something on the left to draw it, or click a line on the map to change it.' }),
    el('p', { textContent: 'Drag to move the map and use the wheel to zoom. Shift and drag selects everything in a box. Ctrl and click adds to the selection.' }));
  const it = c[0], t = typeOf(it), one = c.length === 1, can = c.some(editable), lines = c.filter(i => i.pts);
  box.append(el('h2', { textContent: chosenBoard(c) ? 'Upright sign' : one ? t.n : signOf(c) ? 'Sign' : c.length + ' selected' }));
  if (one) box.append(el('p', { textContent: it.pts ? `${lengthOf(path(it)).toFixed(1)} m long, ${it.pts.length} points` : `Heading ${it.rot.toFixed(1)}°` }));
  if (!can) return box.append(el('p', { textContent: it.layer === 'taxi' && !isTaxi(it.type) ? 'The runway of the taxi network can\'t be changed here.' : 'This is locked. Unlock it in the layers below.' }));
  if (S.cut && c.length === S.cut.ids.length && c.every(i => S.cut.ids.includes(i.id))) return box.append(...cutBox(S.cut.tool, () => cutLine(S.cut.it, S.cut.tool, S.cut.ids)), ...cutShape(), ...(TYPES[S.cut.tool].hold || /^icao_(ladder|inter)$/.test(S.cut.tool) ? [btn('Open the centre line, 0.9 m', openCentre, { title: 'The yellow centre line stops 0.9 m before this hold line and starts again 0.9 m behind it.' })] : []), el('p', { textContent: 'Change the numbers until the pieces fit the photo. Enter: draw the next one.' }), btn('Delete', removeSelected, { className: 'danger' }));
  if (S.park && c.length === S.park.ids.length && c.every(i => S.park.items.includes(i))) return box.append(...parkBox(() => placeSpots(S.park.line)), el('p', { textContent: 'Change the numbers until the spots fit the photo. Enter: draw the next one.' }), btn('Delete', removeSelected, { className: 'danger' }));
  if (overlaps().some(i => c.includes(i))) box.append(el('p', { textContent: 'This parking spot lies on another one (orange boxes). The TDK reports a collision. Choose a smaller size or move it away.' }));
  if (c.some(i => i.at) && c.every(i => /^(stand|taxiway)_/.test(i.type) && !/_na$/.test(i.type))) box.append(spotSize((c.find(i => i.at) || {}).type, v => change(c, i => ({ type: i.at ? v : routeOf(v) }))));
  if (c.length && c.every(i => i.at && /^stand_/.test(i.type))) box.append(el('p', { textContent: NOSE }), btn(c.length > 1 ? 'Turn all noses around' : 'Turn the nose around', () => change(c, i => ({ rot: (i.rot + 180) % 360 })), { title: 'The spot stays where it is; only the plane turns by 180°.' }));
  if (c.every(isGate)) box.append(gateBox(c.every(i => i.type === it.type) && it.type, v => change(c, () => ({ type: v }))), el('p', { textContent: 'The middle of the gate stays where it is, and a joined fence follows. Take one that is wider than the road or the plane.' }), ...(c.some(i => /_bar_gate_open/.test(i.type)) ? [el('p', { textContent: 'The open leaf stands right behind the fence. Is it on the wrong side of the fence? Turn the gate by 180, then choose the leaf on the other end.' })] : c.some(i => /_gate_open/.test(i.type)) ? [el('p', { textContent: 'The wings are open to one side. Turn the gate by 180 to open them to the other side.' })] : []), ...joinBox(c));
  if (padChosen(c)) Object.assign(TYPES[S.pad.tool], { text: S.pad.text, text2: S.pad.text2 });
  if (padChosen(c)) return box.append(...padBox(S.pad.tool, remakePad), row('Turn by °', num(0, v => v && transform(c, v, 1))), el('p', { textContent: 'Drag it onto the photo, turn it with the green dot, and change the numbers until it fits. Enter: place another one.' }), btn('Delete', removeSelected, { className: 'danger' }));
  const runway = numberOf(c); if (runway) box.append(row('Runway number', el('input', { type: 'text', value: runway.text, size: 5, maxLength: 3, onchange: e => {
    const v = e.target.value.trim(); if (!/^\d{1,2}[LRC]?$/i.test(v)) return refresh();
    const n = numberItems(runway.at, runway.rot, v, runway.gap); commit([...S.items.filter(i => !runway.all.includes(i)), ...n], n.map(i => i.id));
  } })), el('p', { textContent: 'Type the new number, for example 28 or 24L, and press Enter.' }));
  if (runway && /\d\d/.test(runway.text)) box.append(row('Digits apart, m', num(+runway.gap.toFixed(2), v => { if (v < 1 || v > 9) return refresh(); const n = numberItems(runway.at, runway.rot, runway.text, v); commit([...S.items.filter(i => !runway.all.includes(i)), ...n], n.map(i => i.id)); })), btn('Select the whole number', () => { S.sel = new Set(runway.all.map(i => i.id)); refresh(); }));
  const sign = signOf(c); if (sign) box.append(row('Text', el('input', { type: 'text', value: sign.text.split('\n')[0], size: 14, maxLength: 24, onchange: e => rewrite(sign, [e.target.value, ...sign.text.split('\n').slice(1)].join('\n')) })), row('Second line', el('input', { type: 'text', value: sign.text.split('\n')[1] || '', size: 14, maxLength: 24, onchange: e => rewrite(sign, sign.text.split('\n')[0] + '\n' + e.target.value) })), el('p', { textContent: 'Type the new number or text and press Enter.' }), ...(sign.kind === 'stand' ? [letterBox(sign.wide, v => rewrite(sign, sign.text, sign.zk, v))] : []), sizeBox(sign.zk, v => rewrite(sign, sign.text, v), sign.look), ...(sign.kind === 'red' ? [row('ICAO edge 0.5 m', el('input', { type: 'checkbox', checked: sign.edge, onchange: e => rewrite({ ...sign, edge: e.target.checked }, sign.text) }))] : []), el('p', { textContent: 'Or drag the white dot until it fits the photo.' }));
  else if (c.every(isZutritt)) box.append(...zutrittBox({ kind: t.kind, size: t.cm }, v => change(c, i => ({ type: zutrittType({ kind: typeOf(i).kind, size: typeOf(i).cm, ...v }) }))));
  else if (c.every(isNowalk)) box.append(sizeRow({ size: t.cm }, WALK_SIZES, 'Width', v => change(c, () => ({ type: nowalkType(v) }))));
  else if (c.every(isOctagon)) box.append(...octagonBox({ word: t.word, size: t.cm }, v => change(c, i => ({ type: octagonType({ word: typeOf(i).word, size: typeOf(i).cm, ...v }) }))));
  else if (c.every(isRoad)) box.append(...roadBox({ way: t.way, size: t.cm }, v => change(c, i => ({ type: roadType({ way: typeOf(i).way, size: typeOf(i).cm, ...v }) }))));
  else if (c.every(isHalt)) box.append(...haltBox({ kind: t.kind, size: t.cm }, v => change(c, i => ({ type: haltType({ kind: typeOf(i).kind, size: typeOf(i).cm, ...v }) }))));
  else if (c.every(isWarn)) box.append(...warnBox(t, v => change(c, i => ({ type: warnType({ side: typeOf(i).side, way: typeOf(i).way, ...v }) }))));
  else if (c.every(isDot)) box.append(...dotBox(dotParts(it.type), v => change(c, i => { const o = { ...dotParts(i.type), ...v }; return { type: dotType(o.colour, o.edge, o.zk) }; })));
  else if (one && t.sign) box.append(sizeBox(t.zk, v => change([it], () => ({ type: t.base + (v && '_' + v) })), t.base));
  const board = chosenBoard(c); if (board) box.append(...boardBox(board, v => { const n = boardItems(board.at, board.rot, { ...board, ...v }); if (!n.length) return refresh(); commit([...S.items.filter(i => !board.all.includes(i)), ...n], n.map(i => i.id)); }));
  if (one && t.obj && !t.obj.tile) {
    const s = el('select', { onchange: e => change([it], () => ({ type: e.target.value })) }, ...MODELS.filter(m => m.group === t.obj.group && m.mark === t.obj.mark).map(m => el('option', { value: idOf(m), textContent: m.title }))); s.value = it.type; box.append(row('Type', s));
  }
  if (one && TYPES[it.type] && !t.sign && !t.obj) {
    const same = Object.entries(TYPES).filter(([id, o]) => !o.obj && (id === it.type || !(o.fam && o.sub) && !orderOf(id)) && !o.tool && !o.write && !o.pad && !o.park && !o.route && !o.spot && /^(runway|rwy)_/.test(id) === /^(runway|rwy)_/.test(it.type) && isTaxi(id) === isTaxi(it.type) && !!o.size === !it.pts && (o.g === 'Lights') === (it.layer === 'lights'));
    const s = el('select', { onchange: e => change([it], () => ({ type: e.target.value })) }, ...same.map(([id, o]) => el('option', { value: id, textContent: o.n }))); s.value = it.type; box.append(row('Type', s));
  }
  if (t.fam && c.every(i => typeOf(i).fam === t.fam)) box.append(widthBox(c.every(i => i.type === it.type) ? it.type : '', t.fam, v => { keepWidth(v); change(c, i => ({ type: orderOf(i.type) ? topOf(v, orderOf(i.type)) : v })); }));
  if (c.every(i => i.pts && topOf(i.type))) {
    const s = el('select', { onchange: e => { const v = e.target.value; change(c, i => ({ type: v ? topOf(i.type, v) : lowOf(i.type) })); } }, ...[['_top', 'On top of other lines'], ['', 'Normal'], ['_low', 'Below other lines']].map(([value, textContent]) => el('option', { value, textContent })));
    s.value = c.every(i => orderOf(i.type) === orderOf(it.type)) ? orderOf(it.type) : 'mixed'; box.append(row('Order', s));
  }
  if (one && it.pts) {
    box.append(row('Smooth curve', el('input', { type: 'checkbox', checked: !!it.smooth, onchange: e => change([it], () => ({ smooth: e.target.checked })) })));
    if (it.smooth && S.point !== null && it.pts[S.point] && !it.pts[S.point][3]) box.append(el('p', { textContent: 'Drag a blue square to bend only that side. With Alt: both sides. Double-click it: that side becomes straight.' }));
    const at = S.point !== null && isCorner(it, S.point) ? S.point : null, corners = it.pts.filter((_, i) => isCorner(it, i));
    if (corners.length) box.append(row(at === null ? 'Round all corners, m' : 'Round this corner, m', num(+((at === null ? corners[0] : it.pts[at])[4] || 0).toFixed(1), v => change([it], i => withRadius(i, at, Math.max(0, v))), { min: 0 })));
    if (t.side) box.append(el('p', { textContent: t.side }), btn('Flip side', () => change([it], i => ({ pts: [...i.pts].reverse() }))));
  }
  if (c.every(isFence)) box.append(...joinBox());
  if (c.every(i => i.pts && typeOf(i).arms)) box.append(el('p', { textContent: ARMS }), el('p', { textContent: TALL }), btn('Turn sides', () => change(c, i => ({ pts: flip(i.pts) })), { title: 'The barbed wire leans to the other side.' }));
  if (one && !it.pts) box.append(row('Heading °', num(+it.rot.toFixed(2), v => change([it], () => ({ rot: (v % 360 + 360) % 360 })))));
  const spot = one && it.layer === 'objects' && editable(it) && spotOf(it);
  if (spot) box.append(onSpot(it, spot) ? el('p', { textContent: 'It stands on its real spot.' }) : btn('Put it on its real spot', () => change([it], toSpot), { title: 'Moves and turns it to where this building really stands. Undo brings it back.' }));
  if (spot && offSpot().length) box.append(btn('Put all on their real spots', allOnSpots, { title: 'All Swiss buildings of this airport that stand within 15 m of their real spot. One undo brings them all back.' }));
  box.append(row('Turn by °', num(0, v => v && transform(c, v, 1))));
  if (lines.length) box.append(row('Resize to %', num(100, v => v > 0 && v !== 100 && transform(c, 0, v / 100), { min: 1 })));
  if (one && it.pts && it.pts.length === 2 && !it.pts.some(bent) && dist(...it.pts) > .1) {
    const depth = num(+dist(...it.pts).toFixed(2), () => {}, { title: 'As long as the line: a square' }), make = side => { const v = depth.valueAsNumber; if (v > 0) change([it], i => ({ smooth: false, pts: boxFrom(i, side * (Math.abs(v - dist(...i.pts)) < .006 ? dist(...i.pts) : v)) })); };
    box.append(row('Square or box, m', depth), el('div', { className: 'grid' }, btn('Box to the left', () => make(-1)), btn('Box to the right', () => make(1))));
  }
  if (lines.length) box.append(row('Parallel, m', num(S.apart, v => { S.apart = v || S.apart; }, { title: 'Distance in metres. Use minus for the other side.' })),
    row('How many', num(S.copies, v => { S.copies = Math.min(50, Math.max(1, Math.round(v) || 1)); }, { min: 1, max: 50, step: 1 })));
  const g = el('div', { className: 'grid' }, btn('Duplicate', () => duplicate(c, i => shift(i, ...S.step)), { title: 'Ctrl+D. After dragging a copy with Alt: one more at the same distance' }), btn('Mirror', () => transform(c, 0, 1, true)));
  const holds = lines.filter(i => editable(i) && typeOf(i).g === 'Hold lines');
  if (holds.length && holds.length === lines.length) g.append(...[['Real paint, 1.05 m', 'hold_small'], ['Real paint, 2.10 m', 'hold_big']].map(([n, tool]) => btn(n, () => realHold(holds, tool), { title: 'Plain yellow lines like in the photo, in place of the black and yellow ones.' })));
  if (lines.length > 1 || lines.some(i => i.pts.length > 2)) g.append(btn('Make rectangular', () => { const e = lines.filter(editable), P = squared(e); if (e.length) change(e, i => ({ smooth: false, pts: P[e.findIndex(x => x.id === i.id)] })); }, { title: 'All corners become exactly 90°. Works for one line or for several lines that form a box.' }));
  const marks = lines.filter(i => i.layer === 'markings' && editable(i));
  if (marks.length) {
    const on = num(3, () => {}, { min: .1 }), gap = num(1, () => {}, { min: .1 }), ok = () => on.valueAsNumber >= .1 && gap.valueAsNumber >= .1;
    box.append(row('Dash, m', on), row('Gap, m', gap));
    g.append(btn('Make dashes', () => { if (!ok()) return; const n = marks.flatMap(i => dashes(i, path(i), on.valueAsNumber, gap.valueAsNumber)); commit([...S.items.filter(i => !marks.includes(i)), ...n], n.map(i => i.id)); }, { title: 'Cuts the line into pieces' }));
    if (marks.every(i => typeOf(i).fam === 'white')) {
      const long = num(TYPES.zipper.cut[0], () => {}, { min: .3 }), step = num(TYPES.zipper.cut[1], () => {}, { min: .02 }); box.append(row('Zipper piece, m', long), row('Zipper step, m', step));
      g.append(btn('Zipper', () => { const l = long.valueAsNumber, d = step.valueAsNumber; if (!(l >= .3 && d > 0)) return;
        const n = marks.flatMap(i => zipped(i, l, d)); commit([...S.items.filter(i => !marks.includes(i)), ...n], n.map(i => i.id)); }, { title: 'Edge of a vehicle road: short pieces, one to the left and the next to the right' }));
    }
    if (marks.every(i => typeOf(i).fam === 'yellow')) g.append(btn('Dashes beside it', () => { if (!ok()) return; const n = marks.flatMap(i => [1, -1].flatMap(s => dashes(i, parallel(path(i), s * (typeOf(i).w / 2 + .225)), on.valueAsNumber, gap.valueAsNumber, 'marking_line_yellow_15'))); commit([...S.items, ...n], n.map(i => i.id)); }, { title: 'Adds a dashed line on both sides, as before a runway hold line' }));
  }
  if (lines.length) g.append(btn('Parallel', () => duplicate(lines, (i, n) => ({ pts: parallel(i.pts, S.apart * n) }), S.copies)),
    btn('Fewer points', () => change(lines.filter(i => !i.pts.some(bent)), i => ({ pts: simplify(i.pts, .06).map(p => [p[0], p[1], p[2], p[3] || 0, p[4] || 0]) })), { title: 'Removes points the line does not need, within 6 cm' }));
  g.append(btn('Select similar', () => { S.sel = new Set(S.items.filter(i => i.type === it.type && visible(i) && editable(i)).map(i => i.id)); refresh(); }), btn('Zoom to it', () => fit(c), { title: 'F' }));
  box.append(g, btn('Delete', removeSelected, { className: 'danger' }));
}
/* Click: one piece. Ctrl: add or take away. Shift: everything from the last clicked piece to this one. */
function pick(e, it, rows) {
  const a = rows.findIndex(i => i.id === S.anchor), b = rows.indexOf(it); S.point = null;
  if (!e.ctrlKey && !e.metaKey && !(e.shiftKey && a >= 0)) S.sel.clear();
  if (e.shiftKey && a >= 0) rows.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(i => S.sel.add(i.id));
  else { S.sel.has(it.id) ? S.sel.delete(it.id) : S.sel.add(it.id); S.anchor = it.id; }
  if (S.sel.size === 1 && S.sel.has(it.id) && !inView((it.pts || [it.at]).map(toScreen), ...size())) fit([it]);
  refresh();
}
function drawLayers() {
  const q = $('search').value.trim().toLowerCase(), list = $('list'), top = list.scrollTop, by = new Map();
  for (const it of S.items) { const g = groupOf(it); if (!by.has(g)) by.set(g, []); by.get(g).push(it); }
  const tog = (set, key, on, off, what) => { const b = btn(set.has(key) ? on : off, () => { set.has(key) ? set.delete(key) : set.add(key); refresh(); }, { className: 'tog' + (set.has(key) ? ' on' : ''), title: `${set.has(key) ? on : off}: ${what}` }); return b; };
  const out = [], rows = [];
  for (const g of [...GROUPS, 'Other', TAXI]) {
    const all = by.get(g); if (!all) continue;
    const show = q ? all.filter(i => typeOf(i).n.toLowerCase().includes(q)) : all; if (q && !show.length) continue;
    const open = q || !S.closed.has(g), head = btn(`${open ? '▾' : '▸'} ${g} ${show.length}`, () => { S.closed.has(g) ? S.closed.delete(g) : S.closed.add(g); refresh(); });
    head.setAttribute('aria-expanded', !!open);
    const r = el('div', { className: 'group' }, head); if (g !== TAXI || S.layers.includes('taxi')) {
      const can = show.filter(i => editable(i) && !S.hidden.has(i.id) && !S.hidden.has('g:' + g)), all = can.length > 0 && can.every(i => S.sel.has(i.id));
      r.append(btn(all ? 'Select none' : 'Select all', () => { S.point = null; can.forEach(i => all ? S.sel.delete(i.id) : S.sel.add(i.id)); refresh(); }, { className: 'tog', disabled: !can.length, title: `${all ? 'Select none' : 'Select all'}: ${g}` }), tog(S.locked, 'g:' + g, 'Unlock', 'Lock', g));
    } r.append(tog(S.hidden, 'g:' + g, 'Show', 'Hide', g)); out.push(r);
    if (open) for (const it of show) {
      rows.push(it);
      const t = typeOf(it), chip = el('span', { className: 'chip' }); chip.style.background = t.c;
      const b = el('button', { onclick: e => pick(e, it, rows) }, chip, t.n + (it.src === null ? ' (new)' : it.dirty ? ' (changed)' : ''));
      const r = el('div', { className: 'item' + (S.sel.has(it.id) ? ' sel' : '') + (S.hidden.has(it.id) ? ' off' : '') }, b); if (it.layer !== 'taxi' || S.layers.includes('taxi')) r.append(tog(S.locked, it.id, 'Unlock', 'Lock', t.n)); r.append(tog(S.hidden, it.id, 'Show', 'Hide', t.n)); out.push(r);
    }
  }
  if (!q) {
    const has = groundEdge().length, chip = el('span', { className: 'chip' }), key = 'g:' + EDGE, help = el('p', { textContent: has ? 'Draw lines inside this edge. Fences, signs and lights may stand outside.' : 'No outline yet: draw what the photo shows.' }); chip.style.background = '#00ffee'; help.style.cssText = 'margin:2px 10px 8px;font-size:12px;opacity:.8';
    const r = el('div', { className: 'group' }, el('button', { disabled: !has, onclick: () => { S.hidden.has(key) ? S.hidden.delete(key) : S.hidden.add(key); refresh(); } }, chip, EDGE)); if (has) r.append(tog(S.hidden, key, 'Show', 'Hide', EDGE));
    const said = el('p', { textContent: 'Every arrow has the colour of the light and points to where it shines. Two arrows: another colour from the other side. Zoom in to see them.' }); said.style.cssText = help.style.cssText;
    const lamp = 'g:' + BEAMS, dots = el('span', { className: 'chip' }), flip = () => { S.hidden.has(lamp) ? S.hidden.delete(lamp) : S.hidden.add(lamp); refresh(); }; dots.style.background = 'linear-gradient(90deg,#27d17c 33%,#fff 33% 66%,#ff4136 66%)';
    out.unshift(r, help, el('div', { className: 'group' }, el('button', { onclick: flip }, dots, BEAMS), tog(S.hidden, lamp, 'Show', 'Hide', BEAMS)), said);
  }
  if (S.real.length && !q) {
    const n = realGone(), off = S.real.filter(b => n.has(b.name)).length;
    out.push(el('div', { className: 'group' }, btn(`${REAL} ${S.real.length}${off ? ', ' + off + ' deleted' : ''}`, () => setTool('real')), btn(S.tool === 'real' ? 'Done' : 'Choose', () => setTool('real'), { className: 'tog' + (S.tool === 'real' ? ' on' : ''), title: 'Click buildings on the map to delete them or bring them back' }), tog(S.hidden, 'g:' + REAL, 'Show', 'Hide', REAL)));
    for (const w of standsOn()) out.push(el('div', { className: 'under' }, el('button', { textContent: `Your model ${w.title} stands on ${w.names.length === 1 ? 'a real building' : w.names.length + ' real buildings'}`, title: 'Show it', onclick: () => { S.tool = null; S.sel = new Set([w.i.id]); fit([w.i]); refresh(); } }), btn(w.names.length === 1 ? 'Delete the real one' : `Delete the ${w.names.length} real ones`, () => deleteUnder(w.i.id), { className: 'danger', title: 'Undo brings it back' })));
  }
  list.replaceChildren(...out); list.scrollTop = top;
}
function refresh() {
  drawProps(); drawLayers(); realButton.hidden = !S.real.length;
  $('undo').disabled = !S.undo.length; $('redo').disabled = !S.redo.length;
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed', b.dataset.tool === (S.tool && (TYPES[S.tool].fam || S.button === 'lamp_one') && S.button || S.tool));
  $('hint').textContent = S.draft ? 'Click: straight. Click and drag: curve. Shift: 45° steps. Backspace: undo a point. Enter: finish, then next line. Esc: cancel.' : S.tool === 'real' ? 'Click a building, or drag a box around several. Delete: remove. Right mouse button: move the map. Esc: done.' : S.tool === 'missed' ? 'Drag a box to check a part, or use the buttons on the right.' : S.tool && TYPES[S.tool].auto ? 'Click on a painted line, or drag a box around several. Esc: stop.' : S.tool ? $('magnet').checked ? 'Click on the map to start.' : 'Magnet is off, so lines don\'t connect. Tick "Magnet" at the top.'
    : chosen().length === 1 && chosen()[0].pts ? 'Small dot: pull to bend the line. Blue: round the corner. Circle: move a point. Plus: continue. Green: turn. Alt-drag the line: copy it. Double-click a point: corner or curve. Alt-drag a point: curve handles.' : 'Ctrl-click: select more than one. Alt-drag: copy. Shift-drag: select an area. Delete: remove. Green dot: turn, with Shift in steps of 15°. ' + photo().credit;
  draw();
}
function fit(items) {
  const P = (items.length ? items : S.items.filter(i => i.layer !== 'lights' && i.layer !== 'real')).flatMap(i => i.pts || [i.at]); if (!P.length) P.push(...S.ground); if (!P.length) return;
  const e = P.map(p => p[0]), n = P.map(p => p[1]), a = [Math.min(...e), Math.min(...n), Math.max(...e), Math.max(...n)], [W, H] = size();
  S.view = { e: (a[0] + a[2]) / 2, n: (a[1] + a[3]) / 2, k: Math.min(20, .85 * Math.min(W / (a[2] - a[0] + 5), H / (a[3] - a[1] + 5))) }; draw();
}
function message(t) { $('message').textContent = t; $('message').hidden = !t; }

/* ---------- server ---------- */
async function api(url, body) {
  if (window.HELPER) return window.HELPER(url, body);          // the version for helpers has no server
  const r = await fetch(url, body && { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Airport-Editor': '1' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('The editor window (the black one) was closed. Start "Helvetia Airport Editor.bat" again.'); });
  const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Something went wrong.'); return d;
}
async function save() {
  clearTimeout(S.saveTimer); S.saveTimer = 0; const n = S.edits, code = S.code;
  try { await api('/api/draft', { code, base: S.base, items: sent(), layers: S.layers }); if (n === S.edits && code === S.code) $('saved').textContent = 'Draft saved'; }
  catch (e) { $('saved').textContent = 'Not saved'; message(e.message); }
}
async function open(code) {
  if (S.saveTimer) await save();
  message('Loading…');
  try {
    const d = await api('/api/airport?code=' + encodeURIComponent(code));
    Object.assign(S, { code, ground: d.ground || [], base: d.base, items: d.items, layers: d.layers || ['markings', 'lights', 'objects'], park: null, undo: [], redo: [], sel: new Set(), point: null, tool: null, draft: null, real: (d.layers || []).includes('real') && d.real || [] }); S.realSel.clear();
    for (const set of [S.hidden, S.locked]) for (const k of [...set]) if (!k.startsWith('g:')) set.delete(k);
    localStorage.airport = code; $('airport').value = code; fillYears(); $('saved').textContent = pending() ? 'Draft loaded' : ''; READY.newer = !!d.newer; READY.colours = d.colours; message(d.note); for (const b of document.querySelectorAll('#palette button')) if (TYPES[b.dataset.tool] && TYPES[b.dataset.tool].needs) b.hidden = !READY.newer; refresh(); fit([]);
  } catch (e) { message(e.message); }
}
/* A helper's file: what is new or changed (added) and what was there before (gone). Nothing in it depends on the numbers of the map file, so it fits any later state too. */
const shapeOf = i => JSON.stringify([i.type, i.at || 0, i.rot || 0, i.pts || 0, !!i.smooth]);
const lean = i => ({ layer: i.layer, type: i.type, ...(i.pts ? { pts: i.pts, smooth: !!i.smooth } : { at: i.at, rot: i.rot }) });
function changesOf(before, now) {
  const old = new Map(before.map(i => [i.id, shapeOf(i)])), left = new Map(now.map(i => [i.id, shapeOf(i)]));
  return { added: now.filter(i => old.get(i.id) !== shapeOf(i)).map(lean), gone: before.filter(i => left.get(i.id) !== old.get(i.id)).map(lean) };
}
function withChanges(items, { added, gone }) {
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05, turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180) < .1;
  const same = (a, b) => a.type === b.type && a.layer === b.layer && !a.pts === !b.pts && (a.pts ? near(a.pts[0], b.pts[0]) && near(a.pts[a.pts.length - 1], b.pts[b.pts.length - 1]) && Math.abs(lengthOf(path(a)) - lengthOf(path(b))) < .3 : near(a.at, b.at) && turn(a.rot, b.rot));
  const left = [...items]; let lost = 0; const fresh = [];
  for (const g of gone) { const k = left.findIndex(i => same(i, g)); if (k < 0) lost++; else left.splice(k, 1); }
  for (const a of added) if (!left.some(i => same(i, a))) fresh.push({ ...a, id: newId(), src: null, dirty: true });
  return { items: [...left, ...fresh], fresh, lost };
}
/* Only plain numbers and known names from a file that someone else sent. */
function readWork(text) {
  const bad = () => { throw new Error('This is not a file from the airport editor, or it is damaged.'); }; let d; try { d = JSON.parse(text); } catch (e) { bad(); }
  if (!d || d.helvetiaAirport !== 1 || !/^[A-Z]{4}$/.test(d.code) || !Array.isArray(d.added) || !Array.isArray(d.gone)) bad();
  const n = v => Number.isFinite(v) && Math.abs(v) < 1e6 ? v : bad(), clean = i => {
    if (!i || !['markings', 'lights', 'objects', 'taxi', 'real'].includes(i.layer) || (i.layer === 'real') !== /^real:/.test(i.type) || typeof i.type !== 'string' || !/^[\w:.-]{1,80}$/.test(i.type)) bad();
    if (!i.pts) return { layer: i.layer, type: i.type, at: [0, 1, 2].map(k => n(i.at && i.at[k])), rot: n(i.rot) };
    if (!Array.isArray(i.pts) || i.pts.length < 2 || !i.pts.every(p => Array.isArray(p) && p.length > 2 && p.length < 12)) bad();
    return { layer: i.layer, type: i.type, smooth: !!i.smooth, pts: i.pts.map(p => p.map(v => v === null ? 0 : n(v))) };
  };
  return { code: d.code, by: String(d.by || '').slice(0, 30), time: String(d.time || '').slice(0, 20).replace(/_([0-9]{2})([0-9]{2})$/, ' $1:$2'), added: d.added.map(clean), gone: d.gone.map(clean), blank: (Array.isArray(d.blank) ? d.blank : []).map(clean) };
}
async function openWork(file) {
  try {
    const w = readWork(await file.text()); if (![...$('airport').options].some(o => o.value === w.code && !o.disabled)) throw new Error('This file is for an airport that is not in your editor: ' + w.code);
    if (S.draft) finish(); if (w.code !== S.code) { await open(w.code); if (S.code !== w.code) return; }
    const late = !S.layers.includes('real') && [...w.added, ...w.gone].some(i => i.layer === 'real'); if (late) for (const k of ['added', 'gone']) w[k] = w[k].filter(i => i.layer !== 'real');
    const unknown = w.added.filter(i => i.layer !== 'real' && !TYPES[i.type]).length, kept = withChanges(S.items, { added: [], gone: w.blank }).items, m = withChanges(kept, w), wiped = S.items.length - kept.length, gone = w.gone.length - m.lost + wiped;
    if (m.fresh.length || gone) { commit(m.items, m.fresh.filter(i => i.layer !== 'real').map(i => i.id)); fit(m.fresh.length ? m.fresh : []); }
    dialog(m.fresh.length || gone ? 'The drawing is in your editor' : 'Nothing new in this file', [para(`${w.by ? 'From ' + w.by + ', ' : ''}${w.time}: ${m.fresh.length} new or changed, ${gone} deleted or replaced.${wiped ? ` ${wiped} of them are the old lines, because this airport was drawn new from an empty photo.` : ''}`),
      ...(w.added.length > m.fresh.length ? [para(`${w.added.length - m.fresh.length} were already there.`)] : []), ...(m.lost && (m.fresh.length || gone) ? [para(`${m.lost} things that were deleted or changed in this file look different here, so they stay. Check for double lines.`)] : []),
      ...(late ? [para('This file also deletes or brings back real buildings. Restart the editor and open the file again to get that.')] : []), ...(m.fresh.some(i => i.layer === 'real') ? [para(`${m.fresh.filter(i => i.layer === 'real').length} of them are deleted real buildings (dashed outlines).`)] : []),
      ...(unknown ? [para(`${unknown} have a kind that this editor does not know. Update the editor before you put this airport into the map.`)] : []), ...(m.fresh.length || gone ? [para('The new things are selected. Undo takes it all back.')] : [])], [close('Close')]);
  } catch (e) { failed(e); }
}
$('openfile').onclick = () => { const f = el('input', { type: 'file', accept: '.json' }); f.onchange = () => f.files[0] && openWork(f.files[0]); f.click(); };
const pending = () => S.items.some(i => i.dirty) || S.undo.length > 0;
function dialog(title, body, buttons) {
  const d = $('dialog'); d.replaceChildren(el('h2', { textContent: title }), ...body, el('div', { className: 'end' }, ...buttons)); if (!d.open) d.showModal(); return d;
}
const close = t => btn(t, () => $('dialog').close());
const para = t => el('p', { textContent: t });
const failed = e => dialog('That did not work', [para(e.message)], [close('Close')]);
$('install').onclick = async () => {
  if (S.draft) finish();
  await save();
  const name = $('airport').selectedOptions[0].textContent, now = sent(), open = S.layers.includes('taxi') && now.some(i => i.layer === 'taxi' && i.dirty) ? looseEnds().length : 0;
  const news = realNews(), real = news[0] + news[1] ? [para(realWords(news) + ' They change on the map with its next build.')] : [];
  const added = now.filter(i => i.src === null && i.layer !== 'real').length, moved = now.filter(i => i.src !== null && i.dirty).length;
  dialog('Put into the map', [para(`${name}: ${added} new and ${moved} changed objects, plus anything you deleted.`), ...real, ...(open ? [para(`${open} ${open === 1 ? 'end of a taxi route or parking spot is' : 'ends of taxi routes or parking spots are'} not connected (red rings). Aircraft can't taxi there.`)] : []), ...(S.layers.includes('taxi') && overlaps().length ? [para(`${overlaps().length} parking spots lie on each other (orange boxes). The TDK will report a collision.`)] : []),
    para('The old airport file is kept under Versions. ED\'s own library reads the new file first, and nothing is replaced if that fails.')], [close('Cancel'), btn('Put into the map', () => install(false), { className: 'primary' })]);
};
const COLOURS_WAIT = 'Blue, green and orange paint, the dots with a white edge, the warning triangle, the STOP, no stopping, no parking, no entry (four languages) and no pedestrians signs and the road arrows come with the next asset build.';
async function install(force) {
  if (READY.colours === undefined && S.items.some(i => ownPaint(i.type))) return dialog('Please start the editor again first', [para(COLOURS_WAIT), para('To put the rest into the map now, close the black editor window and start "Helvetia Airport Editor.bat" again. Your drawing is saved, and nothing was changed in the map.')], [close('Close')]);
  if (S.saveTimer) await save();      // a late save would keep the draft with the file stamps from before
    dialog('Checking the new file…', [para('This takes a few seconds.')], []);
  try {
    const r = await api('/api/install', { code: S.code, base: S.base, items: payload(), force, layers: S.layers });
    if (r.busy) return dialog('A map build is running', [para('Changing the airport file now could give a mixed result in that build. It is safer to wait.')], [close('Wait'), btn('Replace anyway', () => install(true))]);
    const late = r.held || [], paint = late.filter(id => ownPaint((byId(id) || {}).type || '')).length, rest = late.length - paint, pieces = n => `${n} ${n === 1 ? 'piece' : 'pieces'}`;
    const wait = [...(rest ? [para(`The fence follows once its library is in the map (${pieces(rest)}). Until then it stays in your drawing.`)] : []), ...(paint ? [para(`${COLOURS_WAIT} ${pieces(paint)} ${paint === 1 ? 'stays' : 'stay'} in your drawing until then.`)] : [])];
    const real = r.realError ? [para(r.realError)] : r.real ? [para(realWords(r.real) + ' They change on the map with its next build.')] : []; if (r.real) { const g = realGone(); S.real = S.real.map(b => ({ ...b, gone: g.has(b.name) })); }
    if (r.only) return dialog('The real buildings are saved', [...real, para('Your lines and own models are not in the map yet: this airport has no lines file there. They are kept in your drawing. Tell Claude when this airport should go in.')], [close('Close')]);
    if (r.nothing && real.length) return dialog(r.real ? 'The real buildings are saved' : 'That did not work', [...real, ...wait, para('Nothing else is new, so the other map files stay as they are.')], [close('Close')]);
    if (r.nothing) return dialog(wait.length ? paint ? 'The new colours have to wait' : 'The fence has to wait' : 'Nothing to do', [...wait, para(wait.length ? 'Nothing else is new, so the map files stay as they are.' : 'The map already has exactly this airport.')], [close('Close')]);
    S.base = r.base; S.items = S.items.map(i => i.id in r.src ? { ...i, src: r.src[i.id], dirty: (r.held || []).includes(i.id) } : i); S.undo = []; S.redo = []; refresh(); $('saved').textContent = 'In the map files';
    const sum = Object.values(r.stats).reduce((a, s) => ({ added: a.added + s.added, changed: a.changed + s.changed, removed: a.removed + s.removed }), { added: 0, changed: 0, removed: 0 });
    dialog('The airport file is updated', [para(`${sum.added} added, ${sum.changed} changed, ${sum.removed} deleted.`), ...real, ...wait, ...r.checks.map(para),
      para('To see it in the TDK viewer, close the viewer and run these builds in Terrain Constructor, in this order:'),
      el('ol', {}, ...['Build Elevation Maps', 'Build Vector Data', 'Build Surface', ...(r.stats.lights || r.stats.objects || r.stats.taxi ? ['Build Airfields, for lights, buildings and parking spots'] : []), ...(r.stats.taxi ? ['Check Taxiways'] : []), ...(r.stats.objects ? ['Build Scenes'] : [])].map(t => el('li', { textContent: t }))),
      ...((r.fresh || []).length ? [para('New for this airport: ' + r.fresh.map(f => f.split(/[\\/]/).pop()).join(' and ') + '. The TDK project does not know this file yet. Tell Claude, then it gets added before the next build.')] : []),
      el('p', {}, 'Old file: ', el('code', { textContent: r.backup }))], [close('Close')]);
  } catch (e) { failed(e); }
}
$('versions').onclick = async () => {
  try {
    const v = await api('/api/versions?code=' + S.code);
    dialog('Versions', v.length ? [para('Every time you put an airport into the map, the file from before is kept here.'), ...v.map(x => el('div', { className: 'ver' }, el('span', { textContent: `${x.time}. ${x.label}.` }), btn('Go back to this', async () => {
      try { await api('/api/restore', { code: S.code, id: x.id }); $('dialog').close(); clearTimeout(S.saveTimer); S.saveTimer = 0; await open(S.code); message('The older version is back in the map files.'); } catch (e) { failed(e); }
    })))] : [para('There are no older versions yet. The first one is made when you put this airport into the map.')], [close('Close')]);
  } catch (e) { failed(e); }
};
if (window.HELPER_START) window.HELPER_START();
$('undo').onclick = () => step('undo', 'redo'); $('redo').onclick = () => step('redo', 'undo');
$('photo').oninput = draw; $('search').oninput = drawLayers; $('airport').onchange = e => open(e.target.value);
addEventListener('beforeunload', e => { if (S.saveTimer) { save(); e.preventDefault(); } });
$('magnet').checked = true; $('magnet').onchange = () => { refresh(); canvas.focus(); };
buildPalette();
(async () => {
  try {
    addModels(await api('/api/catalogue').catch(() => [])); buildModels();
    const a = await api('/api/airports');
    $('airport').append(...a.map(x => el('option', { value: x.code, disabled: !x.editable, textContent: `${x.name} ${x.code}${x.editable ? '' : ' (no markings file yet)'}` })));
    const ok = a.filter(x => x.editable); await open((ok.find(x => x.code === localStorage.airport) || ok[0]).code);
  } catch (e) { message(e.message); }
})();
