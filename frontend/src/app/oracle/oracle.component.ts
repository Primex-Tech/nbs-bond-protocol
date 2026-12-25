import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../shared/services/api.service';
import { OracleProviderInfo, OracleReport } from '../shared/interfaces/bond.interface';

@Component({
  selector: 'app-oracle',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page">
      <h2>Oracle Reports &amp; Protocol Operations</h2>

      <section class="card">
        <h3>Oracle Providers</h3>
        @if (providers().length === 0) {
          <p class="muted">No registered oracle providers.</p>
        } @else {
          <div class="list">
            @for (prov of providers(); track prov.address) {
              <div class="item">
                <strong>{{ prov.name }}</strong> ({{ prov.address }})
                <span>{{ prov.active ? 'Active' : 'Inactive' }} • {{ prov.healthStatus || 'unknown' }}</span>
              </div>
            }
          </div>
        }
      </section>

      <section class="card">
        <h3>Inspect &amp; Challenge Project Reports</h3>
        <div class="inline-form">
          <input type="text" [(ngModel)]="projectId" placeholder="Project ID" />
          <button type="button" (click)="loadReports()">Load Reports</button>
        </div>
        @for (r of reports(); track r.id) {
          <div class="item">
            <div>
              <strong>Report #{{ r.id }}</strong> — {{ r.carbonSequesteredKg }} kg CO2e ({{ r.status }})
              <div class="muted">Provider: {{ r.provider }}</div>
            </div>
            <div class="inline-form">
              <input type="text" [(ngModel)]="challengeReason" placeholder="Challenge reason" />
              <button type="button" class="warn" (click)="challenge(r.id)">Challenge</button>
            </div>
          </div>
        }
      </section>

      <section class="card">
        <h3>Admin Lifecycle Operations</h3>
        <div class="ops-grid">
          <div class="op-box">
            <h4>Approve Project</h4>
            <input type="number" [(ngModel)]="adminProjectId" placeholder="Project ID" />
            <button type="button" (click)="approveProject()">Approve</button>
          </div>
          <div class="op-box">
            <h4>Distribute Coupon</h4>
            <input type="number" [(ngModel)]="adminBondId" placeholder="Bond ID" />
            <input type="number" [(ngModel)]="periodIndex" placeholder="Period" />
            <input type="number" [(ngModel)]="reportId" placeholder="Report ID" />
            <button type="button" (click)="distributeCoupon()">Distribute</button>
          </div>
          <div class="op-box">
            <h4>Mature / Sweep Bond</h4>
            <input type="number" [(ngModel)]="adminBondId" placeholder="Bond ID" />
            <input type="text" [(ngModel)]="sweepDest" placeholder="Sweep destination (optional)" />
            <div class="inline-form">
              <button type="button" (click)="matureBond()">Mature</button>
              <button type="button" (click)="sweepBond()">Sweep Dust</button>
            </div>
          </div>
        </div>
        @if (message()) { <p class="status-msg">{{ message() }}</p> }
        @if (error()) { <p class="error-msg">{{ error() }}</p> }
      </section>
    </div>
  `,
  styles: [`
    .page { display: flex; flex-direction: column; gap: 20px; }
    .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 20px; }
    .list { display: flex; flex-direction: column; gap: 8px; }
    .item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 10px; background: #f9fafb; border-radius: 6px; margin-top: 8px; }
    .inline-form { display: flex; gap: 8px; align-items: center; }
    .ops-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
    .op-box { display: flex; flex-direction: column; gap: 8px; padding: 12px; background: #f9fafb; border-radius: 8px; }
    input { padding: 8px; border: 1px solid #d1d5db; border-radius: 6px; }
    button { padding: 8px 14px; background: #1d4ed8; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; }
    button.warn { background: #b45309; }
    .status-msg { color: #166534; margin-top: 10px; }
    .error-msg { color: #b91c1c; margin-top: 10px; }
    .muted { color: #6b7280; font-size: 0.875rem; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OracleComponent implements OnInit {
  private readonly api = inject(ApiService);

  projectId = '';
  challengeReason = '';
  adminProjectId = 1;
  adminBondId = 1;
  periodIndex = 0;
  reportId = 1;
  sweepDest = '';

  readonly providers = signal<OracleProviderInfo[]>([]);
  readonly reports = signal<OracleReport[]>([]);
  readonly message = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    this.api.getOracleProviders().subscribe({ next: (p) => this.providers.set(p), error: () => {} });
  }

  loadReports(): void {
    if (!this.projectId) return;
    this.api.getOracleReports(this.projectId).subscribe({
      next: (r) => this.reports.set(r),
      error: (err) => this.error.set(err?.error?.message || 'Failed to load reports.'),
    });
  }

  challenge(reportId: number): void {
    this.api.challengeReport(reportId, this.challengeReason).subscribe({
      next: () => this.message.set(`Challenged report #${reportId}.`),
      error: (err) => this.error.set(err?.error?.message || 'Challenge failed.'),
    });
  }

  approveProject(): void {
    this.api.approveProject(this.adminProjectId).subscribe({
      next: () => this.message.set(`Approved project #${this.adminProjectId}.`),
      error: (err) => this.error.set(err?.error?.message || 'Approve failed.'),
    });
  }

  distributeCoupon(): void {
    this.api.distributeCoupon(this.adminBondId, this.periodIndex, this.reportId).subscribe({
      next: () => this.message.set(`Distributed coupon for bond #${this.adminBondId}.`),
      error: (err) => this.error.set(err?.error?.message || 'Distribution failed.'),
    });
  }

  matureBond(): void {
    this.api.matureBond(this.adminBondId).subscribe({
      next: () => this.message.set(`Matured bond #${this.adminBondId}.`),
      error: (err) => this.error.set(err?.error?.message || 'Mature failed.'),
    });
  }

  sweepBond(): void {
    this.api.sweepUndistributed(this.adminBondId, this.sweepDest || undefined).subscribe({
      next: (res) => this.message.set(`Swept ${res.amount} undistributed credits.`),
      error: (err) => this.error.set(err?.error?.message || 'Sweep failed.'),
    });
  }
}
