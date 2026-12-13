import { Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Especie, Porte } from '../../models/tipos';
import { AuthService } from '../../services/auth.service';
import { mensagemDeErro } from '../../services/mensagem-erro';
import { PetsService } from '../../services/pets.service';

const TAMANHO_MAXIMO = 5 * 1024 * 1024;
const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp'];

@Component({
  selector: 'app-pet-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './pet-form.component.html',
})
export class PetFormComponent implements OnInit, OnDestroy {
  private readonly petsService = inject(PetsService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly id = input<string>();

  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal('');
  readonly erroFoto = signal('');
  readonly previa = signal<string | null>(null);
  private foto: File | null = null;

  readonly form = inject(FormBuilder).nonNullable.group({
    nome: ['', [Validators.required, Validators.maxLength(60)]],
    especie: ['cao' as Especie, Validators.required],
    porte: ['' as Porte | ''],
    descricao: ['', Validators.maxLength(500)],
    disponivelAdocao: [false],
  });

  get editando(): boolean {
    return Boolean(this.id());
  }

  ngOnInit(): void {
    const id = this.id();
    if (!id) return;
    this.carregando.set(true);
    this.petsService.detalhar(id).subscribe({
      next: (pet) => {
        this.form.setValue({
          nome: pet.nome,
          especie: pet.especie,
          porte: pet.porte ?? '',
          descricao: pet.descricao ?? '',
          disponivelAdocao: pet.disponivelAdocao,
        });
        this.carregando.set(false);
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e, 'Pet não encontrado.'));
        this.carregando.set(false);
      },
    });
  }

  escolherFoto(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const arquivo = campo.files?.[0] ?? null;
    this.erroFoto.set('');
    this.limparPrevia();
    this.foto = null;
    if (!arquivo) return;
    if (!TIPOS_ACEITOS.includes(arquivo.type)) {
      this.erroFoto.set('Use uma foto JPEG, PNG ou WebP.');
      campo.value = '';
      return;
    }
    if (arquivo.size > TAMANHO_MAXIMO) {
      this.erroFoto.set('A foto deve ter até 5 MB.');
      campo.value = '';
      return;
    }
    this.foto = arquivo;
    this.previa.set(URL.createObjectURL(arquivo));
  }

  salvar(): void {
    if (!navigator.onLine) {
      this.erro.set('Você está offline. Salvar precisa de internet.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.salvando.set(true);
    this.erro.set('');
    const dados = this.form.getRawValue();
    const id = this.id();
    const pedido$ = id ? this.petsService.atualizar(id, dados) : this.petsService.cadastrar(dados, this.foto);
    pedido$.subscribe({
      next: (pet) => this.router.navigate(['/meus-pets', pet.id]),
      error: (e) => {
        this.erro.set(mensagemDeErro(e, 'Não foi possível salvar o pet.'));
        this.salvando.set(false);
      },
    });
  }

  ngOnDestroy(): void {
    this.limparPrevia();
  }

  private limparPrevia(): void {
    const url = this.previa();
    if (url) URL.revokeObjectURL(url);
    this.previa.set(null);
  }
}
