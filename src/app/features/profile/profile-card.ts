import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { AuthService } from '../../core/auth/auth.service';
import { AccountApi } from '../../core/data/account.api';
import { ProfilePhoto } from '../../core/data/profile-photo.store';
import { ApiError } from '../../core/http/api-error';
import { errorFor } from '../../shared/forms/validators';
import { Alert } from '../../shared/ui/alert/alert';
import { Avatar } from '../../shared/ui/avatar/avatar';
import { Button } from '../../shared/ui/button/button';
import { TextField } from '../../shared/ui/text-field/text-field';

const MAX_PHOTO = 2 * 1024 * 1024;
const PHOTO_TYPES = ['image/png', 'image/jpeg'];

/** Figma "Profile and settings", Profile card: photo, name, email, university, department. */
@Component({
  selector: 'ss-profile-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Alert, Avatar, Button, TextField],
  template: `
    @if (auth.user(); as user) {
      <h2 class="text-h1">Profile</h2>
      <p class="intro">How you appear in SlideShift.</p>

      <div class="photo">
        <ss-avatar [name]="user.full_name" [size]="64" [src]="photo.url()" />
        <div class="photo__text">
          <p class="strong">Profile photo</p>
          <p class="muted">
            {{
              user.has_photo
                ? 'Shown in the top bar and the account menu.'
                : 'Your initials are shown when there is no photo.'
            }}
          </p>
        </div>
        <div class="photo__actions">
          @if (user.has_photo) {
            <button
              ssButton
              variant="ghost"
              size="sm"
              type="button"
              [disabled]="photoBusy()"
              (click)="removePhoto()"
            >
              Remove
            </button>
          }
          <button
            ssButton
            size="sm"
            type="button"
            [disabled]="photoBusy()"
            (click)="picker.click()"
          >
            {{ user.has_photo ? 'Change photo' : 'Upload photo' }}
          </button>
          <input
            #picker
            class="sr-only"
            type="file"
            accept="image/png,image/jpeg"
            tabindex="-1"
            aria-hidden="true"
            (change)="pickPhoto($event)"
          />
        </div>
      </div>
      @if (photoError(); as message) {
        <ss-alert tone="error">{{ message }}</ss-alert>
      }

      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <div class="grid">
          <ss-text-field
            label="Full name"
            formControlName="full_name"
            autocomplete="name"
            [maxlength]="120"
            [required]="true"
            [error]="errorFor(form.controls.full_name, 'Full name')"
          />
          <ss-text-field
            label="Email"
            type="email"
            formControlName="email"
            hint="Used to sign in. Ask an admin to change it."
          />
          <ss-text-field
            label="University"
            formControlName="university"
            autocomplete="organization"
            [maxlength]="120"
            [error]="errorFor(form.controls.university, 'University')"
          />
          <ss-text-field
            label="Department"
            formControlName="department"
            [maxlength]="120"
            [error]="errorFor(form.controls.department, 'Department')"
          />
        </div>
        @if (error(); as message) {
          <ss-alert tone="error">{{ message }}</ss-alert>
        }
        <div class="actions">
          <p class="muted" role="status">{{ saved() ? 'Profile saved.' : '' }}</p>
          <button ssButton variant="primary" type="submit" [disabled]="pending()">
            Save profile
          </button>
        </div>
      </form>
    }
  `,
  styleUrl: './profile-card.css',
})
export class ProfileCard {
  protected readonly auth = inject(AuthService);
  protected readonly photo = inject(ProfilePhoto);
  private readonly api = inject(AccountApi);

  protected readonly errorFor = errorFor;
  protected readonly pending = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly photoBusy = signal(false);
  protected readonly photoError = signal<string | null>(null);

  private readonly user = this.auth.user();
  protected readonly form = inject(NonNullableFormBuilder).group({
    full_name: [
      this.user?.full_name ?? '',
      [Validators.required, Validators.maxLength(120), Validators.pattern(/\S/)],
    ],
    // Shown, never sent: the email can only be changed by an admin.
    email: [{ value: this.user?.email ?? '', disabled: true }],
    university: [this.user?.university ?? '', [Validators.maxLength(120)]],
    department: [this.user?.department ?? '', [Validators.maxLength(120)]],
  });

  protected save(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.pending()) return;
    const value = this.form.getRawValue();
    this.pending.set(true);
    this.saved.set(false);
    this.error.set(null);
    this.api
      .updateProfile({
        full_name: value.full_name.trim(),
        university: value.university.trim(),
        department: value.department.trim(),
      })
      .subscribe({
        next: (user) => {
          this.auth.setUser(user);
          this.form.reset({
            full_name: user.full_name,
            email: user.email,
            university: user.university,
            department: user.department,
          });
          this.pending.set(false);
          this.saved.set(true);
        },
        error: (e: ApiError) => {
          this.pending.set(false);
          this.error.set(e.message);
        },
      });
  }

  protected pickPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // picking the same file again still fires change
    if (!file) return;
    this.photoError.set(null);
    // The server checks again and draws the picture anew; this only saves a wasted upload.
    if (!PHOTO_TYPES.includes(file.type)) {
      this.photoError.set('Choose a PNG or JPEG photo.');
      return;
    }
    if (file.size > MAX_PHOTO) {
      this.photoError.set('The photo is larger than 2 MB.');
      return;
    }
    this.photoBusy.set(true);
    this.api.uploadPhoto(file).subscribe({
      next: (user) => {
        this.auth.setUser(user);
        this.photo.refresh();
        this.photoBusy.set(false);
      },
      error: (e: ApiError) => {
        this.photoBusy.set(false);
        this.photoError.set(e.message);
      },
    });
  }

  protected removePhoto(): void {
    this.photoBusy.set(true);
    this.photoError.set(null);
    this.api.removePhoto().subscribe({
      next: (user) => {
        this.auth.setUser(user);
        this.photoBusy.set(false);
      },
      error: (e: ApiError) => {
        this.photoBusy.set(false);
        this.photoError.set(e.message);
      },
    });
  }
}
