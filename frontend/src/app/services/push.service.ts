import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly http = inject(HttpClient);
  private readonly swPush = inject(SwPush);

  readonly suportado = this.swPush.isEnabled && 'Notification' in window;
  readonly ativo = signal(false);

  constructor() {
    if (this.suportado) {
      this.swPush.subscription.subscribe((inscricao) => this.ativo.set(inscricao !== null));
    }
  }

  async ativar(): Promise<void> {
    const { chavePublica } = await firstValueFrom(this.http.get<{ chavePublica: string | null }>('/api/push/chave-publica'));
    if (!chavePublica) throw new Error('Notificações não estão configuradas no servidor.');
    const inscricao = await this.swPush.requestSubscription({ serverPublicKey: chavePublica });
    await firstValueFrom(this.http.post('/api/push/inscricoes', inscricao.toJSON()));
    this.ativo.set(true);
  }

  async desativar(): Promise<void> {
    const inscricao = await firstValueFrom(this.swPush.subscription);
    if (inscricao) {
      await firstValueFrom(this.http.delete('/api/push/inscricoes', { body: { endpoint: inscricao.endpoint } }));
      await this.swPush.unsubscribe();
    }
    this.ativo.set(false);
  }
}
