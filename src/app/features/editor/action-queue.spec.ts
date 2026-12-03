import { Subject, throwError } from 'rxjs';

import { ActionQueue } from './action-queue';

describe('ActionQueue (row 257)', () => {
  it('keeps a choice made while another runs, and does them one by one in order', () => {
    const states: string[] = [];
    const queue = new ActionQueue<string>(
      (s) => states.push(s),
      () => undefined,
    );
    const first = new Subject<string>();
    const second = new Subject<string>();
    let secondSent = false;
    const answers: (string | null)[] = [];
    queue.run('Resizing the picture', first).subscribe((a) => answers.push(a));
    queue
      .run('Moving the picture', new Subject<string>().pipe()) // replaced below by a tracked call
      .subscribe()
      .unsubscribe(); // a waiting action taken back is dropped
    queue
      .run('Moving the picture', {
        subscribe: (o: Parameters<typeof second.subscribe>[0]) => {
          secondSent = true;
          return second.subscribe(o);
        },
      } as unknown as Subject<string>)
      .subscribe((a) => answers.push(a));
    expect(queue.busy()).toBe('Resizing the picture');
    expect(queue.waiting()).toBe(1);
    expect(secondSent).toBe(false); // not sent until the first is done
    first.next('after size');
    first.complete();
    expect(secondSent).toBe(true);
    expect(queue.busy()).toBe('Moving the picture');
    expect(queue.waiting()).toBe(0);
    second.next('after size and place');
    second.complete();
    expect(states).toEqual(['after size', 'after size and place']);
    expect(answers).toEqual(['after size', 'after size and place']);
    expect(queue.busy()).toBeNull();
  });

  it('goes on after a failed action, and other calls wait in the same line', () => {
    const errors: unknown[] = [];
    const states: string[] = [];
    const queue = new ActionQueue<string>(
      (s) => states.push(s),
      (e) => errors.push(e),
    );
    const download = new Subject<Blob>();
    const got: unknown[] = [];
    queue
      .run(
        'Cropping',
        throwError(() => new Error('refused')),
      )
      .subscribe((a) => got.push(a));
    queue.other('Preparing the download', download).subscribe((b) => got.push(b));
    expect(errors.length).toBe(1);
    expect(queue.busy()).toBe('Preparing the download');
    const blob = new Blob(['x']);
    download.next(blob);
    download.complete();
    expect(got).toEqual([null, blob]);
    expect(states).toEqual([]); // a download is not the editor state
  });
});
