import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-nao-encontrada',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="card stack">
      <h1>Página não encontrada</h1>
      <p>O endereço pode estar errado ou a página foi removida.</p>
      <a class="button" routerLink="/">Voltar ao início</a>
    </section>
  `,
})
export class NaoEncontradaComponent {}
