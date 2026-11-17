import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core';

/** [left, top, right, bottom] as shares (0 to 1) of the picture. */
export type CropBox = [number, number, number, number];

export const FULL_BOX: CropBox = [0, 0, 1, 1];
/** The least share of each side a crop keeps (the server refuses less). */
export const MIN_CROP = 0.05;

type Grip = 'move' | 'nw' | 'ne' | 'sw' | 'se';

/** `box` moved by (dx, dy) shares with `grip`, kept inside the picture and at least MIN_CROP each way. */
export function dragBox(box: CropBox, grip: Grip, dx: number, dy: number): CropBox {
  let [left, top, right, bottom] = box;
  if (grip === 'move') {
    const moveX = Math.min(Math.max(dx, -left), 1 - right);
    const moveY = Math.min(Math.max(dy, -top), 1 - bottom);
    return round([left + moveX, top + moveY, right + moveX, bottom + moveY]);
  }
  if (grip === 'nw' || grip === 'sw') left = Math.min(Math.max(0, left + dx), right - MIN_CROP);
  if (grip === 'ne' || grip === 'se') right = Math.max(Math.min(1, right + dx), left + MIN_CROP);
  if (grip === 'nw' || grip === 'ne') top = Math.min(Math.max(0, top + dy), bottom - MIN_CROP);
  if (grip === 'sw' || grip === 'se') bottom = Math.max(Math.min(1, bottom + dy), top + MIN_CROP);
  return round([left, top, right, bottom]);
}

function round(box: number[]): CropBox {
  return box.map((v) => Math.round(v * 10000) / 10000) as CropBox;
}

/**
 * A picture with a crop box over it: drag the box to move it, drag a corner to resize it. With the
 * keyboard, the arrow keys move it and Shift with the arrows makes it bigger or smaller. The part
 * outside the box is dimmed. Only the box is sent; the server cuts its own stored picture.
 */
@Component({
  selector: 'ss-crop-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="frame" #frame>
      <img [src]="src()" [alt]="alt()" draggable="false" />
      <div
        class="crop"
        [class.crop--still]="still()"
        [attr.role]="still() ? null : 'slider'"
        [attr.tabindex]="still() ? null : 0"
        [attr.aria-label]="
          still() ? null : 'Crop area. Arrow keys move it, Shift and arrow keys change its size.'
        "
        [attr.aria-valuetext]="valueText()"
        [style.left.%]="box()[0] * 100"
        [style.top.%]="box()[1] * 100"
        [style.width.%]="(box()[2] - box()[0]) * 100"
        [style.height.%]="(box()[3] - box()[1]) * 100"
        (pointerdown)="start($event, 'move')"
        (keydown)="key($event)"
      >
        @for (grip of still() ? [] : grips; track grip) {
          <span
            class="grip grip--{{ grip }}"
            aria-hidden="true"
            (pointerdown)="start($event, grip)"
          ></span>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .frame {
      position: relative;
      display: inline-block;
      max-width: 100%;
      line-height: 0;
      /* The dimming around the box stays on the picture. */
      overflow: hidden;
      user-select: none;
      touch-action: none;
    }
    img {
      display: block;
      max-width: 100%;
      /* As the plain picture in the figure editor, so cropping does not make it taller. */
      max-height: 320px;
    }
    .crop {
      position: absolute;
      box-sizing: border-box;
      border: 2px solid var(--color-brand);
      box-shadow: 0 0 0 9999px rgb(0 0 0 / 45%);
      cursor: move;
      outline: none;
    }
    .crop--still {
      pointer-events: none;
      border-style: dashed;
    }
    .crop:focus-visible {
      border-color: var(--color-focus, var(--color-brand));
      border-style: dashed;
    }
    .grip {
      position: absolute;
      width: 14px;
      height: 14px;
      background: var(--color-surface);
      border: 2px solid var(--color-brand);
      border-radius: 3px;
    }
    .grip--nw {
      left: -2px;
      top: -2px;
      cursor: nwse-resize;
    }
    .grip--ne {
      right: -2px;
      top: -2px;
      cursor: nesw-resize;
    }
    .grip--sw {
      left: -2px;
      bottom: -2px;
      cursor: nesw-resize;
    }
    .grip--se {
      right: -2px;
      bottom: -2px;
      cursor: nwse-resize;
    }
  `,
})
export class CropBoxEditor {
  readonly src = input.required<string>();
  readonly alt = input('');
  /** Only shows the crop (the part left out dimmed), with nothing to drag. */
  readonly still = input(false);
  readonly box = model<CropBox>(FULL_BOX);

  protected readonly grips: Grip[] = ['nw', 'ne', 'sw', 'se'];
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');

  protected valueText(): string {
    const [left, top, right, bottom] = this.box();
    return `${Math.round((right - left) * 100)}% wide, ${Math.round((bottom - top) * 100)}% tall`;
  }

  protected start(event: PointerEvent, grip: Grip): void {
    event.preventDefault();
    event.stopPropagation();
    const frame = this.frame().nativeElement.getBoundingClientRect();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);
    const from = this.box();
    const x0 = event.clientX;
    const y0 = event.clientY;
    const move = (e: PointerEvent): void => {
      this.box.set(
        dragBox(from, grip, (e.clientX - x0) / frame.width, (e.clientY - y0) / frame.height),
      );
    };
    const stop = (): void => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', stop);
      target.removeEventListener('pointercancel', stop);
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', stop);
    target.addEventListener('pointercancel', stop);
  }

  protected key(event: KeyboardEvent): void {
    const step = 0.02;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = moves[event.key];
    if (!delta) return;
    event.preventDefault();
    // Shift changes the size from the bottom right corner; the arrows alone move the box.
    this.box.set(dragBox(this.box(), event.shiftKey ? 'se' : 'move', delta[0], delta[1]));
  }
}
