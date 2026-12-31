import { Component, computed, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { PollOption } from '../../core/poll.models';

/**
 * Categorical colors, one per option position (polls have at most 4 options).
 * Fixed order, never re-ordered by rank: an option keeps its color. This order
 * was checked with a palette validator for color-blind separation; three of
 * the colors are light against white, so slices are always labelled in the legend.
 */
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600'];
/** Ink for a percentage printed inside a slice (dark on yellow, white otherwise). */
const LABEL_INK = ['#ffffff', '#ffffff', '#ffffff', '#0b0b0b'];

const SIZE = 200;
const C = SIZE / 2;
const R = 92;
/** Slices smaller than this share get no in-slice label (the legend still has it). */
const MIN_LABEL_SHARE = 0.08;

interface Slice {
  index: number;
  option: PollOption;
  color: string;
  ink: string;
  /** SVG path, or null when this option has every vote (drawn as a full circle). */
  path: string | null;
  labelX: number;
  labelY: number;
  showLabel: boolean;
}

const point = (angle: number, radius: number) => ({
  x: C + radius * Math.cos(angle),
  y: C + radius * Math.sin(angle),
});

@Component({
  selector: 'app-poll-pie',
  template: `
    @if (total() > 0) {
      <figure class="pie" (mouseleave)="active.set(null)">
        <div class="plot" (mousemove)="move($event)" (mouseleave)="overPlot.set(false)">
          <svg [attr.viewBox]="'0 0 ' + size + ' ' + size" role="img" [attr.aria-label]="summary()">
            <g class="slices">
              @for (s of slices(); track s.option.id) {
                @if (s.option.votes > 0) {
                  @if (s.path) {
                    <path [attr.d]="s.path" [attr.fill]="s.color" class="slice"
                          [class.dim]="active() !== null && active() !== s.index"
                          (mouseenter)="active.set(s.index)" />
                  } @else {
                    <circle [attr.cx]="c" [attr.cy]="c" [attr.r]="r" [attr.fill]="s.color" class="slice"
                            (mouseenter)="active.set(s.index)" />
                  }
                }
              }
              @for (s of slices(); track s.option.id) {
                @if (s.showLabel) {
                  <text [attr.x]="s.labelX" [attr.y]="s.labelY" [attr.fill]="s.ink"
                        class="slice-label" aria-hidden="true">{{ s.option.percentage }}%</text>
                }
              }
            </g>
          </svg>
          @if (overPlot() && activeSlice(); as s) {
            <div class="tooltip" [style.left.px]="pointer().x" [style.top.px]="pointer().y" role="status">
              <span class="swatch" [style.background]="s.color"></span>
              <strong>{{ s.option.text }}</strong>
              <span>{{ s.option.votes }} {{ s.option.votes === 1 ? 'vote' : 'votes' }} · {{ s.option.percentage }}%</span>
            </div>
          }
        </div>

        <ul class="legend">
          @for (s of slices(); track s.option.id) {
            <li tabindex="0" [class.dim]="active() !== null && active() !== s.index"
                (mouseenter)="active.set(s.index)" (focus)="active.set(s.index)" (blur)="active.set(null)">
              <span class="swatch" [style.background]="s.color"></span>
              <span class="name">{{ s.option.text }}</span>
              <span class="value">{{ s.option.percentage }}%</span>
            </li>
          }
        </ul>
      </figure>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .pie {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: center;
      gap: 16px 28px; margin: 4px 0 20px;
    }
    .plot { position: relative; width: 180px; height: 180px; }
    svg { display: block; width: 100%; height: 100%; overflow: visible; }

    /* Same entrance feel as the bars: grows and turns into place once, on page entry. */
    .slices {
      transform-origin: 50% 50%; transform-box: fill-box;
      animation: pie-in 0.8s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    @keyframes pie-in {
      from { transform: rotate(-90deg) scale(0.4); opacity: 0; }
      to { transform: rotate(0) scale(1); opacity: 1; }
    }

    /* 2px white gap between slices (the card surface), so neighbours never touch. */
    .slice { stroke: #ffffff; stroke-width: 2; stroke-linejoin: round; transition: opacity 0.15s; cursor: default; }
    .slice.dim { opacity: 0.35; }
    .slice-label { font-size: 13px; font-weight: 600; text-anchor: middle; dominant-baseline: central; pointer-events: none; }

    .tooltip {
      position: absolute; z-index: 1; transform: translate(12px, -50%); pointer-events: none;
      display: grid; grid-template-columns: auto 1fr; column-gap: 6px; align-items: center;
      min-width: 120px; max-width: 220px; padding: 8px 10px; border-radius: 8px;
      background: #ffffff; color: #191919; font-size: 0.85rem; line-height: 1.35;
      box-shadow: 0 4px 16px rgba(11, 11, 11, 0.12); border: 1px solid rgba(11, 11, 11, 0.1);
    }
    .tooltip strong { font-weight: 600; word-break: break-word; }
    .tooltip span:last-child { grid-column: 2; color: #666666; }

    .legend { margin: 0; padding: 0; list-style: none; min-width: 160px; max-width: 100%; }
    .legend li {
      display: flex; align-items: center; gap: 8px; padding: 4px 6px; border-radius: 6px;
      font-size: 0.9rem; color: #191919; outline: none; transition: opacity 0.15s;
    }
    .legend li:focus-visible { box-shadow: 0 0 0 2px #2563eb; }
    .legend li.dim { opacity: 0.45; }
    .legend .name { flex: 1; word-break: break-word; }
    .legend .value { color: #666666; font-variant-numeric: tabular-nums; }
    .swatch { width: 10px; height: 10px; border-radius: 3px; flex: none; }

    @media (prefers-reduced-motion: reduce) {
      .slices { animation: none; }
      .slice, .legend li { transition: none; }
    }
  `,
})
export class PollPie {
  readonly options = input.required<PollOption[]>();

  protected readonly size = SIZE;
  protected readonly c = C;
  protected readonly r = R;

  /** Index of the hovered/focused option, or null. */
  readonly active = signal<number | null>(null);
  readonly pointer = signal({ x: 0, y: 0 });
  /** The tooltip follows the mouse over the chart only; the legend just highlights. */
  readonly overPlot = signal(false);

  readonly total = computed(() => this.options().reduce((sum, o) => sum + o.votes, 0));

  readonly slices = computed<Slice[]>(() => {
    const total = this.total();
    let start = -Math.PI / 2; // 12 o'clock, clockwise
    return this.options().map((option, index) => {
      const share = total ? option.votes / total : 0;
      const end = start + share * 2 * Math.PI;
      const mid = (start + end) / 2;
      const a = point(start, R);
      const b = point(end, R);
      const label = point(mid, R * 0.62);
      const slice: Slice = {
        index,
        option,
        color: COLORS[index % COLORS.length],
        ink: LABEL_INK[index % LABEL_INK.length],
        path: share >= 1 ? null
          : `M ${C} ${C} L ${a.x} ${a.y} A ${R} ${R} 0 ${share > 0.5 ? 1 : 0} 1 ${b.x} ${b.y} Z`,
        labelX: share >= 1 ? C : label.x,
        labelY: share >= 1 ? C : label.y,
        showLabel: share >= MIN_LABEL_SHARE,
      };
      start = end;
      return slice;
    });
  });

  readonly activeSlice = computed(() => {
    const i = this.active();
    return i === null ? null : this.slices()[i] ?? null;
  });

  /** Text alternative for screen readers. */
  readonly summary = computed(() =>
    'Final results: ' + this.options().map((o) => `${o.text} ${o.percentage}%`).join(', '),
  );

  move(event: MouseEvent) {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.pointer.set({ x: event.clientX - box.left, y: event.clientY - box.top });
    this.overPlot.set(true);
  }
}
