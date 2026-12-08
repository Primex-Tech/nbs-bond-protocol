import { Component, ChangeDetectionStrategy, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../shared/services/api.service';
import { GovernanceConfig, GovernanceProposal } from '../shared/interfaces/bond.interface';

@Component({
  selector: 'app-governance',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page">
      <h2>Protocol Governance (Multisig &amp; Timelock)</h2>

      @if (config(); as cfg) {
        <section class="card summary">
          <span><strong>Threshold:</strong> {{ cfg.threshold }} / {{ cfg.signers.length }}</span>
          <span><strong>Timelock:</strong> {{ cfg.timelockSeconds }}s</span>
          <span><strong>Total Proposals:</strong> {{ cfg.proposalCount }}</span>
        </section>
      }

      <section class="card">
        <h3>Create Proposal</h3>
        <form (ngSubmit)="submitProposal()" class="form-grid">
          <label>Target Contract <input type="text" [(ngModel)]="target" name="target" placeholder="C..." required /></label>
          <label>Method <input type="text" [(ngModel)]="method" name="method" placeholder="mature_bond" required /></label>
          <label>Description <input type="text" [(ngModel)]="description" name="description" placeholder="mature_b1" required /></label>
          <button type="submit" [disabled]="busy()">Submit Proposal</button>
        </form>
        @if (message()) { <p class="status-msg">{{ message() }}</p> }
        @if (error()) { <p class="error-msg">{{ error() }}</p> }
      </section>

      <section class="card">
        <h3>Proposals</h3>
        @if (proposals().length === 0) {
          <p class="muted">No proposals found.</p>
        } @else {
          <div class="list">
            @for (p of proposals(); track p.id) {
              <div class="item">
                <div>
                  <strong>#{{ p.id }} {{ p.method }}</strong> ({{ p.status }})
                  <div class="muted">{{ p.description }} • Approvals: {{ p.approvalCount }} • Vetoes: {{ p.vetoCount }}</div>
                </div>
                <div class="actions">
                  <button type="button" (click)="vote(p.id, 'approve')" [disabled]="busy()">Approve</button>
                  <button type="button" class="veto" (click)="vote(p.id, 'veto')" [disabled]="busy()">Veto</button>
                  @if (p.status === 'Queued') {
                    <button type="button" class="exec" (click)="execute(p.id)" [disabled]="busy()">Execute</button>
                  }
                </div>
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
    .summary { display: flex; gap: 24px; flex-wrap: wrap; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; align-items: end; }
    label { display: flex; flex-direction: column; gap: 4px; font-size: 0.875rem; font-weight: 500; }
    input { padding: 8px; border: 1px solid #d1d5db; border-radius: 6px; }
    button { padding: 8px 14px; background: #1d4ed8; color: #fff; border: none; border-radius: 6px; cursor: pointer; font-weight: 600; }
    button.veto { background: #b91c1c; }
    button.exec { background: #166534; }
    .list { display: flex; flex-direction: column; gap: 10px; }
    .item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px; background: #f9fafb; border-radius: 6px; }
    .actions { display: flex; gap: 8px; }
    .status-msg { color: #166534; margin-top: 10px; }
    .error-msg { color: #b91c1c; margin-top: 10px; }
    .muted { color: #6b7280; font-size: 0.875rem; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GovernanceComponent implements OnInit {
  private readonly api = inject(ApiService);

  target = '';
  method = '';
  description = '';

  readonly config = signal<GovernanceConfig | null>(null);
  readonly proposals = signal<GovernanceProposal[]>([]);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.api.getGovernanceConfig().subscribe({ next: (c) => this.config.set(c), error: () => {} });
    this.api.getProposals().subscribe({ next: (res) => this.proposals.set(res.data), error: () => {} });
  }

  submitProposal(): void {
    this.busy.set(true);
    this.message.set('');
    this.error.set('');
    this.api.proposeGovernanceAction({ target: this.target, method: this.method, description: this.description }).subscribe({
      next: (res) => {
        this.busy.set(false);
        this.message.set(`Created proposal #${res.proposalId}.`);
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message || err?.message || 'Proposal failed.');
      },
    });
  }

  vote(id: number, choice: 'approve' | 'veto'): void {
    this.busy.set(true);
    this.api.voteProposal(id, choice).subscribe({
      next: () => {
        this.busy.set(false);
        this.message.set(`Submitted ${choice} vote on #${id}.`);
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message || err?.message || 'Vote failed.');
      },
    });
  }

  execute(id: number): void {
    this.busy.set(true);
    this.api.executeProposal(id).subscribe({
      next: () => {
        this.busy.set(false);
        this.message.set(`Executed proposal #${id}.`);
        this.load();
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err?.error?.message || err?.message || 'Execution failed.');
      },
    });
  }
}
