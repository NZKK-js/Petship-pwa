import { Routes } from '@angular/router';

import { authGuard } from './guards/auth.guard';
import { AdocaoComponent } from './pages/adocao/adocao.component';
import { AlertasComponent } from './pages/alertas/alertas.component';
import { CadastroComponent } from './pages/cadastro/cadastro.component';
import { EntrarComponent } from './pages/entrar/entrar.component';
import { InicioComponent } from './pages/inicio/inicio.component';
import { MeusPetsComponent } from './pages/meus-pets/meus-pets.component';
import { NaoEncontradaComponent } from './pages/nao-encontrada/nao-encontrada.component';
import { PetDetalheComponent } from './pages/pet-detalhe/pet-detalhe.component';
import { PetFormComponent } from './pages/pet-form/pet-form.component';
import { PetPublicoComponent } from './pages/pet-publico/pet-publico.component';

export const routes: Routes = [
  { path: '', component: InicioComponent, title: 'Petship' },

  { path: 'p/:token', component: PetPublicoComponent, title: 'Petship · Encontrei um pet' },
  { path: 'alertas', component: AlertasComponent, title: 'Petship · Perdidos perto de você' },
  { path: 'adocao', component: AdocaoComponent, title: 'Petship · Adoção' },
  { path: 'entrar', component: EntrarComponent, title: 'Petship · Entrar' },
  { path: 'cadastro', component: CadastroComponent, title: 'Petship · Criar conta' },

  { path: 'meus-pets', component: MeusPetsComponent, canActivate: [authGuard], title: 'Petship · Meus pets' },
  { path: 'meus-pets/novo', component: PetFormComponent, canActivate: [authGuard], title: 'Petship · Novo pet' },
  { path: 'meus-pets/:id', component: PetDetalheComponent, canActivate: [authGuard], title: 'Petship · Pet' },
  { path: 'meus-pets/:id/editar', component: PetFormComponent, canActivate: [authGuard], title: 'Petship · Editar pet' },

  { path: '**', component: NaoEncontradaComponent, title: 'Petship · Página não encontrada' },
];
