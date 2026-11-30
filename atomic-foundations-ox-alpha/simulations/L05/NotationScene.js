// NotationScene - companion to blk-l05-s8, "Two Numbers for Every Atom".
//   b0  z         the learner sets the number of protons: the element changes with it, up to sodium
//   b1  a         sodium's 11 protons stay; the learner adds neutrons until the mass number is 23
//   b2  notation  the symbol with both numbers; the learner picks an element and reads its neutrons
//   what-if (blk-l05-s8 grid, P-123): the grid's Before / After params turn b2 into the whole atom it
//   describes: nucleus (protons, neutrons), electrons on rings (2, 8, 1 as in ProtonCardScene; rings
//   are not named before L06), and the symbol with A, Z and the signed charge. The changed particle
//   flies in from (or out to) the chip that names it, and the numbers that changed are lit.
import { SimScene } from 'simulations/base/kit/SimScene.js';
import { alpha, clamp01, font, inOutSine, lerp, outBack } from 'simulations/base/kit/SimLook.js';
import { reducedMotion } from 'simulations/base/kit/SimAnim.js';
import { atomLayout, drawDepthField, drawElectron, drawFocus, drawNucleon, drawNucleus, drawSeat, drawShell, nucleusLayout } from 'simulations/base/kit/SimAtom.js';
import { tag } from '../L04/AtomLabels.js';

const S_Z = 0, S_A = 1, S_NOTE = 2;
const ELEMENTS = ['', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg'];
const NAMES = ['', 'hydrogen', 'helium', 'lithium', 'beryllium', 'boron', 'carbon', 'nitrogen', 'oxygen', 'fluorine', 'neon', 'sodium', 'magnesium'];
const PICKS = { na: { s: 'Na', z: 11, a: 23 }, c: { s: 'C', z: 6, a: 12 }, he: { s: 'He', z: 2, a: 4 } };
// What-if view: the atom on the left, the symbol card on the right (stage px).
const AX = 196, AY = 268, AR = 168, NR = 58, ER = 11, TAG_Y = 40;
const WI_DELAY = 0.3, WI_FLY = 0.8, WI_END = 1.5;   // s: after the world turn, the flight, the lit numbers
const REF = { p: 11, n: 12, e: 11 };               // the grid's start: sodium-23 (WORLDS.sodium23)
const ringsOf = (e) => [Math.min(e, 2), Math.max(0, Math.min(e - 2, 8)), Math.max(0, Math.min(e - 10, 8))];
const signed = (q) => (q > 0 ? `+${q}` : String(q));
const PART = { p: 'proton', n: 'neutron', e: 'electron' };

export class NotationScene extends SimScene {
  static BEAT_STEP_MAP = [S_Z, S_A, S_NOTE].map((i) => [{ idx: i, dwellMs: null }]);
  static CONTROLS_IN_SIGHT = true;
  static CONTROLS = [
    { type: 'slider', id: 'protons', label: 'Protons', min: 1, max: 12, step: 1, value: 1, suffix: '' },
    { type: 'slider', id: 'neutrons', label: 'Neutrons', min: 0, max: 16, step: 1, value: 0, suffix: '' },
    { type: 'segmented', id: 'pick', label: 'Element', value: 'na', options: [
      { value: 'na', label: 'sodium' }, { value: 'c', label: 'carbon' }, { value: 'he', label: 'helium' }] },
  ];
  // What-if grid truth (blk-l05-s8 simulation.whatIf, P-085): pure, no this. The proton count names the element,
  // the mass number counts protons + neutrons, the charge is protons - electrons (electrons default to protons).
  static outcome({ protons, neutrons, electrons } = {}) {
    const p = Number(protons) || 0, n = Number(neutrons) || 0;
    const e = electrons == null ? p : Number(electrons);
    return { element: NAMES[p] || '', massNumber: p + n, charge: p - e };
  }
  // Two worlds (a lever needs 2) so the grid's electrons param is a declared world param (worlds-audit). No content names it.
  static WORLDS = {
    sodium23: { label: { en: 'Sodium-23 atom' }, params: { protons: 11, neutrons: 12, electrons: 11 } },
    sodium24: { label: { en: 'Sodium-24 atom' }, params: { protons: 11, neutrons: 13, electrons: 11 } },
  };
  applyWorldParams(rest) {
    if (!rest || rest.electrons == null) return;
    this._electrons = Number(rest.electrons);
    if (this.stage === S_NOTE) this._wiSet('e', this._electrons, false);
  }
  static ARIA_LABEL = 'You set the number of protons in a nucleus and the name of the element changes with it: 11 protons is sodium. Then you add neutrons to the 11 protons until the mass number reads 23. Last, the symbol of an element with its mass number at the top and its atomic number at the bottom, and the number of neutrons found by subtracting. In the what-if, the whole sodium atom is drawn: its nucleus of protons and neutrons, its electrons around it, and its symbol with the mass number, the atomic number and the charge; the proton or neutron you add flies into the nucleus, and the electron you take away flies off.';

  constructor(container, config) {
    super(container, config);
    this._z = 1; this._n = 0; this._pick = 'na';
    this._foundZ = false;
    this._wi = null;
  }

  enter() {
    this._z = 1; this._n = 0; this._pick = 'na';
    this._foundZ = false;
    this._wi = null;
  }

  // What-if params arrive as one batch in CONTROLS order (protons, neutrons, pick), then electrons:
  // protons opens a batch and keeps the picture being left as the from-state.
  _wiSet(key, v, open) {
    if (open || !this._wi) {
      const was = this._wi?.to ?? { ...REF };
      this._wi = { from: { ...was }, to: { ...was }, t0: this.clock };
    }
    if (Number.isFinite(v)) this._wi.to[key] = v;
    this.animateFor?.();
  }

  isControlHidden(id) {
    return !((id === 'protons' && this.stage === S_Z) || (id === 'neutrons' && this.stage === S_A) || (id === 'pick' && this.stage === S_NOTE));
  }

  getControlValue(id) {
    if (this._wi && (id === 'protons' || id === 'neutrons')) return String(this._wi.to[id === 'protons' ? 'p' : 'n']);
    if (id === 'protons') return String(this._z);
    if (id === 'neutrons') return String(this._n);
    if (id === 'pick') return this._pick;
    return super.getControlValue(id);
  }

  onControlChange(id, v) {
    // On b2 the protons / neutrons sliders are hidden: only the what-if grid sends them.
    if (this.stage === S_NOTE && (id === 'protons' || id === 'neutrons')) { this._wiSet(id === 'protons' ? 'p' : 'n', Number(v), id === 'protons'); return; }
    if (id === 'pick' && this._wi && String(v) === this._pick) return;   // the grid echoes the pick it holds
    if (id === 'pick') this._wi = null;           // the learner picks another element: back to the symbol card
    if (!this._guard(id)) return;
    if (id === 'protons') this._z = Number(v);
    if (id === 'neutrons') this._n = Number(v);
    if (this.stage === S_Z ? this._z === 11 : this.stage === S_A && this._n === 12) this._find();
    if (id === 'pick') { this._pick = String(v); this._t0 = this.age; }
    this.requestUiUpdate?.();
  }

  // One find per beat: 11 protons is sodium, 23 nucleons is its mass number.
  _find() {
    if (this._foundZ) return;
    this._foundZ = true;
    this.celebrate(196, 230, 30, { key: this.stage === S_Z ? 'z' : 'a', lookAt: true });
  }

  busy() {
    if (this.stage !== S_NOTE) return false;
    if (this._wi) return !reducedMotion() && this.clock - this._wi.t0 < WI_END;
    return this.age < 1;
  }

  _sym(ctx, c, s, x, y, size, col) {
    ctx.font = font(c, 700, size, true);
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }

  draw(ctx, c) {
    if (this.stage === S_NOTE && this._wi) { this._whatIf(ctx, c); return; }
    if (this.stage === S_NOTE) { this._note(ctx, c); return; }
    const z = this.stage === S_Z ? this._z : 11, n = this.stage === S_Z ? z : this._n;
    const R = 62 + 9.5 * Math.sqrt(z + n) * 2.1;
    drawDepthField(ctx, c, { x: 196, y: 230, seed: 13 });
    drawFocus(ctx, c, 196, 230, R, 0.45);
    drawNucleus(ctx, c, 196, 230, { p: z, n, r: Math.min(164, R), seed: 3 });
    if (this.stage === S_Z) {
      this._sym(ctx, c, ELEMENTS[z], 505, 192, 150, z === 11 ? c.good : c.label);
      tag(ctx, c, NAMES[z], 505, 306, { size: 30, bg: z === 11 ? c.good : undefined });
      tag(ctx, c, `Z = ${z}`, 505, 386, { bg: c.proton, size: 40 });
      tag(ctx, c, 'protons', 196, 470, { bg: c.proton });
      return;
    }
    const a = 11 + n, ok = a === 23;
    this._sym(ctx, c, `${a}`, 505, 180, 130, ok ? c.good : c.label);
    tag(ctx, c, 'mass number A', 505, 286, { size: 28 });
    tag(ctx, c, '11 protons', 505, 352, { bg: c.proton });
    tag(ctx, c, `${n} neutrons`, 505, 408, { bg: c.neutron });
    if (!n) tag(ctx, c, 'add neutrons', 196, 470, { bg: c.warning });
    else tag(ctx, c, 'nucleons', 196, 470, {});
  }

  _note(ctx, c) {
    const age = reducedMotion() ? 9 : this.age - (this._t0 ?? 0);
    const P = PICKS[this._pick], u = outBack(clamp01(age / 0.5));
    drawDepthField(ctx, c, { x: 340, y: 210, seed: 2 });
    const x = 400, y = 214;
    this._sym(ctx, c, P.s, x, y, 210, c.label);
    const left = x - (P.s.length > 1 ? 168 : 100);
    tag(ctx, c, String(P.a), left, y - 86, { bg: c.warning, size: 46, scale: u, align: 'right' });
    tag(ctx, c, String(P.z), left, y + 86, { bg: c.proton, size: 46, scale: u, align: 'right' });
    tag(ctx, c, 'mass number', 110, y - 150, { size: 26 });
    tag(ctx, c, 'atomic number', 118, y + 150, { size: 26 });
    tag(ctx, c, `neutrons = ${P.a} - ${P.z} = ${P.a - P.z}`, 340, 472, { bg: c.good, size: 30 });
  }

  // -- What-if view ---------------------------------------------------------------------

  _whatIf(ctx, c) {
    const { from, to, t0 } = this._wi;
    const t = reducedMotion() ? 9 : this.clock - t0 - WI_DELAY;
    const u = clamp01(t / WI_FLY), k = inOutSine(u), landed = u >= 1;
    // The one particle that moves: of the counts that changed, the one this atom differs from the start in
    // (a new lever starts from the last After, so two counts can change at once; the other one just switches).
    const changed = ['p', 'n', 'e'].filter((q) => to[q] !== from[q]);
    const key = changed.find((q) => to[q] !== REF[q]) ?? changed[0] ?? null;
    const arrive = key ? to[key] > from[key] : false;
    const shown = landed ? to : from;
    drawDepthField(ctx, c, { x: AX, y: AY, seed: 2 });

    // Rings and electrons: always the K, L, M places, so losing the one M electron leaves its ring, faint.
    const eNow = key === 'e' && !landed ? (arrive ? from.e : to.e) : to.e;
    const layN = atomLayout({ radius: AR, nucleusR: NR, er: ER, shells: ringsOf(eNow) });
    const layAll = atomLayout({ radius: AR, nucleusR: NR, er: ER, shells: ringsOf(Math.max(from.e, to.e, REF.e)) });
    const used = ringsOf(Math.max(from.e, to.e, REF.e));
    for (let i = 2; i >= 0; i--) if (used[i]) drawShell(ctx, c, AX, AY, layAll.shells[i].r, { fill: 0.08, dim: ringsOf(eNow)[i] ? 0 : 0.6 });
    // The electron that moves (or its empty place once it has gone).
    let eSpot = null;
    const eLo = Math.min(from.e, to.e, REF.e), eHi = Math.max(from.e, to.e, REF.e);
    if (eHi > eLo) {
      const rich = ringsOf(eHi), poor = ringsOf(eLo);
      const i = [2, 1, 0].find((j) => rich[j] > poor[j]);
      const q = layAll.shells[i].pts[poor[i]];
      eSpot = { x: AX + q.x, y: AY + q.y };
    }
    // Nucleus: a leaving nucleon has left at once; an arriving one counts when it lands.
    const nuc = key === 'p' || key === 'n' ? (arrive && !landed ? from : to) : to;
    if (landed && (key === 'p' || key === 'n')) drawFocus(ctx, c, AX, AY, NR + 8, 0.35 + 0.5 * (1 - clamp01((t - WI_FLY) / 0.6)));
    drawNucleus(ctx, c, AX, AY, { p: nuc.p, n: nuc.n, r: NR, seed: 2 });
    for (const s of layN.shells) for (const q of s.pts) drawElectron(ctx, c, AX + q.x, AY + q.y, ER);
    if (eSpot && eNow <= eLo) drawSeat(ctx, c, eSpot.x, eSpot.y, ER, { focus: landed ? 0.8 : 0 });
    else if (eSpot && key === 'e' && landed) drawFocus(ctx, c, eSpot.x, eSpot.y, ER + 6, 0.6);

    // The pointer chip: the move being made, else what this atom is next to the start.
    const d = { p: to.p - REF.p, n: to.n - REF.n, e: to.e - REF.e };
    const dk = ['p', 'n', 'e'].find((q) => d[q]) ?? null;
    const moving = key && !landed;
    const tk = moving ? key : dk;
    const dv = moving ? to[key] - from[key] : dk ? d[dk] : 0;
    const label = tk ? `one ${PART[tk]} ${dv > 0 ? 'added' : 'taken away'}` : 'the sodium-23 atom we start with';
    const bg = tk === 'p' ? c.proton : tk === 'n' ? c.neutron : tk === 'e' ? c.electron : undefined;
    // Leader from the chip to what changed (the nucleus, or the electron's place).
    if (tk && !moving) {
      const tx = tk === 'e' ? eSpot?.x : AX, ty = tk === 'e' ? eSpot?.y : AY - NR - 4;
      if (tx != null) {
        const sy = TAG_Y + 20, dx = tx - AX, dy = ty - sy, L = Math.hypot(dx, dy) || 1;
        const ex = tx - (dx / L) * (tk === 'e' ? ER + 4 : 0), ey = ty - (dy / L) * (tk === 'e' ? ER + 4 : 0);
        ctx.save();
        ctx.strokeStyle = alpha(c.label, 0.55);
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.setLineDash([2, 8]);
        ctx.beginPath(); ctx.moveTo(AX, sy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.restore();
      }
    }
    tag(ctx, c, label, AX, TAG_Y, { bg, size: 24 });

    // The particle in flight: from the chip to its place, or from its place out to the chip.
    if (moving && t > 0) {
      const home = key === 'e' ? eSpot : { x: AX, y: AY };
      const a = arrive ? { x: AX, y: TAG_Y + 26 } : home, b = arrive ? home : { x: AX, y: TAG_Y + 26 };
      const x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k);
      ctx.save();
      ctx.globalAlpha *= arrive ? clamp01(u * 5) : clamp01((1 - u) * 5);
      if (key === 'e') drawElectron(ctx, c, x, y, ER * 1.4, { focus: 0.7 });
      else {
        const b0 = nucleusLayout(nuc.p + (key === 'p' ? 1 : 0), nuc.n + (key === 'n' ? 1 : 0), NR, { seed: 2 }).b || 10;
        drawNucleon(ctx, c, x, y, b0 * lerp(1.7, 1, arrive ? k : 1 - k), key === 'p' ? 'proton' : 'neutron', { focus: 0.7 });
      }
      ctx.restore();
    }
    this._card(ctx, c, shown);
  }

  // The symbol with A (top left), Z (bottom left) and the charge (top right), then the counts.
  _card(ctx, c, s) {
    const q = s.p - s.e, A = s.p + s.n, sym = ELEMENTS[s.p] || '?';
    const lit = { a: A !== REF.p + REF.n, z: s.p !== REF.p, q: q !== REF.p - REF.e };
    const size = 116, y = 150;
    ctx.save();
    ctx.font = font(c, 700, size, true);
    const hw = ctx.measureText(sym).width / 2;
    ctx.font = font(c, 800, 32, true);
    const qw = q ? ctx.measureText(signed(q)).width + 34 : 0;   // the charge chip, so it never leaves the frame
    ctx.restore();
    const x = Math.min(552, 664 - qw - 8 - hw);
    const left = x - hw - 10;
    if (lit.a) drawFocus(ctx, c, left - 26, y - 56, 34, 0.55);
    if (lit.z) drawFocus(ctx, c, left - 26, y + 56, 34, 0.55);
    this._sym(ctx, c, sym, x, y, size, c.label);
    tag(ctx, c, String(A), left, y - 56, { bg: c.warning, size: 40, align: 'right' });
    tag(ctx, c, String(s.p), left, y + 56, { bg: c.proton, size: 40, align: 'right' });
    if (q) {
      if (lit.q) drawFocus(ctx, c, x + hw + 8 + qw / 2, y - 58, 28, 0.55);
      tag(ctx, c, signed(q), x + hw + 8, y - 58, { bg: c.proton, size: 32, align: 'left' });
    }
    const cx = 540;
    tag(ctx, c, `${NAMES[s.p] || '?'} ${q ? 'ion' : 'atom'}`, cx, 262, { size: 28, bg: lit.z ? c.good : undefined });
    tag(ctx, c, `${s.p} protons`, cx, 322, { bg: c.proton, size: 24 });
    tag(ctx, c, `${s.n} neutrons`, cx, 368, { bg: c.neutron, size: 24 });
    tag(ctx, c, `${s.e} electrons`, cx, 414, { bg: c.electron, size: 24 });
    tag(ctx, c, `charge ${signed(q)}`, cx, 470, { bg: q ? c.proton : c.good, size: 28 });
  }
}
