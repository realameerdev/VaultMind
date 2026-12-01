import {ChangeDetectionStrategy, Component} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {WalletModal} from './shared/components/wallet-modal';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [RouterOutlet, WalletModal],
  template: `
    <router-outlet />
    <app-wallet-modal />
  `,
})
export class App {}
