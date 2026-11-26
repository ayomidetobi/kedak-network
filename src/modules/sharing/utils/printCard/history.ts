/**
 * Undo/redo for the designer: a capped list of snapshots. Changes in the same `group` within
 * `mergeMs` (typing in a field, dragging a colour picker) merge into one step.
 */
export class DesignHistory<T> {
  private past: string[] = []
  private future: string[] = []
  private lastGroup: string | null = null
  private lastAt = 0

  constructor(
    private present: string,
    private readonly cap = 50,
    private readonly mergeMs = 800,
  ) {}

  static of<T>(value: T, cap = 50): DesignHistory<T> {
    return new DesignHistory<T>(JSON.stringify(value), cap)
  }

  get canUndo(): boolean {
    return this.past.length > 0
  }

  get canRedo(): boolean {
    return this.future.length > 0
  }

  get size(): number {
    return this.past.length
  }

  current(): T {
    return JSON.parse(this.present) as T
  }

  /** Records `next` as the new present. Returns false when nothing changed. */
  commit(next: T, group: string | null = null, now = Date.now()): boolean {
    const serial = JSON.stringify(next)
    if (serial === this.present) return false
    const merge = group !== null && group === this.lastGroup && now - this.lastAt < this.mergeMs
    if (!merge) {
      this.past.push(this.present)
      if (this.past.length > this.cap) this.past.shift()
    }
    this.present = serial
    this.future = []
    this.lastGroup = group
    this.lastAt = now
    return true
  }

  undo(): T | null {
    const previous = this.past.pop()
    if (previous === undefined) return null
    this.future.push(this.present)
    this.present = previous
    this.lastGroup = null
    return this.current()
  }

  redo(): T | null {
    const next = this.future.pop()
    if (next === undefined) return null
    this.past.push(this.present)
    this.present = next
    this.lastGroup = null
    return this.current()
  }

  /** Starts over from `value` (another profile was opened). */
  reset(value: T): void {
    this.past = []
    this.future = []
    this.present = JSON.stringify(value)
    this.lastGroup = null
  }
}
