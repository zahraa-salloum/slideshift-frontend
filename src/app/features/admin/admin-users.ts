import { Dialog } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { EMPTY, catchError, filter, switchMap, tap } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { AdminApi } from '../../core/data/admin.api';
import { ApiError, toApiError } from '../../core/http/api-error';
import {
  AdminUser,
  AdminUserPage,
  AdminUserUpdate,
  ModelSettings,
} from '../../core/models/admin.model';
import { Alert } from '../../shared/ui/alert/alert';
import { Avatar } from '../../shared/ui/avatar/avatar';
import { Dropdown, DropdownOption } from '../../shared/ui/dropdown/dropdown';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/dialog/confirm-dialog';
import { PromptDialog, PromptDialogData } from '../../shared/ui/dialog/prompt-dialog';
import { Meter, limitTone } from '../../shared/ui/meter/meter';
import { formatMoney } from '../../shared/utils/format';
import { AdminContext, SETTINGS_KEY } from './admin-context';
import { parseLimit } from './admin-format';

const usersKey = (month: string) => `users:${month}`;

/** Figma "Admin · Users": each lecturer's spend, limit and model, changed one at a time. */
@Component({
  selector: 'ss-admin-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Alert, Avatar, Dropdown, Meter],
  templateUrl: './admin-users.html',
  styleUrls: ['./admin-page.css', './admin-users.css'],
})
export class AdminUsers {
  private readonly api = inject(AdminApi);
  private readonly dialog = inject(Dialog);
  private readonly context = inject(AdminContext);
  private readonly auth = inject(AuthService);
  protected readonly myId = computed(() => this.auth.user()?.id ?? null);

  private readonly remembered = this.context.recall<AdminUserPage>(usersKey(this.context.month()));
  /** Null until the first list arrives: a loading shape then, not "No accounts yet". */
  protected readonly users = signal<AdminUser[] | null>(this.remembered?.items ?? null);
  protected readonly total = signal(this.remembered?.total ?? 0);
  protected readonly page = signal(1);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly busy = signal<string | null>(null);
  protected readonly models = signal<ModelSettings | null>(
    this.context.recall<ModelSettings>(SETTINGS_KEY),
  );
  protected readonly money = formatMoney;
  protected readonly roleOptions: DropdownOption[] = [
    { value: 'lecturer', label: 'Lecturer' },
    { value: 'admin', label: 'Admin', hint: 'Sees every cost, run and lecturer' },
  ];

  protected readonly defaultLabel = computed(() => {
    const m = this.models();
    return m?.models.find((o) => o.id === m.pipeline_model)?.label ?? 'default';
  });
  /** Prices are USD per million tokens, in and out, as the note under the table says. */
  protected readonly modelOptions = computed<DropdownOption[]>(() => [
    { value: '', label: `Default (${this.defaultLabel()})`, hint: 'Follows the Models page' },
    ...(this.models()?.models ?? [])
      .filter((m) => m.available)
      .map((m) => ({
        value: m.id,
        label: m.label,
        hint: this.price(m.id).replace(/^ · /, ''),
      })),
  ]);

  constructor() {
    this.api.settings().subscribe({
      next: (m) => {
        this.context.remember(SETTINGS_KEY, m);
        this.models.set(m);
      },
    });
    toObservable(this.context.month)
      .pipe(
        tap((month) => {
          this.page.set(1);
          this.error.set(null);
          const remembered = this.context.recall<AdminUserPage>(usersKey(month));
          if (remembered) {
            this.users.set(remembered.items);
            this.total.set(remembered.total);
          }
        }),
        switchMap((month) =>
          this.api.users(month, 1).pipe(
            tap((page) => this.context.remember(usersKey(month), page)),
            catchError((e: unknown) => {
              this.error.set(toApiError(e).message);
              return EMPTY;
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.users.set(page.items);
        this.total.set(page.total);
      });
  }

  protected more(): void {
    const next = this.page() + 1;
    this.api.users(this.context.month(), next).subscribe({
      next: (page) => {
        this.page.set(next);
        this.users.update((list) => [...(list ?? []), ...page.items]);
        this.total.set(page.total);
      },
      error: (e: ApiError) => this.error.set(e.message),
    });
  }

  protected share(user: AdminUser): number {
    return Number(user.limit_usd) ? Number(user.spent_usd) / Number(user.limit_usd) : 1;
  }

  protected tone(user: AdminUser): 'brand' | 'warn' | 'error' {
    return limitTone(Number(user.spent_usd), Number(user.limit_usd));
  }

  protected price(id: string): string {
    const model = this.models()?.models.find((m) => m.id === id);
    if (model?.input_price === null || model?.input_price === undefined) return '';
    return ` · $${model.input_price} / $${model.output_price}`;
  }

  protected setModel(user: AdminUser, value: string): void {
    this.save(user, { pipeline_model: value || null }, value ? 'Model changed' : 'Model reset');
  }

  protected editLimit(user: AdminUser): void {
    this.dialog
      .open<string, PromptDialogData>(PromptDialog, {
        data: {
          title: `Monthly limit for ${user.full_name}`,
          label: 'Limit in USD',
          value: Number(user.limit_usd).toFixed(2),
          maxLength: 9,
          confirmLabel: 'Save limit',
        },
        ariaLabel: 'Change monthly limit',
      })
      .closed.pipe(filter((text): text is string => text !== undefined))
      .subscribe((text) => {
        const limit = parseLimit(text);
        if (limit === null) {
          this.error.set('Enter an amount between 0.01 and 10000, like 30 or 30.50.');
          return;
        }
        this.save(user, { monthly_limit_usd: limit }, 'Limit changed');
      });
  }

  /** Lecturer to admin only, and it asks first: an admin stays an admin. */
  protected setRole(user: AdminUser, value: string): void {
    if (value !== 'admin' || user.role === 'admin') return;
    this.dialog
      .open<boolean, ConfirmDialogData>(ConfirmDialog, {
        data: {
          title: `Make ${user.full_name} an admin?`,
          message:
            'Admins see the costs, runs and settings of every lecturer, and can change limits, models and roles. This can not be undone: an admin stays an admin.',
          confirmLabel: 'Make admin',
          danger: true,
        },
        ariaLabel: 'Make admin',
      })
      .closed.pipe(filter((ok) => ok === true))
      .subscribe(() =>
        this.save(user, { role: 'admin' }, '', `${user.full_name} is now an admin.`),
      );
  }

  protected resetLimit(user: AdminUser): void {
    this.save(user, { monthly_limit_usd: null }, 'Limit reset');
  }

  private save(user: AdminUser, body: AdminUserUpdate, done: string, message?: string): void {
    this.busy.set(user.id);
    this.error.set(null);
    this.notice.set(null);
    this.api.updateUser(user.id, body).subscribe({
      next: (updated) => {
        this.users.update((list) => list?.map((u) => (u.id === updated.id ? updated : u)) ?? null);
        // The remembered list still has the old value; the next visit loads it fresh.
        this.context.remember(usersKey(this.context.month()), null);
        this.busy.set(null);
        this.notice.set(message ?? `${done} for ${updated.full_name}. New runs use it.`);
      },
      error: (e: ApiError) => {
        this.busy.set(null);
        this.error.set(e.message);
      },
    });
  }
}
