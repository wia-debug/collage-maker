import Konva from 'konva';
import type { BallonVorm, TekstElement } from '../document/types';

interface Punt { x: number; y: number }
interface PadCtx {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, a: number, b: number): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  closePath(): void;
}

const RAND_KLEUR = '#2D2A32';
export const randDikte = (grootte: number): number => Math.max(3, grootte * 0.06);

/** Voetpunten van de staart op de rand van het vak (0,0)-(b,h), aan de kant waar de punt naartoe wijst; null als de punt binnen het vak ligt. */
export function staartVoet(b: number, h: number, punt: Punt): { a: Punt; c: Punt } | null {
  if (punt.x >= 0 && punt.x <= b && punt.y >= 0 && punt.y <= h) return null;
  const m = { x: b / 2, y: h / 2 };
  const d = { x: punt.x - m.x, y: punt.y - m.y };
  const tx = d.x !== 0 ? b / 2 / Math.abs(d.x) : Infinity;
  const ty = d.y !== 0 ? h / 2 / Math.abs(d.y) : Infinity;
  const w = Math.min(b, h) * 0.3;
  if (tx < ty) {
    const x = d.x > 0 ? b : 0;
    const y = Math.min(Math.max(m.y + d.y * tx - w / 2, 0), h - w);
    return { a: { x, y }, c: { x, y: y + w } };
  }
  const y = d.y > 0 ? h : 0;
  const x = Math.min(Math.max(m.x + d.x * ty - w / 2, 0), b - w);
  return { a: { x, y }, c: { x: x + w, y } };
}

/** De drie bolletjes van een denkballon, van de rand naar de punt, steeds kleiner. */
export function staartBollen(b: number, h: number, punt: Punt, grootte: number): { x: number; y: number; r: number }[] {
  const v = staartVoet(b, h, punt);
  if (!v) return [];
  const m = { x: (v.a.x + v.c.x) / 2, y: (v.a.y + v.c.y) / 2 };
  return ([[0.3, 0.45], [0.62, 0.32], [0.9, 0.22]] as const).map(([f, r]) => ({ x: m.x + (punt.x - m.x) * f, y: m.y + (punt.y - m.y) * f, r: grootte * r }));
}

function afgerond(c: PadCtx, b: number, h: number, r: number): void {
  c.moveTo(r, 0);
  c.arcTo(b, 0, b, h, r);
  c.arcTo(b, h, 0, h, r);
  c.arcTo(0, h, 0, 0, r);
  c.arcTo(0, 0, b, 0, r);
  c.closePath();
}

function cirkel(c: PadCtx, x: number, y: number, r: number): void {
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, Math.PI * 2);
  c.closePath();
}

/** Voegt de subpaden van lichaam en staart toe; samen gevuld vormen ze één ballon. */
export function tekenBallonPad(c: PadCtx, vorm: BallonVorm, b: number, h: number, punt: Punt | null, grootte: number): void {
  const r = Math.min(grootte * 0.6, b / 2, h / 2);
  afgerond(c, b, h, r);
  if (vorm === 'denk') {
    const R = grootte * 0.45, stap = R * 1.4;
    for (let x = r; x <= b - r + 0.1; x += stap) { cirkel(c, x, 0, R); cirkel(c, x, h, R); }
    for (let y = r; y <= h - r + 0.1; y += stap) { cirkel(c, 0, y, R); cirkel(c, b, y, R); }
    if (punt) for (const bol of staartBollen(b, h, punt, grootte)) cirkel(c, bol.x, bol.y, bol.r);
    return;
  }
  if (vorm === 'roep') {
    const n = 22, rx = b / 2 + grootte * 0.55, ry = h / 2 + grootte * 0.55;
    for (let i = 0; i < n * 2; i++) {
      const f = i % 2 === 0 ? 1 : 0.8, a = (i * Math.PI) / n;
      const p = { x: b / 2 + Math.cos(a) * rx * f, y: h / 2 + Math.sin(a) * ry * f };
      if (i === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
    }
    c.closePath();
  }
  const v = punt ? staartVoet(b, h, punt) : null;
  if (v && punt) {
    // Zelfde draairichting (met de klok mee) als het lichaam, anders laat de vulling een gat waar ze overlappen.
    const opp = (punt.x - v.a.x) * (v.c.y - v.a.y) - (punt.y - v.a.y) * (v.c.x - v.a.x);
    const [p1, p2] = opp > 0 ? [v.a, v.c] : [v.c, v.a];
    c.moveTo(p1.x, p1.y);
    c.lineTo(punt.x, punt.y);
    c.lineTo(p2.x, p2.y);
    c.closePath();
  }
}

/** Omhullend vak van de ballon (lichaam + staart), voor het selectiekader. */
function omhullend(vorm: BallonVorm, b: number, h: number, punt: Punt | null, grootte: number) {
  const uit = vorm === 'roep' ? grootte * 0.55 : vorm === 'denk' ? grootte * 0.45 : 0;
  let x1 = -uit, y1 = -uit, x2 = b + uit, y2 = h + uit;
  if (punt && staartVoet(b, h, punt)) { x1 = Math.min(x1, punt.x); y1 = Math.min(y1, punt.y); x2 = Math.max(x2, punt.x); y2 = Math.max(y2, punt.y); }
  const rand = randDikte(grootte);
  return { x: x1 - rand, y: y1 - rand, width: x2 - x1 + 2 * rand, height: y2 - y1 + 2 * rand };
}

/** De ballon als één Konva-vorm: eerst de rand (dubbel zo dik), dan de vulling erover, zodat er geen naad tussen lichaam en staart zit. */
export function ballonNode(el: TekstElement, b: number, h: number): Konva.Shape {
  const vorm = el.ballonVorm ?? 'praat';
  const punt = el.staart ? { x: b / 2 + el.staart.dx, y: h / 2 + el.staart.dy } : null;
  const shape = new Konva.Shape({
    name: 'ballon',
    sceneFunc(con) {
      const n = (con as unknown as { _context: CanvasRenderingContext2D })._context;
      n.beginPath();
      tekenBallonPad(n, vorm, b, h, punt, el.grootte);
      n.lineJoin = 'round';
      n.lineWidth = randDikte(el.grootte) * 2;
      n.strokeStyle = RAND_KLEUR;
      n.stroke();
      n.fillStyle = el.ballon ?? '#FFFFFF';
      n.fill();
    },
    hitFunc(con, s) {
      con.beginPath();
      tekenBallonPad(con as unknown as PadCtx, vorm, b, h, punt, el.grootte);
      con.fillShape(s);
    },
  });
  const vak = omhullend(vorm, b, h, punt, el.grootte);
  shape.getSelfRect = () => vak;
  return shape;
}
