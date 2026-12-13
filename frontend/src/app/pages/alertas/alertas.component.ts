import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AlertaProximo, NOMES_ESPECIE } from '../../models/tipos';
import { linkDoMapa, obterLocalizacao } from '../../services/localizacao';
import { mensagemDeErro } from '../../services/mensagem-erro';
import { PublicoService } from '../../services/publico.service';

@Component({
  selector: 'app-alertas',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule],
  templateUrl: './alertas.component.html',
})
export class AlertasComponent {
  private readonly publico = inject(PublicoService);
  readonly especies = NOMES_ESPECIE;
  readonly linkDoMapa = linkDoMapa;

  raioKm = 5;
  readonly alertas = signal<AlertaProximo[] | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal('');

  async buscar(): Promise<void> {
    this.carregando.set(true);
    this.erro.set('');
    try {
      const { lat, lng } = await obterLocalizacao();
      this.publico.alertasProximos(lat, lng, this.raioKm).subscribe({
        next: (alertas) => {
          this.alertas.set(alertas);
          this.carregando.set(false);
        },
        error: (e) => {
          this.erro.set(mensagemDeErro(e, 'Não foi possível buscar os alertas.'));
          this.carregando.set(false);
        },
      });
    } catch (e) {
      this.erro.set(e instanceof Error ? e.message : 'Não foi possível obter a localização.');
      this.carregando.set(false);
    }
  }
}
