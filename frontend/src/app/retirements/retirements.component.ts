import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../shared/services/api.service';
import { WalletService } from '../auth/wallet.service';
import { RetirementCertificate } from '../shared/interfaces/bond.interface';

@Component({
  selector: 'app-retirements',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page">
      <h2>Credit Retirements &amp; Net-Zero Certificates</h2>

      <section class="card">
        <h3>Retire Accrued Credits</h3>
        <form (ngSubmit)="submitRetirement()" class="form-grid">
          <label>Bond ID <input type="number" [(ngModel)]="bondId" name="bondId" min="1" required /></label>
          <label>Project ID (64-char hex or CIDv0) <input type="text" [(ngModel)]="projectId" name="projectId" required /></label>
          <label>Period Index <input type="number" [(ngModel)]="periodIndex" name="periodIndex" min="0" required /></label>
          <label>Amount <input type="number" [(ngModel)]="amount" name="amount" min="1" required /></label>
          <label>Credit Type
            <select [(ngModel)]="creditType" name="creditType">
              <option value="Carbon">Carbon</option>
              <option value="Biodiversity">Biodiversity</option>
              <option value="BlueCarbon">BlueCarbon</option>
            </select>
          </label>
          <label>Certificate Hash <input type="text" [(ngModel)]="certificateHash" name="certificateHash" required /></label>
          <button type="submit" [disabled]="submitting()">
            {{ submitting() ? 'Signing & Retiring...' : 'Retire Credits' }}
          </button>
        </form>
        @if (message()) {
          <p class="status-msg">{{ message() }}</p>
        }
        @if (error()) {
          <p class="error-msg">{{ error() }}</p>
        }
      </section>

      <section class="card">
        <h3>My Retirement Certificates (Total Retired: {{ totalRetired() }})</h3>
        @if (certificates().length === 0) {
          <p class="muted">No retirement certificates found for the connected wallet.</p>
        } @else {
          <div class="cert-list">
            @for (cert of certificates(); track cert.retirementId) {
              <div class="cert-item">
                <strong>Certificate #{{ cert.retirementId }}</strong>
                <span>Bond #{{ cert.bondId }} • {{ cert.amount }} {{ cert.creditType }} • Vintage {{ cert.vintageYear }}</span>
                <small>Hash: {{ cert.certificateHash }}</small>
              </div>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: [`
    .page { display: flex; flex-direction: column; gap: 20px; }
    .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 20px; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; align-items: end; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 0.875rem; font-weight: 500; }
    input, select { padding: 8px; border: 1px solid #d1d5db; border-radius: 6px; }
    button { padding: 10px 16px; background: #166534; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .cert-list { display: flex; flex-direction: column; gap: 10px; }
    .cert-item { display: flex; flex-direction: column; gap: 4px; padding: 12px; background: #f9fafb; border-radius: 6px; }
    .status-msg { color: #166534; margin-top: 10px; }
    .error-msg { color: #b91c1c; margin-top: 10px; }
    .muted { color: #6b7280; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RetirementsComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly wallet = inject(WalletService);

  bondId = 1;
  projectId = '';
  periodIndex = 0;
  amount = 10;
  creditType: 'Carbon' | 'Biodiversity' | 'BlueCarbon' = 'Carbon';
  certificateHash = '';

  readonly submitting = signal(false);
  readonly totalRetired = signal(0);
  readonly certificates = signal<RetirementCertificate[]>([]);
  readonly message = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    const addr = this.wallet.address();
    if (!addr) return;
    this.api.getHolderRetirements(addr).subscribe({
      next: ({ retirementIds, totalRetired }) => {
        this.totalRetired.set(totalRetired);
        retirementIds.forEach((id) => {
          this.api.getRetirementCertificate(id).subscribe({
            next: (cert) =>
              this.certificates.update((prev) =>
                prev.some((c) => c.retirementId === cert.retirementId) ? prev : [...prev, cert],
              ),
          });
        });
      },
      error: () => {},
    });
  }

  submitRetirement(): void {
    this.submitting.set(true);
    this.message.set('');
    this.error.set('');
    this.api
      .retireCredits({
        bondId: this.bondId,
        projectId: this.projectId,
        periodIndex: this.periodIndex,
        amount: this.amount,
        creditType: this.creditType,
        certificateHash: this.certificateHash,
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.message.set(`Retired ${res.amount} credits (Certificate #${res.retirementId}).`);
          this.loadHistory();
        },
        error: (err) => {
          this.submitting.set(false);
          this.error.set(err?.error?.message || err?.message || 'Retirement failed.');
        },
      });
  }
}
