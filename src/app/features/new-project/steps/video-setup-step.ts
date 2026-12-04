import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { WizardStore } from '../wizard.store';
import { VideoOptions } from './video-options';

@Component({
  selector: 'ss-video-setup-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, VideoOptions],
  templateUrl: './video-setup-step.html',
  styleUrls: ['./step.css', './video-setup-step.css'],
})
export class VideoSetupStep {
  protected readonly store = inject(WizardStore);
  protected readonly scenes = [
    { start: 0, time: '0:00', title: 'See the triangle' },
    { start: 5, time: '0:05', title: 'Make a matching copy' },
    { start: 10, time: '0:10', title: 'Take half the rectangle' },
  ];
  protected readonly activeScene = signal(0);

  protected follow(time: number): void {
    this.activeScene.set(this.scenes.reduce((current, scene, index) => time >= scene.start ? index : current, 0));
  }

  protected seek(player: HTMLVideoElement, start: number): void {
    player.currentTime = start;
    this.follow(start);
  }
}
