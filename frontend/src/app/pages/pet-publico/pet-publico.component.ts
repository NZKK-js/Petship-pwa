import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { NOMES_ESPECIE, NOMES_PORTE, PetPublico } from '../../models/tipos';
import { obterLocalizacao } from '../../services/localizacao';
import { mensagemDeErro } from '../../services/mensagem-erro';
import { PublicoService } from '../../services/publico.service';

@Component({
  selector: 'app-pet-publico',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './pet-publico.component.html',
})
export class PetPublicoComponent implements OnInit {
  private readonly publico = inject(PublicoService);

  readonly token = input.required<string>();
  readonly especies = NOMES_ESPECIE;
  readonly portes = NOMES_PORTE;

  readonly pet = signal<PetPublico | null>(null);
  readonly estado = signal<'carregando' | 'ok' | 'nao-encontrado' | 'erro'>('carregando');
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly erro = signal('');

  readonly form = inject(FormBuilder).nonNullable.group({
    compartilharLocal: [true],
    mensagem: ['', Validators.maxLength(300)],
    contato: ['', Validators.maxLength(120)],
  });

  ngOnInit(): void {
    this.publico.petDaColeira(this.token()).subscribe({
      next: (pet) => {
        this.pet.set(pet);
        this.estado.set('ok');
      },
      error: (e: HttpErrorResponse) => this.estado.set(e.status === 404 ? 'nao-encontrado' : 'erro'),
    });
  }

  async avisar(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.erro.set('');
    const { compartilharLocal, mensagem, contato } = this.form.getRawValue();
    const dados: { lat?: number; lng?: number; mensagem?: string; contato?: string } = {};
    if (mensagem.trim()) dados.mensagem = mensagem.trim();
    if (contato.trim()) dados.contato = contato.trim();
    if (compartilharLocal) {
      try {
        Object.assign(dados, await obterLocalizacao());
      } catch {
      }
    }
    this.publico.avisarEncontrado(this.token(), dados).subscribe({
      next: () => {
        this.enviado.set(true);
        this.enviando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e, 'Não foi possível avisar o tutor. Tente de novo.'));
        this.enviando.set(false);
      },
    });
  }
}
