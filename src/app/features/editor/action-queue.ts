import { signal } from '@angular/core';
import { Observable, Subscriber } from 'rxjs';

interface Task {
  label: string;
  call: Observable<unknown>;
  subscriber: Subscriber<unknown>;
  /** The answer is the editor state, given to onResult. */
  state: boolean;
}

/**
 * The editor's actions, one at a time and in order (row 257). A choice made while another edit
 * runs (a size on slide 4, then a place on slide 6) waits its turn instead of being lost, and each
 * answer is the state after every edit before it, so a later answer never comes back first.
 */
export class ActionQueue<T> {
  /** The action being done now, or null. */
  readonly busy = signal<string | null>(null);
  /** How many wait behind it. */
  readonly waiting = signal(0);
  private readonly tasks: Task[] = [];

  constructor(
    private readonly onResult: (result: T) => void,
    private readonly onError: (error: unknown) => void,
  ) {}

  /** Sent when the actions before it are done. Gives its answer, or null when it failed. */
  run(label: string, call: Observable<T>): Observable<T | null> {
    return this.add(label, call, true);
  }

  /** In the same line, a call whose answer is not the state: a text check, a download. */
  other<R>(label: string, call: Observable<R>): Observable<R | null> {
    return this.add(label, call, false);
  }

  private add<R>(label: string, call: Observable<R>, state: boolean): Observable<R | null> {
    return new Observable<R | null>((subscriber) => {
      const task: Task = { label, call, subscriber: subscriber as Subscriber<unknown>, state };
      this.tasks.push(task);
      this.waiting.set(this.tasks.length);
      this.next();
      return () => {
        // Taken out only while it waits: one already sent finishes, as the server does it anyway.
        const at = this.tasks.indexOf(task);
        if (at >= 0) {
          this.tasks.splice(at, 1);
          this.waiting.set(this.tasks.length);
        }
      };
    });
  }

  private next(): void {
    if (this.busy() !== null) return;
    const task = this.tasks.shift();
    this.waiting.set(this.tasks.length);
    if (!task) return;
    this.busy.set(task.label);
    const done = (result: unknown) => {
      this.busy.set(null);
      task.subscriber.next(result);
      task.subscriber.complete();
      this.next();
    };
    task.call.subscribe({
      next: (result) => {
        if (task.state) this.onResult(result as T);
        done(result);
      },
      error: (error: unknown) => {
        this.onError(error);
        done(null);
      },
    });
  }
}
