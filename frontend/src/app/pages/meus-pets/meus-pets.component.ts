import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { NOMES_ESPECIE, Pet } from '../../models/tipos';
import { AuthService } from '../../services/auth.service';
import { mensagemDeErro } from '../../services/mensagem-erro';
import { PetsService } from '../../services/pets.service';
import { PushService } from '../../services/push.service';

@Component({
  selector: 'app-meus-pets',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './meus-pets.component.html',
})
export class MeusPetsComponent implements OnInit {
  private readonly petsService = inject(PetsService);
  readonly auth = inject(AuthService);
  readonly push = inject(PushService);
  readonly especies = NOMES_ESPECIE;

  readonly pets = signal<Pet[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal('');
  readonly avisoPush = signal('');

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set('');
    this.petsService.listar().subscribe({
      next: (pets) => {
        this.pets.set(pets);
        this.carregando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e, 'Não foi possível carregar seus pets.'));
        this.carregando.set(false);
      },
    });
  }

  async alternarNotificacoes(): Promise<void> {
    this.avisoPush.set('');
    try {
      if (this.push.ativo()) {
        await this.push.desativar();
        this.avisoPush.set('Notificações desativadas neste aparelho.');
      } else {
        await this.push.ativar();
        this.avisoPush.set('Pronto! Você será avisado quando alguém escanear a coleira.');
      }
    } catch (e) {
      this.avisoPush.set(
        e instanceof Error && e.name === 'NotAllowedError'
          ? 'O navegador bloqueou as notificações. Libere nas configurações do site.'
          : mensagemDeErro(e, 'Não foi possível ativar as notificações.'),
      );
    }
  }
}
