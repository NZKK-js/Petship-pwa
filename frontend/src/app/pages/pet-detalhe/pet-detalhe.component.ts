import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Leitura, NOMES_ESPECIE, NOMES_PORTE, Pet, Solicitacao } from '../../models/tipos';
import { linkDoMapa, obterLocalizacao } from '../../services/localizacao';
import { mensagemDeErro } from '../../services/mensagem-erro';
import { PetsService } from '../../services/pets.service';

@Component({
  selector: 'app-pet-detalhe',
  standalone: true,
  imports: [RouterLink, DatePipe, FormsModule],
  templateUrl: './pet-detalhe.component.html',
})
export class PetDetalheComponent implements OnInit, OnDestroy {
  private readonly petsService = inject(PetsService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly especies = NOMES_ESPECIE;
  readonly portes = NOMES_PORTE;
  readonly linkDoMapa = linkDoMapa;

  readonly pet = signal<Pet | null>(null);
  readonly carregando = signal(true);
  readonly erro = signal('');
  readonly aviso = signal('');
  readonly ocupado = signal(false);

  readonly qrUrl = signal<string | null>(null);
  readonly linkPublico = signal<string | null>(null);
  readonly leituras = signal<Leitura[]>([]);
  readonly solicitacoes = signal<Solicitacao[]>([]);
  descricaoAlerta = '';

  ngOnInit(): void {
    this.carregar();
  }

  ngOnDestroy(): void {
    this.trocarQr(null);
  }

  carregar(): void {
    this.carregando.set(true);
    this.petsService.detalhar(this.id()).subscribe({
      next: (pet) => {
        this.pet.set(pet);
        this.carregando.set(false);
        if (pet.coleiraToken) {
          this.linkPublico.set(`${location.origin}/p/${pet.coleiraToken}`);
          this.carregarQr();
        }
        this.petsService.leituras(pet.id).subscribe({ next: (l) => this.leituras.set(l) });
        if (pet.disponivelAdocao) {
          this.petsService.solicitacoes(pet.id).subscribe({ next: (s) => this.solicitacoes.set(s) });
        }
      },
      error: (e) => {
        this.erro.set(mensagemDeErro(e, 'Pet não encontrado.'));
        this.carregando.set(false);
      },
    });
  }

  gerarColeira(): void {
    const pet = this.pet();
    if (!pet) return;
    if (pet.coleiraAtiva && !window.confirm('Gerar outra coleira? O QR atual deixará de funcionar.')) return;
    this.executar(() =>
      this.petsService.gerarColeira(pet.id).subscribe({
        next: ({ url }) => {
          this.linkPublico.set(url);
          this.pet.set({ ...pet, coleiraAtiva: true });
          this.carregarQr();
          this.concluir('Coleira gerada. Imprima o QR e prenda na coleira.');
        },
        error: (e) => this.falhar(e),
      }),
    );
  }

  async marcarPerdido(): Promise<void> {
    const pet = this.pet();
    if (!pet) return;
    this.ocupado.set(true);
    this.aviso.set('Pegando sua localização...');
    try {
      const { lat, lng } = await obterLocalizacao();
      this.petsService
        .marcarPerdido(pet.id, { descricao: this.descricaoAlerta.trim() || null, lat, lng })
        .subscribe({
          next: (alerta) => {
            this.pet.set({ ...pet, alertaAtivo: alerta, perdido: true });
            this.descricaoAlerta = '';
            this.concluir('Alerta criado. A página do QR já mostra o selo PERDIDO.');
          },
          error: (e) => this.falhar(e),
        });
    } catch (e) {
      this.falhar(e);
    }
  }

  encerrarAlerta(): void {
    const pet = this.pet();
    const alerta = pet?.alertaAtivo;
    if (!pet || !alerta) return;
    this.executar(() =>
      this.petsService.encerrarAlerta(alerta.id).subscribe({
        next: () => {
          this.pet.set({ ...pet, alertaAtivo: null, perdido: false });
          this.concluir('Que bom! Alerta encerrado.');
        },
        error: (e) => this.falhar(e),
      }),
    );
  }

  excluir(): void {
    const pet = this.pet();
    if (!pet || !window.confirm(`Excluir ${pet.nome}? O QR deixa de funcionar e o histórico é apagado.`)) return;
    this.executar(() =>
      this.petsService.remover(pet.id).subscribe({
        next: () => this.router.navigate(['/meus-pets']),
        error: (e) => this.falhar(e),
      }),
    );
  }

  private carregarQr(): void {
    const pet = this.pet();
    if (!pet) return;
    this.petsService.qrPng(pet.id).subscribe({ next: (png) => this.trocarQr(URL.createObjectURL(png)) });
  }

  private trocarQr(url: string | null): void {
    const atual = this.qrUrl();
    if (atual) URL.revokeObjectURL(atual);
    this.qrUrl.set(url);
  }

  private executar(acao: () => void): void {
    this.ocupado.set(true);
    this.aviso.set('');
    this.erro.set('');
    acao();
  }

  private concluir(mensagem: string): void {
    this.ocupado.set(false);
    this.aviso.set(mensagem);
  }

  private falhar(e: unknown): void {
    this.ocupado.set(false);
    this.aviso.set('');
    this.erro.set(e instanceof Error ? e.message : mensagemDeErro(e));
  }
}
