import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly swUpdate = inject(SwUpdate);

  readonly online = signal(navigator.onLine);
  readonly novaVersao = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    const ficarOnline = () => this.online.set(true);
    const ficarOffline = () => this.online.set(false);
    window.addEventListener('online', ficarOnline);
    window.addEventListener('offline', ficarOffline);
    destroyRef.onDestroy(() => {
      window.removeEventListener('online', ficarOnline);
      window.removeEventListener('offline', ficarOffline);
    });

    this.auth.carregar().subscribe();

    if (this.swUpdate.isEnabled) {
      this.swUpdate.versionUpdates
        .pipe(
          filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'),
          takeUntilDestroyed(),
        )
        .subscribe(() => this.novaVersao.set(true));
    }
  }

  atualizar(): void {
    document.location.reload();
  }

  sair(): void {
    this.auth.sair().subscribe(() => this.router.navigate(['/']));
  }
}
