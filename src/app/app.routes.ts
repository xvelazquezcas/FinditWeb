import { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, verifyGuard } from './auth.guard';
import { ComunidadesComponent } from './comunidades.component';
import { VerifyComponent } from './verify.component';
import { LoginComponent } from './login.component';
import { RegisterComponent } from './register.component';
import { RecoverComponent } from './recover.component';
import { HomeComponent } from './home.component';
import { NewReportComponent } from './new-report.component';
import { MatchesComponent } from './matches.component';
import { AlertsComponent } from './alerts.component';
import { ProfileComponent } from './profile.component';
import { EditProfileComponent } from './edit-profile.component';
import { AdminComponent } from './admin.component';
import { PwaInfoComponent } from './pwa-info.component';
import { DetailComponent } from './detail.component';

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
