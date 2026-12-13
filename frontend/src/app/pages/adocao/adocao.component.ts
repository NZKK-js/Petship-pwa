import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AnimalAdocao, Especie, NOMES_ESPECIE, NOMES_PORTE } from '../../models/tipos';
import { AuthService } from '../../services/auth.service';
import { mensagemDeErro } from '../../services/mensagem-erro';
import { PublicoService } from '../../services/publico.service';

@Component({
  selector: 'app-adocao',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './adocao.component.html',
})
export class AdocaoComponent implements OnInit {
  private readonly publico = inject(PublicoService);
  readonly auth = inject(AuthService);
  readonly especies = NOMES_ESPECIE;
  readonly portes = NOMES_PORTE;

  especie: Especie | '' = '';
  readonly animais = signal<AnimalAdocao[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal('');

  readonly escolhido = signal<string | null>(null);
  mensagem = '';
  readonly enviando = signal(false);
  readonly resultado = signal<{ id: string; texto: string; ok: boolean } | null>(null);

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set('');
    this.publico.vitrine(this.especie).subscribe({
      next: (animais) => {
        this.animais.set(animais);
        this.carregando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e, 'Não foi possível carregar a vitrine.'));
        this.carregando.set(false);
      },
    });
  }

  escolher(id: string): void {
    this.escolhido.set(id);
    this.mensagem = '';
    this.resultado.set(null);
  }

  solicitar(animal: AnimalAdocao): void {
    this.enviando.set(true);
    this.publico.solicitarAdocao(animal.id, this.mensagem.trim()).subscribe({
      next: () => {
        this.resultado.set({ id: animal.id, ok: true, texto: `Pedido enviado! ${animal.ong} vai entrar em contato pelo seu e-mail.` });
        this.escolhido.set(null);
        this.enviando.set(false);
      },
      error: (e) => {
        this.resultado.set({ id: animal.id, ok: false, texto: mensagemDeErro(e) });
        this.enviando.set(false);
      },
    });
  }
}
