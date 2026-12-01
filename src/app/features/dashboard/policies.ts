import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {SmartAlert, TreasuryPolicy} from '../../core/models/treasury.models';
import {TreasuryService} from '../../core/services/treasury';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-policies',
  imports: [MatIconModule, ReactiveFormsModule],
  template: `
    <div class="max-w-7xl mx-auto space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold text-[#F8FAFC]">Treasury Policies &amp; Smart Alerts</h1>
          <p class="text-sm text-[#94A3B8] mt-0.5">
            Define portfolio guardrails and alert conditions. Changes persist locally in your browser.
          </p>
        </div>

        <button
          type="button"
          (click)="treasury.resetDemoPoliciesAndAlerts()"
          class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101D30] hover:bg-[#142238] border border-slate-400/20 text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] transition-colors"
        >
          <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">restore</mat-icon>
          <span>Reset Defaults</span>
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Policies Column -->
        <div class="lg:col-span-7 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-base font-semibold text-[#F8FAFC]">Treasury Policies</h2>
            <button
              type="button"
              (click)="showPolicyForm.set(!showPolicyForm())"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#07111F] text-xs font-bold transition-colors"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">
                {{ showPolicyForm() ? 'close' : 'add' }}
              </mat-icon>
              <span>{{ showPolicyForm() ? 'Cancel' : 'New Policy' }}</span>
            </button>
          </div>

          @if (showPolicyForm()) {
            <form
              [formGroup]="policyForm"
              (ngSubmit)="createPolicy()"
              class="p-5 rounded-[20px] bg-[#142238] border border-[#10B981]/35 space-y-4"
            >
              <h3 class="text-sm font-semibold text-[#F8FAFC]">Create Treasury Policy</h3>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label for="pol-title" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Policy Name
                  </label>
                  <input
                    id="pol-title"
                    type="text"
                    formControlName="title"
                    placeholder="e.g., Max Ecosystem Concentration"
                    class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC]"
                  />
                </div>

                <div>
                  <label for="pol-cat" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Category
                  </label>
                  <select
                    id="pol-cat"
                    formControlName="category"
                    class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC]"
                  >
                    <option value="Concentration">Concentration</option>
                    <option value="Liquidity">Liquidity</option>
                    <option value="Drawdown">Drawdown</option>
                    <option value="Execution">Execution</option>
                  </select>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label for="pol-threshold" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Threshold (%)
                  </label>
                  <input
                    id="pol-threshold"
                    type="number"
                    min="1"
                    max="100"
                    formControlName="thresholdValue"
                    class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC] font-mono-tabular"
                  />
                </div>

                <div class="sm:col-span-2">
                  <label for="pol-summary" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Rule Description
                  </label>
                  <input
                    id="pol-summary"
                    type="text"
                    formControlName="ruleSummary"
                    placeholder="Describe monitoring condition..."
                    class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div class="flex justify-end">
                <button
                  type="submit"
                  [disabled]="policyForm.invalid"
                  class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 text-[#07111F] text-xs font-bold transition-colors"
                >
                  <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">save</mat-icon>
                  <span>Save Policy</span>
                </button>
              </div>
            </form>
          }

          <div class="space-y-3">
            @for (pol of treasury.policies(); track pol.id) {
              <div class="p-5 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-3">
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <div class="flex items-center gap-2.5 text-xs text-[#94A3B8]">
                      <span>{{ pol.category }}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        class="font-semibold"
                        [class]="
                          !pol.enabled
                            ? 'text-[#64748B]'
                            : pol.status === 'Attention'
                              ? 'text-[#F59E0B]'
                              : 'text-[#10B981]'
                        "
                      >
                        {{ !pol.enabled ? 'Paused' : pol.status }}
                      </span>
                    </div>
                    <h3 class="text-base font-semibold text-[#F8FAFC] mt-1">
                      {{ pol.title }}
                    </h3>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      (click)="treasury.togglePolicy(pol.id)"
                      class="px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors"
                      [class]="
                        pol.enabled
                          ? 'bg-[#142238] border-[#10B981]/35 text-[#10B981]'
                          : 'bg-[#0B1728] border-slate-400/15 text-[#64748B]'
                      "
                    >
                      {{ pol.enabled ? 'Active' : 'Paused' }}
                    </button>
                    <button
                      type="button"
                      (click)="treasury.deletePolicy(pol.id)"
                      aria-label="Delete policy"
                      class="w-8 h-8 inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#F87171] hover:bg-[#142238] transition-colors"
                    >
                      <mat-icon class="!text-[18px] !w-[18px] !h-[18px]">delete</mat-icon>
                    </button>
                  </div>
                </div>

                <p class="text-sm text-[#94A3B8]">{{ pol.ruleSummary }}</p>

                <div class="pt-2 border-t border-slate-400/10 flex items-center justify-between text-xs text-[#64748B] font-mono-tabular">
                  <span>Threshold: {{ pol.thresholdValue }}{{ pol.unit }}</span>
                  @if (pol.currentValue > 0) {
                    <span>Current Measured: {{ pol.currentValue.toFixed(2) }}{{ pol.unit }}</span>
                  } @else {
                    <span>Monitor: Ready</span>
                  }
                </div>
              </div>
            }
          </div>
        </div>

        <!-- Smart Alerts Column -->
        <div class="lg:col-span-5 space-y-4">
          <div class="flex items-center justify-between">
            <h2 class="text-base font-semibold text-[#F8FAFC]">Smart Alerts</h2>
            <button
              type="button"
              (click)="showAlertForm.set(!showAlertForm())"
              class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#142238] hover:bg-[#1B2D49] border border-slate-400/20 text-xs font-semibold text-[#F8FAFC] transition-colors"
            >
              <mat-icon class="!text-[16px] !w-[16px] !h-[16px] text-[#10B981]">
                {{ showAlertForm() ? 'close' : 'notifications_active' }}
              </mat-icon>
              <span>{{ showAlertForm() ? 'Cancel' : 'Create Alert' }}</span>
            </button>
          </div>

          @if (showAlertForm()) {
            <form
              [formGroup]="alertForm"
              (ngSubmit)="createAlert()"
              class="p-5 rounded-[20px] bg-[#142238] border border-[#10B981]/35 space-y-4"
            >
              <h3 class="text-sm font-semibold text-[#F8FAFC]">New Smart Alert</h3>

              <div>
                <label for="alt-title" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Alert Title
                </label>
                <input
                  id="alt-title"
                  type="text"
                  formControlName="title"
                  placeholder="e.g., SOL Price Drop Guard"
                  class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC]"
                />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="alt-asset" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Asset
                  </label>
                  <select
                    id="alt-asset"
                    formControlName="assetSymbol"
                    class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC]"
                  >
                    <option value="SOL">SOL</option>
                    <option value="USDC">USDC</option>
                    <option value="BTC">BTC</option>
                    <option value="ETH">ETH</option>
                  </select>
                </div>
                <div>
                  <label for="alt-sev" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Severity
                  </label>
                  <select
                    id="alt-sev"
                    formControlName="severity"
                    class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC]"
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label for="alt-cond" class="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Trigger Condition
                </label>
                <input
                  id="alt-cond"
                  type="text"
                  formControlName="condition"
                  placeholder="e.g., SOL 24h change <= -10%"
                  class="w-full px-3.5 py-2 rounded-xl bg-[#0B1728] border border-slate-400/20 focus:border-[#10B981] focus:outline-none text-sm text-[#F8FAFC]"
                />
              </div>

              <div class="flex justify-end">
                <button
                  type="submit"
                  [disabled]="alertForm.invalid"
                  class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 text-[#07111F] text-xs font-bold transition-colors"
                >
                  <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">add_alert</mat-icon>
                  <span>Save Alert</span>
                </button>
              </div>
            </form>
          }

          <div class="space-y-3">
            @for (alt of treasury.alerts(); track alt.id) {
              <div class="p-4 rounded-[18px] bg-[#101D30] border border-slate-400/15 space-y-2.5">
                <div class="flex items-start justify-between gap-3">
                  <div>
                    <div class="text-xs text-[#94A3B8]">
                      {{ alt.assetSymbol }} ·
                      <span
                        class="font-semibold"
                        [class]="
                          alt.triggered
                            ? 'text-[#F59E0B]'
                            : alt.enabled
                              ? 'text-[#10B981]'
                              : 'text-[#64748B]'
                        "
                      >
                        {{ alt.triggered ? 'Triggered' : alt.enabled ? 'Active' : 'Muted' }}
                      </span>
                    </div>
                    <h3 class="text-sm font-semibold text-[#F8FAFC] mt-0.5">
                      {{ alt.title }}
                    </h3>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      (click)="treasury.toggleAlert(alt.id)"
                      class="px-2.5 py-1 rounded-lg bg-[#0B1728] border border-slate-400/15 text-[11px] font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
                    >
                      {{ alt.enabled ? 'Mute' : 'Enable' }}
                    </button>
                    <button
                      type="button"
                      (click)="treasury.deleteAlert(alt.id)"
                      aria-label="Delete alert"
                      class="w-7 h-7 inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#F87171]"
                    >
                      <mat-icon class="!text-[16px] !w-[16px] !h-[16px]">delete</mat-icon>
                    </button>
                  </div>
                </div>

                <div class="text-xs text-[#94A3B8] font-mono-tabular">
                  {{ alt.condition }}
                </div>
                <div class="text-[11px] text-[#64748B]">
                  {{ alt.lastChecked }}
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardPolicies {
  readonly treasury = inject(TreasuryService);

  readonly showPolicyForm = signal(false);
  readonly showAlertForm = signal(false);

  readonly policyForm = new FormGroup({
    title: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    category: new FormControl<TreasuryPolicy['category']>('Concentration', {nonNullable: true}),
    thresholdValue: new FormControl(45, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(100)],
    }),
    ruleSummary: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
  });

  readonly alertForm = new FormGroup({
    title: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    assetSymbol: new FormControl('SOL', {nonNullable: true}),
    severity: new FormControl<SmartAlert['severity']>('warning', {nonNullable: true}),
    condition: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
  });

  createPolicy(): void {
    if (this.policyForm.invalid) return;
    const v = this.policyForm.getRawValue();
    this.treasury.addPolicy(v);
    this.policyForm.reset({
      title: '',
      category: 'Concentration',
      thresholdValue: 45,
      ruleSummary: '',
    });
    this.showPolicyForm.set(false);
  }

  createAlert(): void {
    if (this.alertForm.invalid) return;
    const v = this.alertForm.getRawValue();
    this.treasury.addAlert(v);
    this.alertForm.reset({
      title: '',
      assetSymbol: 'SOL',
      severity: 'warning',
      condition: '',
    });
    this.showAlertForm.set(false);
  }
}
