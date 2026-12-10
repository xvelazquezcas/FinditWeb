import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, verifyGuard } from './core/guards/auth.guard';
import { AdminComponent } from './features/admin/admin.component';
import { AlertsComponent } from './features/alerts/alerts.component';
import { ComunidadesComponent } from './features/auth/comunidades.component';
import { LoginComponent } from './features/auth/login.component';
import { RecoverComponent } from './features/auth/recover.component';
import { RegisterComponent } from './features/auth/register.component';
import { VerifyComponent } from './features/auth/verify.component';
import { EditProfileComponent } from './features/profile/edit-profile.component';
import { ProfileComponent } from './features/profile/profile.component';
import { PwaInfoComponent } from './features/pwa/pwa-info.component';
import { DetailComponent } from './features/reports/detail.component';
import { HomeComponent } from './features/reports/home.component';
import { MatchesComponent } from './features/reports/matches.component';
import { NewReportComponent } from './features/reports/new-report.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'comunidades' },
  { path: 'comunidades', component: ComunidadesComponent, canActivate: [guestGuard] },
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  { path: 'registro', component: RegisterComponent, canActivate: [guestGuard] },
  { path: 'verificar', component: VerifyComponent, canActivate: [verifyGuard] },
  { path: 'recuperar', component: RecoverComponent, canActivate: [guestGuard] },
  { path: 'inicio', component: HomeComponent, canActivate: [authGuard] },
  { path: 'reportar', component: NewReportComponent, canActivate: [authGuard] },
  { path: 'coincidencias', component: MatchesComponent, canActivate: [authGuard] },
  { path: 'alertas', component: AlertsComponent, canActivate: [authGuard] },
  { path: 'perfil', component: ProfileComponent, canActivate: [authGuard] },
  { path: 'perfil/editar', component: EditProfileComponent, canActivate: [authGuard] },
  { path: 'admin', component: AdminComponent, canActivate: [authGuard, adminGuard] },
  { path: 'pwa', component: PwaInfoComponent, canActivate: [authGuard] },
  { path: 'objeto/:id', component: DetailComponent, canActivate: [authGuard] },
  { path: '**', redirectTo: 'comunidades' }
];
