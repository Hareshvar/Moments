/** The photo is split into a 20 × 20 grid; touched cells are counted (Implementation 4.3). */
const CELLS = 20;

/** Cleared share at which the cover lifts. */
export const REVEAL_AT = 0.5;

/**
 * Brush width in points: wide enough that half the photo clears in a few rubs, even
 * on an iPhone SE (PRIV-13).
 */
export function brushSize(width: number, height: number): number {
  return Math.max(36, Math.round(Math.min(width, height) * 0.16));
}

/** Tracks how much of the cover has been rubbed away. */
export class ScratchGrid {
  private readonly touched = new Uint8Array(CELLS * CELLS);
  private count = 0;

  constructor(
    private readonly width: number,
    private readonly height: number,
    private readonly radius: number,
  ) {}

  /** Share of cells cleared, 0 to 1. */
  get progress(): number {
    return this.count / (CELLS * CELLS);
  }

  /**
   * Clears along a finger's path from one point to the next. Points are filled in
   * between, so a very fast rub still counts the whole stroke (PRIV-09).
   */
  addSegment(x0: number, y0: number, x1: number, y1: number): number {
    const distance = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(distance / (this.radius / 2)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.addPoint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
    return this.progress;
  }

  private addPoint(x: number, y: number): void {
    const cellW = this.width / CELLS;
    const cellH = this.height / CELLS;
    const minCol = Math.max(0, Math.floor((x - this.radius) / cellW));
    const maxCol = Math.min(CELLS - 1, Math.floor((x + this.radius) / cellW));
    const minRow = Math.max(0, Math.floor((y - this.radius) / cellH));
    const maxRow = Math.min(CELLS - 1, Math.floor((y + this.radius) / cellH));

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const index = row * CELLS + col;
        if (this.touched[index]) continue;
        const cx = (col + 0.5) * cellW;
        const cy = (row + 0.5) * cellH;
        if (Math.hypot(cx - x, cy - y) <= this.radius) {
          this.touched[index] = 1;
          this.count += 1;
        }
      }
    }
  }
}
