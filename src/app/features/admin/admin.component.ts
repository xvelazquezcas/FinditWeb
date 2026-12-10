import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Item, User } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { FinditService } from '../reports/findit.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="adm-head">
      <h2>Moderación de reportes</h2>
      <button class="btn sec sm" (click)="exportar()">⭳ Exportar</button>
    </div>

    <div class="stats">
      <div class="stat"><div class="mut">Reportes activos</div><div class="num">{{ fi.stats.activos }}</div></div>
      <div class="stat"><div class="mut">Por revisar</div><div class="num">{{ fi.stats.revision }}</div></div>
      <div class="stat"><div class="mut">Recuperados</div><div class="num">{{ fi.stats.recuperados }}</div></div>
      <div class="stat"><div class="mut">Usuarios</div><div class="num">{{ fi.stats.usuarios }}</div></div>
    </div>

    <div class="chips">
      @for (t of tabs; track t.id) {
        <button class="chip" [class.on]="tab === t.id" (click)="tab = t.id">{{ t.label }}</button>
      }
    </div>

    @switch (tab) {
      @case ('reportes') {
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr><th>Reporte</th><th>Usuario</th><th>Estado</th><th>Acciones</th></tr>
            </thead>
            <tbody>
              @for (i of reportes; track i.id) {
                <tr>
                  <td>{{ i.titulo }}</td>
                  <td class="mut">{{ usuarioDe(i) }}</td>
                  <td class="mut">{{ estadoDe(i) }}</td>
                  <td>
                    <div class="acts">
                      @if (i.moderacion === 'revision') {
                        <button class="btn sm" (click)="fi.aprobar(i)">Aprobar</button>
                        <button class="btn beige sm" (click)="eliminarReporte(i)">Eliminar</button>
                      } @else {
                        <button class="btn beige sm" (click)="ver(i)">Ver</button>
                        <button class="btn beige sm" (click)="eliminarReporte(i)">Eliminar</button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="mut">No hay publicaciones.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }

      @case ('usuarios') {
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr><th>Usuario</th><th>Correo</th><th>Rol</th><th>Reportes</th><th>Acciones</th></tr>
            </thead>
            <tbody>
              @for (u of auth.users; track u.email) {
                <tr>
                  <td>{{ u.nombre }}</td>
                  <td class="mut">{{ u.email }}</td>
                  <td class="mut">{{ u.rol === 'admin' ? 'Administrador' : 'Usuario' }}</td>
                  <td class="mut">{{ reportesDe(u.email) }}</td>
                  <td>
                    @if (puedeEliminar(u)) {
                      <button class="btn beige sm" (click)="eliminarUsuario(u)">Eliminar</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      @case ('categorias') {
        <div class="row" style="margin-bottom:12px">
          <input style="flex:1;margin:0" placeholder="Nueva categoría" [(ngModel)]="nueva" (keyup.enter)="agregar()">
          <button class="btn sm" (click)="agregar()">Agregar</button>
        </div>
        @for (c of fi.categorias; track c) {
          <div class="card row" style="align-items:center">
            @if (editando === c) {
              <input style="flex:1;margin:0" [(ngModel)]="nombreEdit" (keyup.enter)="guardar(c)">
              <button class="btn sm" (click)="guardar(c)">Guardar</button>
              <button class="btn beige sm" (click)="editando = ''">Cancelar</button>
            } @else {
              <b style="flex:1">{{ c }}</b>
              @if (c !== 'Otros') {
                <button class="btn beige sm" (click)="editar(c)">Renombrar</button>
                <button class="btn beige sm" (click)="eliminarCategoria(c)">Eliminar</button>
              }
            }
          </div>
        }
        <p class="mut">La categoría "Otros" no se puede eliminar. Al borrar una categoría, sus publicaciones pasan a "Otros".</p>
      }
    }
  `
})
export class AdminComponent {
  fi = inject(FinditService);
  auth = inject(AuthService);
  private notif = inject(NotificationService);
  private router = inject(Router);

  tabs: { id: 'reportes' | 'usuarios' | 'categorias'; label: string }[] = [
    { id: 'reportes', label: 'Reportes' },
    { id: 'usuarios', label: 'Usuarios' },
    { id: 'categorias', label: 'Categorías' }
  ];
  tab: 'reportes' | 'usuarios' | 'categorias' = 'reportes';
  nueva = '';
  editando = '';
  nombreEdit = '';

  get reportes(): Item[] { return this.fi.allItems(); }

  reportesDe(email: string): number {
    return this.fi.allItems().filter(i => i.autor === email).length;
  }

  usuarioDe(i: Item): string {
    const u = this.auth.users.find(x => x.email === i.autor);
    return u?.mat || (i.autor ? i.autor.split('@')[0] : '—');
  }

  estadoDe(i: Item): string {
    if (i.moderacion === 'revision') return 'Por revisar';
    if (i.estado === 'recuperado') return 'Recuperado';
    return 'Publicado';
  }

  ver(i: Item): void { void this.router.navigate(['/objeto', i.id]); }

  puedeEliminar(u: User): boolean {
    return u.rol !== 'admin' && u.email !== this.auth.user?.email;
  }

  eliminarUsuario(u: User): void {
    if (confirm('¿Eliminar a ' + u.nombre + '?')) this.auth.deleteUser(u.email);
  }

  eliminarReporte(i: Item): void {
    if (confirm('¿Eliminar "' + i.titulo + '"?')) this.fi.eliminarItem(i.id);
  }

  exportar(): void {
    const celda = (v: string) => '"' + (v || '').replace(/"/g, '""') + '"';
    const filas = [['Reporte', 'Tipo', 'Categoría', 'Lugar', 'Fecha', 'Usuario', 'Estado']];
    this.reportes.forEach(i => filas.push([
      i.titulo, i.tipo === 'lost' ? 'Perdido' : 'Encontrado', i.cat, i.lugar, i.fecha, this.usuarioDe(i), this.estadoDe(i)
    ]));
    const csv = '\ufeff' + filas.map(f => f.map(celda).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'findit-reportes.csv';
    a.click();
    URL.revokeObjectURL(url);
    this.notif.toast('Archivo exportado');
  }

  agregar(): void {
    if (this.fi.addCat(this.nueva)) this.nueva = '';
  }

  editar(c: string): void {
    this.editando = c;
    this.nombreEdit = c;
  }

  guardar(c: string): void {
    if (this.fi.renameCat(c, this.nombreEdit)) this.editando = '';
  }

  eliminarCategoria(c: string): void {
    if (confirm('¿Eliminar la categoría "' + c + '"?')) this.fi.deleteCat(c);
  }
}
