import { CdkTrapFocus } from '@angular/cdk/a11y';
import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

import { AcademicReviewData, AcademicReviewItem, EditorApi } from '../../core/data/editor.api';
import { toApiError } from '../../core/http/api-error';

const LEVEL_LABEL: Record<string, string> = {
  source_only: 'Only your file',
  smart_academic: 'Your file and outside sources',
  deep_scientific: 'Your file and outside sources, in depth',
};

/** What each result means, in plain words (2 December 2026). */
const STATUS_LABEL: Record<string, string> = {
  source_supported: 'in your file',
  externally_supported: 'confirmed by an outside source',
  potential_error: 'possible error',
  outdated: 'outdated',
  unclear: 'unclear',
  unverified: 'not found in your file',
  source_figure: 'describes a figure from your file',
  ai_explanation: 'AI explanation, read before teaching',
  figure_checked: 'picture checked',
};

@Component({
  selector: 'ss-academic-review-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, CdkTrapFocus],
  styles: `
    .ar-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.35);
      z-index: 60;
      display: flex;
      justify-content: flex-end;
    }
    .ar-dismiss {
      position: absolute;
      inset: 0;
      border: 0;
      background: transparent;
    }
    .ar-drawer {
      position: relative;
      width: min(680px, 96vw);
      height: 100vh;
      background: #fff;
      box-shadow: -8px 0 32px rgba(15, 23, 42, 0.18);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .ar-head {
      padding: 16px 20px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .ar-head h2 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 700;
      color: #0f172a;
    }
    .ar-head-actions {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .ar-tabs {
      display: flex;
      gap: 6px;
      padding: 10px 20px 0;
      border-bottom: 1px solid #e2e8f0;
      background: #f8fafc;
    }
    .ar-tab {
      padding: 8px 14px;
      border: 0;
      background: transparent;
      font-weight: 600;
      font-size: 0.85rem;
      color: #475569;
      border-bottom: 2px solid transparent;
      cursor: pointer;
    }
    .ar-tab.on {
      color: #0b6e85;
      border-bottom-color: #0b6e85;
    }
    .ar-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .ar-summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
      gap: 8px;
    }
    .ar-stat {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 9px 11px;
    }
    .ar-stat strong {
      display: block;
      font-size: 1.15rem;
      color: #0f172a;
    }
    .ar-stat span {
      font-size: 0.74rem;
      color: #475569;
    }
    .ar-stat.danger {
      background: #fef2f2;
      border-color: #fecaca;
    }
    .ar-stat.danger strong {
      color: #b91c1c;
    }
    .ar-stat.ok {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }
    .ar-stat.ok strong {
      color: #15803d;
    }
    .ar-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .ar-filters select {
      padding: 6px 9px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.8rem;
      background: #fff;
    }
    .ar-banner {
      font-size: 0.8rem;
      padding: 8px 12px;
      border-radius: 8px;
      background: #f0f9ff;
      border: 1px solid #bae6fd;
      color: #0369a1;
    }
    .ar-banner.warn {
      background: #fffbeb;
      border-color: #fde68a;
      color: #92400e;
    }
    .ar-card {
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px;
      background: #fff;
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .ar-card.critical {
      border-left: 4px solid #dc2626;
    }
    .ar-card.warning {
      border-left: 4px solid #d97706;
    }
    .ar-card.info {
      border-left: 4px solid #0b6e85;
    }
    .ar-card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .ar-badges {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    .ar-pill {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: #e2e8f0;
      color: #334155;
    }
    .ar-pill.critical {
      background: #fee2e2;
      color: #b91c1c;
    }
    .ar-pill.warning {
      background: #fef3c7;
      color: #92400e;
    }
    .ar-pill.accepted {
      background: #dcfce7;
      color: #166534;
    }
    .ar-pill.rejected {
      background: #f1f5f9;
      color: #64748b;
    }
    .ar-box {
      font-size: 0.84rem;
      padding: 8px 10px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .ar-box.proposed {
      background: #f0fdf4;
      border-color: #bbf7d0;
    }
    .ar-box-title {
      display: block;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 3px;
    }
    .ar-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ar-btn {
      padding: 5px 10px;
      border-radius: 7px;
      border: 1px solid #cbd5e1;
      background: #fff;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
      color: #0f172a;
    }
    .ar-btn:hover:not(:disabled) {
      background: #f1f5f9;
    }
    .ar-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .ar-btn.primary {
      background: #0b6e85;
      color: #fff;
      border-color: #0b6e85;
    }
    .ar-btn.primary:hover:not(:disabled) {
      background: #09586b;
    }
    .ar-btn.danger {
      color: #b91c1c;
      border-color: #fecaca;
    }
    .ar-edit-area {
      width: 100%;
      min-height: 60px;
      padding: 8px;
      border: 1px solid #94a3b8;
      border-radius: 8px;
      font-size: 0.84rem;
      font-family: inherit;
    }
    .ar-refs {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-top: 6px;
    }
    .ar-ref {
      font-size: 0.78rem;
      padding: 6px 8px;
      border-radius: 6px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }
    .ar-ref a {
      color: #0b6e85;
      font-weight: 600;
      text-decoration: none;
    }
    .ar-ref a:hover {
      text-decoration: underline;
    }
    .ar-rev {
      padding: 10px 12px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      font-size: 0.82rem;
      display: flex;
      justify-content: space-between;
      gap: 10px;
    }
  `,
  template: `
    <div class="ar-backdrop">
      <button
        type="button"
        class="ar-dismiss"
        tabindex="-1"
        aria-label="Dismiss academic review backdrop"
        (click)="dismissed.emit()"
      ></button>
      <aside
        class="ar-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Academic Review Center"
        tabindex="-1"
        cdkTrapFocus
        [cdkTrapFocusAutoCapture]="true"
        (keydown.escape)="dismissed.emit()"
      >
        <header class="ar-head">
          <div>
            <h2>{{ initialSlide() === null ? 'Academic Review' : 'Sources for this slide' }}</h2>
            @if (data(); as d) {
              <span style="font-size: 0.78rem; color: #64748b;">
                {{ levelLabel(d) }} ·
                @if (sourceOnly()) {
                  No outside checks: everything is compared with your file only
                } @else {
                  Outside sources searched {{ d.external_queries_executed }}
                  {{ d.external_queries_executed === 1 ? 'time' : 'times' }}
                }
              </span>
            }
          </div>
          <div class="ar-head-actions">
            <button
              type="button"
              class="ar-btn"
              [disabled]="!data()?.can_undo || busy()"
              (click)="decide('_global', 'undo')"
            >
              Undo
            </button>
            <button
              type="button"
              class="ar-btn"
              [disabled]="!data()?.can_redo || busy()"
              (click)="decide('_global', 'redo')"
            >
              Redo
            </button>
            <button type="button" class="ar-btn" (click)="downloadReport()">Report (.md)</button>
            <button
              type="button"
              class="ar-btn"
              aria-label="Close Academic Review Center"
              cdkFocusInitial
              (click)="dismissed.emit()"
            >
              ✕
            </button>
          </div>
        </header>

        <nav class="ar-tabs">
          <button
            type="button"
            class="ar-tab"
            [class.on]="tab() === 'review'"
            (click)="tab.set('review')"
          >
            Claims &amp; Equations ({{ data()?.items?.length ?? 0 }})
          </button>
          <button
            type="button"
            class="ar-tab"
            [class.on]="tab() === 'revisions'"
            (click)="tab.set('revisions')"
          >
            Revision History ({{ data()?.revisions?.length ?? 0 }})
          </button>
        </nav>

        <div class="ar-body">
          @if (actionError(); as message) {
            <p class="ar-banner warn" role="alert">{{ message }}</p>
          }
          @if (loading()) {
            <p style="color:#475569; font-size:0.88rem;">
              Loading persisted academic verification records…
            </p>
          } @else if (error()) {
            <div class="ar-banner warn">{{ error() }}</div>
          } @else if (data(); as d) {
            @if (tab() === 'review') {
              <!-- Summary Metrics (100% calculated from persisted records) -->
              <section class="ar-summary" aria-label="Verification Summary">
                <div class="ar-stat ok">
                  <strong>{{ d.summary.source_supported_claims }}</strong
                  ><span>In your file</span>
                </div>
                <div class="ar-stat ok">
                  <strong
                    >{{ d.summary.scientifically_verified_equations }} /
                    {{ d.summary.equations_evaluated }}</strong
                  ><span>Equations from your file</span>
                </div>
                <div class="ar-stat ok">
                  <strong
                    >{{ d.summary.figures_from_source ?? 0 }} /
                    {{ d.summary.figures_listed ?? 0 }}</strong
                  ><span>Figures from your file</span>
                </div>
                <div class="ar-stat">
                  <strong>{{ d.summary.ai_explanations ?? 0 }}</strong
                  ><span>AI explanations to read</span>
                </div>
                <div class="ar-stat">
                  <strong>{{ d.summary.unverified_claims }}</strong
                  ><span>Not found in your file</span>
                </div>
                @if (!sourceOnly()) {
                  <div class="ar-stat ok">
                    <strong>{{ d.summary.externally_supported_claims }}</strong
                    ><span>Confirmed by outside sources</span>
                  </div>
                  <div class="ar-stat">
                    <strong>{{ d.summary.outdated_information }}</strong
                    ><span>Outdated</span>
                  </div>
                }
                <div class="ar-stat" [class.danger]="d.summary.potential_scientific_errors > 0">
                  <strong>{{ d.summary.potential_scientific_errors }}</strong
                  ><span>Possible errors</span>
                </div>
                <div class="ar-stat" [class.danger]="d.summary.pending_user_decisions > 0">
                  <strong>{{ d.summary.pending_user_decisions }}</strong
                  ><span>Waiting for you</span>
                </div>
              </section>

              @if (d.summary.unresolved_critical_issues > 0) {
                <div class="ar-banner warn">
                  <strong
                    >{{ d.summary.unresolved_critical_issues }} unresolved critical issue(s)</strong
                  >
                  require your decision before this presentation can be considered scientifically
                  verified.
                </div>
              } @else if (sourceOnly()) {
                <div class="ar-banner">
                  Only your file: no outside checks, searches or references. Each line is compared
                  with your file, and equations are checked by math only.
                </div>
              }

              <!-- Filters -->
              <div class="ar-filters">
                <select
                  aria-label="Filter by slide"
                  [value]="slideFilter()"
                  (change)="selectedSlideFilter.set($any($event.target).value)"
                >
                  <option value="all">All slides</option>
                  @for (s of slideNumbers(); track s) {
                    <option [value]="s">Slide {{ s }}</option>
                  }
                </select>
                <select
                  aria-label="Filter by severity"
                  [value]="severityFilter()"
                  (change)="severityFilter.set($any($event.target).value)"
                >
                  <option value="all">All severities</option>
                  <option value="critical">Critical</option>
                  <option value="warning">Warning</option>
                  <option value="info">Verified / Info</option>
                </select>
                <select
                  aria-label="Filter by type"
                  [value]="typeFilter()"
                  (change)="typeFilter.set($any($event.target).value)"
                >
                  <option value="all">All types</option>
                  <option value="equation">Equations</option>
                  <option value="claim">Scientific Claims</option>
                  <option value="constant_unit">Constants &amp; Units</option>
                  <option value="outdated">Outdated Info</option>
                  <option value="figure">Figures</option>
                </select>
                <select
                  aria-label="Filter by approval"
                  [value]="approvalFilter()"
                  (change)="selectedApprovalFilter.set($any($event.target).value)"
                >
                  <option value="all">All decisions</option>
                  <option value="pending">Pending</option>
                  <option value="accepted">Accepted</option>
                  <option value="rejected">Rejected / Kept</option>
                </select>
              </div>

              @if (showOriginalPage()) {
                <p>
                  <a [href]="originalPageUrl()" target="_blank" rel="noopener noreferrer"
                    >Open original page</a
                  >
                </p>
              }
              @if (!filteredItems().length) {
                <p style="color:#64748b; font-size:0.86rem;">
                  {{
                    approvalFilter() === 'pending'
                      ? 'No matching items require a decision.'
                      : 'No evidence was recorded for this selection.'
                  }}
                </p>
              }

              @for (item of filteredItems(); track item.id) {
                <article
                  class="ar-card"
                  [class.critical]="item.severity === 'critical'"
                  [class.warning]="item.severity === 'warning'"
                  [class.info]="item.severity === 'info'"
                >
                  <div class="ar-card-top">
                    <div class="ar-badges">
                      <button type="button" class="ar-btn" (click)="navigateSlide.emit(item.slide)">
                        Slide {{ item.slide }} (p.{{ item.source_page }})
                      </button>
                      <span
                        class="ar-pill"
                        [class.critical]="item.severity === 'critical'"
                        [class.warning]="item.severity === 'warning'"
                      >
                        {{ item.item_type.replace('_', ' ') }} ·
                        {{ statusLabel(item.verification_status) }}
                      </span>
                      @if (item.approval_status !== 'not_needed') {
                        <span
                          class="ar-pill"
                          [class.accepted]="
                            item.approval_status === 'accepted' || item.approval_status === 'edited'
                          "
                          [class.rejected]="
                            item.approval_status === 'rejected' ||
                            item.approval_status === 'kept_original'
                          "
                        >
                          {{ item.approval_status.replace('_', ' ') }}
                        </span>
                      }
                    </div>
                  </div>

                  <div class="ar-box">
                    <span class="ar-box-title">Slide text</span>
                    @if (item.original_html_eq) {
                      <div [innerHTML]="safeHtml(item.original_html_eq)"></div>
                    } @else {
                      <div>{{ item.original_source }}</div>
                    }
                  </div>

                  @if (item.proposed_correction) {
                    <div class="ar-box proposed">
                      <span class="ar-box-title">Proposed Correction</span>
                      @if (item.proposed_html_eq) {
                        <div [innerHTML]="safeHtml(item.proposed_html_eq)"></div>
                      } @else {
                        <div>{{ item.proposed_correction }}</div>
                      }
                    </div>
                  }

                  <div style="font-size:0.82rem; color:#334155;">
                    <strong>Reason:</strong> {{ item.reason }}
                  </div>

                  @if (item.source_evidence; as evidence) {
                    <div class="ar-box">
                      <span class="ar-box-title">Uploaded PDF, page {{ evidence.page }}</span>
                      <div>{{ evidence.quote }}</div>
                    </div>
                  }

                  @if (editingId() === item.id) {
                    <div>
                      <textarea
                        class="ar-edit-area"
                        [value]="editDraft()"
                        (input)="editDraft.set($any($event.target).value)"
                      ></textarea>
                      <div class="ar-actions" style="margin-top:6px;">
                        <button
                          type="button"
                          class="ar-btn primary"
                          [disabled]="busy()"
                          (click)="saveEdit(item)"
                        >
                          Save edited correction
                        </button>
                        <button type="button" class="ar-btn" (click)="editingId.set(null)">
                          Cancel
                        </button>
                      </div>
                    </div>
                  }

                  <div class="ar-actions">
                    @if (item.approval_status === 'pending' && !item.proposed_correction) {
                      <button
                        type="button"
                        class="ar-btn"
                        [disabled]="busy()"
                        (click)="decide(item.id, 'acknowledge')"
                      >
                        Keep as shown
                      </button>
                      @if (item.item_type === 'claim') {
                        <button
                          type="button"
                          class="ar-btn"
                          [disabled]="busy()"
                          (click)="startEdit(item)"
                        >
                          Edit claim
                        </button>
                      }
                    }
                    @if (item.proposed_correction && item.approval_status !== 'accepted') {
                      <button
                        type="button"
                        class="ar-btn primary"
                        [disabled]="busy()"
                        (click)="decide(item.id, 'accept')"
                      >
                        Accept correction
                      </button>
                    }
                    @if (item.proposed_correction && item.approval_status !== 'rejected') {
                      <button
                        type="button"
                        class="ar-btn danger"
                        [disabled]="busy()"
                        (click)="decide(item.id, 'reject')"
                      >
                        Reject
                      </button>
                    }
                    @if (item.proposed_correction) {
                      <button
                        type="button"
                        class="ar-btn"
                        [disabled]="busy()"
                        (click)="decide(item.id, 'keep_original')"
                      >
                        Keep original
                      </button>
                      <button
                        type="button"
                        class="ar-btn"
                        [disabled]="busy()"
                        (click)="startEdit(item)"
                      >
                        Edit
                      </button>
                    }
                    @if (
                      item.proposed_correction &&
                      (item.approval_status === 'accepted' || item.approval_status === 'edited')
                    ) {
                      <button
                        type="button"
                        class="ar-btn"
                        [disabled]="busy()"
                        (click)="decide(item.id, 'restore')"
                      >
                        Restore original
                      </button>
                    }
                    @if (canSearch() && item.item_type !== 'figure' && !item.source_evidence) {
                      <button
                        type="button"
                        class="ar-btn"
                        [disabled]="busy()"
                        title="Search scholarly indexes using the claim text"
                        (click)="reverify(item.id)"
                      >
                        Find outside evidence
                      </button>
                    }
                  </div>

                  <details
                    [hidden]="
                      item.item_type === 'figure' || (sourceOnly() && item.item_type !== 'equation')
                    "
                    [open]="item.references.length > 0 && initialSlide() !== null"
                  >
                    <summary
                      style="cursor:pointer; font-size:0.78rem; font-weight:600; color:#475569;"
                    >
                      Evidence, Math &amp; Dimensional Details ({{ item.references.length }} ref{{
                        item.references.length === 1 ? '' : 's'
                      }})
                    </summary>
                    <div
                      style="font-size:0.78rem; color:#334155; margin-top:6px; display:flex; flex-direction:column; gap:4px;"
                    >
                      <div>
                        @if (item.math_verification?.reason; as mathReason) {
                          <div><strong>Equation check:</strong> {{ mathReason }}</div>
                        }
                        <strong>Dimensional check:</strong>
                        {{ item.dimensional_verification?.detail || 'N/A' }}
                      </div>
                      <div>
                        <strong>Scientific check:</strong>
                        {{ item.scientific_verification?.detail || 'N/A' }}
                      </div>
                      @if (item.assumptions?.length) {
                        <div>
                          <strong>Assumptions:</strong> {{ (item.assumptions ?? []).join('; ') }}
                        </div>
                      }
                      @if (item.limitations?.length) {
                        <div>
                          <strong>Limitations:</strong> {{ (item.limitations ?? []).join('; ') }}
                        </div>
                      }
                      @if (item.references.length) {
                        <div class="ar-refs">
                          @for (ref of item.references; track ref.url) {
                            <div class="ar-ref">
                              <a [href]="ref.url" target="_blank" rel="noopener noreferrer">{{
                                ref.title
                              }}</a>
                              <div>
                                {{ ref.authors }} ({{ ref.year || 'n.d.' }}) · {{ ref.source }}
                              </div>
                              @if (ref.quote) {
                                <div>
                                  <strong>{{
                                    ref.stance === 'supports'
                                      ? 'Supports this claim'
                                      : 'Contradictory evidence'
                                  }}</strong>
                                </div>
                                <div>{{ ref.quote }}</div>
                              } @else {
                                <div style="color:#64748b;">
                                  Related reference. {{ ref.snippet }}
                                </div>
                              }
                            </div>
                          }
                        </div>
                      }
                    </div>
                  </details>
                </article>
              }
            } @else {
              @for (rev of d.revisions; track rev.id) {
                <div class="ar-rev">
                  <div>
                    <strong>{{ rev.label }}</strong>
                    <div style="color:#64748b; font-size:0.76rem;">
                      {{ rev.version_kind.replace('_', ' ') }} · {{ rev.detail }}
                    </div>
                  </div>
                  <span style="color:#64748b; font-size:0.74rem; white-space:nowrap;">{{
                    rev.timestamp | date: 'short'
                  }}</span>
                </div>
              }
            }
          }
        </div>
      </aside>
    </div>
  `,
})
export class AcademicReviewPanel {
  readonly projectId = input.required<string>();
  readonly data = input<AcademicReviewData | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly initialSlide = input<number | null>(null);
  readonly originalPageUrl = input('');
  readonly prioritizeDecisions = input(false);

  readonly dismissed = output<void>();
  readonly navigateSlide = output<number>();
  readonly updated = output<AcademicReviewData>();

  private readonly api = inject(EditorApi);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly tab = signal<'review' | 'revisions'>('review');
  protected readonly busy = signal(false);
  protected readonly actionError = signal<string | null>(null);
  /** Source only: nothing beyond the file was used, so no outside counters or references are shown. */
  protected readonly sourceOnly = computed(
    () => this.data()?.config?.['verification_level'] === 'source_only',
  );
  protected readonly canSearch = computed(() => {
    const config = this.data()?.config;
    return (
      config?.['verification_level'] !== 'source_only' &&
      (config?.['external_evidence_retrieval'] === true ||
        config?.['manual_evidence_retrieval'] === true)
    );
  });
  protected readonly selectedSlideFilter = signal<string | null>(null);
  protected readonly slideFilter = computed(
    () => this.selectedSlideFilter() ?? String(this.initialSlide() ?? 'all'),
  );
  protected readonly severityFilter = signal<string>('all');
  protected readonly typeFilter = signal<string>('all');
  protected readonly selectedApprovalFilter = signal<string | null>(null);
  protected readonly approvalFilter = computed(
    () =>
      this.selectedApprovalFilter() ??
      (this.prioritizeDecisions() && this.initialSlide() === null ? 'pending' : 'all'),
  );
  protected readonly showOriginalPage = computed(
    () =>
      this.initialSlide() !== null &&
      this.slideFilter() === String(this.initialSlide()) &&
      !!this.originalPageUrl(),
  );
  protected readonly editingId = signal<string | null>(null);
  protected readonly editDraft = signal<string>('');

  protected readonly slideNumbers = computed(() => {
    const items = this.data()?.items ?? [];
    const slide = this.initialSlide();
    return [...new Set([...items.map((i) => i.slide), ...(slide === null ? [] : [slide])])].sort(
      (a, b) => a - b,
    );
  });

  protected readonly filteredItems = computed(() => {
    const items = this.data()?.items ?? [];
    const sf = this.slideFilter();
    const sev = this.severityFilter();
    const tf = this.typeFilter();
    const af = this.approvalFilter();
    const priority = { critical: 0, warning: 1, info: 2 };
    return items
      .filter((i) => {
        if (sf !== 'all' && String(i.slide) !== sf) return false;
        if (sev !== 'all' && i.severity !== sev) return false;
        if (tf !== 'all' && i.item_type !== tf) return false;
        if (af === 'pending' && i.approval_status !== 'pending') return false;
        if (af === 'accepted' && i.approval_status !== 'accepted' && i.approval_status !== 'edited')
          return false;
        if (
          af === 'rejected' &&
          i.approval_status !== 'rejected' &&
          i.approval_status !== 'kept_original'
        )
          return false;
        return true;
      })
      .sort((a, b) => priority[a.severity] - priority[b.severity]);
  });

  protected safeHtml(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  protected levelLabel(d: AcademicReviewData): string {
    const raw = d.config?.['verification_level'];
    return LEVEL_LABEL[typeof raw === 'string' ? raw : ''] ?? 'Your file and outside sources';
  }

  protected statusLabel(status: string): string {
    return STATUS_LABEL[status] ?? status.replace(/_/g, ' ');
  }

  protected startEdit(item: AcademicReviewItem): void {
    this.editingId.set(item.id);
    this.editDraft.set(item.proposed_correction || item.current_generated || item.original_source);
  }

  protected saveEdit(item: AcademicReviewItem): void {
    const text = this.editDraft().trim();
    if (!text) return;
    this.editingId.set(null);
    this.decide(item.id, 'edit', text);
  }

  protected decide(
    itemId: string,
    action:
      'accept' | 'acknowledge' | 'reject' | 'keep_original' | 'edit' | 'restore' | 'undo' | 'redo',
    editedText?: string,
  ): void {
    this.actionError.set(null);
    this.busy.set(true);
    this.api.decideAcademicItem(this.projectId(), itemId, action, editedText).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.updated.emit(res);
      },
      error: (error) => {
        this.busy.set(false);
        this.actionError.set(toApiError(error).message);
      },
    });
  }

  protected reverify(itemId: string): void {
    this.actionError.set(null);
    this.busy.set(true);
    this.api.reverifyAcademicItem(this.projectId(), itemId).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.updated.emit(res);
      },
      error: (error) => {
        this.busy.set(false);
        this.actionError.set(toApiError(error).message);
      },
    });
  }

  protected downloadReport(): void {
    this.api.downloadAcademicReport(this.projectId()).subscribe((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `academic_verification_report_${this.projectId().slice(0, 8)}.md`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }
}
