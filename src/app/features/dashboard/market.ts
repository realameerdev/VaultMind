import {ChangeDetectionStrategy, Component} from '@angular/core';
import {MarketExplorer} from '../../shared/components/market-explorer';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-dashboard-market',
  imports: [MarketExplorer],
  template: `
    <div class="max-w-7xl mx-auto">
      <app-market-explorer />
    </div>
  `,
})
export class DashboardMarket {}
