export type Tipo = 'lost' | 'found';

export interface GeoCoords {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface Item {
  id: number;
  tipo: Tipo;
  titulo: string;
  desc: string;
  cat: string;
  lugar: string;
  fecha: string;
  coords?: GeoCoords;                   // Coordenadas GPS capturadas en el dispositivo (opcional)
  foto?: string;                        // URL temporal en memoria (blob: o URL remota) para <img>
  fotoKey?: string;                     // Llave persistente en Cache Storage (/findit-cache/fotos/item-<id>)
  autor?: string;                       // correo de quien publicó
  autorId?: string;                     // ID del usuario en API-FindIt (si aplica)
  comunidadId?: number;                 // ID de la comunidad en API-FindIt
  estado?: 'activo' | 'recuperado';     // por defecto: activo
  solicitudes?: string[];               // correos que pidieron la recuperación
  moderacion?: 'revision';              // publicación marcada para revisión del administrador
  sincronizado?: boolean;               // true cuando ya fue enviado o confirmado
}

export interface Notif {
  id?: number;
  t: string;
  body?: string;
  s: string;
  u: number;
  tipo?: string;
  objetoId?: number;
  fecha?: string;
}

export interface User {
  id?: string;                          // UsuarioId de API-FindIt (ASP.NET Identity)
  nombre: string;
  email: string;
  mat?: string;
  hash?: string;                        // SHA-256 local solo para cuentas demo/offline
  rol: 'user' | 'admin';
  apiRol?: string;                      // Rol exacto de API-FindIt: Alumno | AdministradorUniversidad | AdministradorSistema
  comunidadId?: number | null;
  verificado?: boolean;
}

export interface Comunidad {
  id: number;
  nombre: string;
  institucion: string;
  dominioCorreo: string;
  ubicacion: string;
  latitud?: number | null;
  longitud?: number | null;
  descripcion?: string | null;
  logo?: string | null;
  imagen?: string | null;
  miembros: number;
}

export interface AuthResponseDto {
  token: string;
  usuarioId: string;
  nombreCompleto: string;
  email: string;
  rol: string;
  comunidadId?: number | null;
}

/** Íconos SVG (contenido interno) por categoría */
export const CAT: Record<string, string> = {
  Electrónicos: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  Identificaciones: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.6 5.4-1.6 6 0M14 10h4M14 13h3"/>',
  Llaves: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
  Cartera: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2"/>',
  Audífonos: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  Termos: '<rect x="8" y="3" width="8" height="3" rx="1"/><path d="M7 6h10v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM7 11h10"/>',
  Otros: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>'
};

/** Íconos SVG de la barra de navegación */
export const ICON: Record<string, string> = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  new: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  match: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  alerts: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'
};

export const catSvg = (c: string): string => CAT[c] || CAT['Otros'];

export const LOGO = '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/><circle cx="10.5" cy="9.5" r="1.7"/><path d="M10.5 11.2v2"/>';
export const CAMERA = '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';

export const SEED_COMUNIDADES: Comunidad[] = [
  {
    id: 3,
    nombre: 'Comunidad UTS',
    institucion: 'Universidad Tecnológica del Sur de Sonora',
    dominioCorreo: 'correcaminos.uts.edu.mx',
    ubicacion: 'Ciudad Obregón, Sonora',
    latitud: 27.3674,
    longitud: -109.9322,
    descripcion: 'Comunidad estudiantil dedicada a facilitar la búsqueda y recuperación de objetos perdidos dentro de la institución.',
    miembros: 1
  }
];

export const SEED: Item[] = [
  { id: 1, tipo: 'found', titulo: 'Audífonos negros', desc: 'Audífonos inalámbricos negros con estuche', cat: 'Audífonos', lugar: 'Biblioteca', fecha: '2026-11-10', autor: 'maria@findit.edu.mx', comunidadId: 1 },
  { id: 2, tipo: 'lost', titulo: 'Termo azul', desc: 'Termo azul marino con calcomanías', cat: 'Termos', lugar: 'Edificio B', fecha: '2026-11-09', autor: 'luis@findit.edu.mx', comunidadId: 1 },
  { id: 3, tipo: 'found', titulo: 'Credencial de estudiante', desc: 'Credencial UTS a nombre de alumno de TI', cat: 'Identificaciones', lugar: 'Cafetería', fecha: '2026-11-11', autor: 'ana@findit.edu.mx', comunidadId: 1 },
  { id: 4, tipo: 'lost', titulo: 'Llaves con llavero rojo', desc: 'Tres llaves y llavero rojo de tela', cat: 'Llaves', lugar: 'Estacionamiento', fecha: '2026-11-11', autor: 'luis@findit.edu.mx', comunidadId: 1 },
  { id: 5, tipo: 'lost', titulo: 'Laptop gris con stickers', desc: 'Laptop gris con calcomanías de anime en la tapa', cat: 'Electrónicos', lugar: 'Cafetería', fecha: '2026-11-12', autor: 'luis@findit.edu.mx', moderacion: 'revision', comunidadId: 1 },
  { id: 6, tipo: 'lost', titulo: 'Llaves con llavero azul', desc: 'Dos llaves con llavero azul', cat: 'Llaves', lugar: 'Edificio B', fecha: '2026-11-12', autor: 'ana@findit.edu.mx', moderacion: 'revision', comunidadId: 1 }
];

/**
 * Cuentas de demostración (fallback offline cuando API-FindIt no está disponible):
 * Alumno: 5323100074@correcaminos.uts.edu.mx / Dulce_13
 * Admin:  admin@findit.edu.mx / Admin123
 */
export const SEED_USERS: User[] = [
  {
    nombre: 'Alumno Demo',
    email: '5323100074@correcaminos.uts.edu.mx',
    mat: '5323100074',
    rol: 'user',
    apiRol: 'Alumno',
    comunidadId: 1,
    verificado: true,
    hash: '875db65b35d583ba04007360413c5a40c0e5ea255228444c73a5ab927a9cd553'
  },
  {
    nombre: 'Administrador',
    email: 'admin@findit.edu.mx',
    rol: 'admin',
    apiRol: 'AdministradorUniversidad',
    comunidadId: 1,
    verificado: true,
    hash: '6e35ece67092878a272772ffbfe750a12b85aed014e9afb7aed0e0c2e9843a7f'
  }
];

/** Íconos sueltos (contenido interno de un SVG de 24x24) */
export const PIN = '<path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>';
export const CAL = '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>';
export const USERCHECK = '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 11l2 2 4-4"/>';
export const CHAT = '<path d="M20 15a2 2 0 01-2 2H8l-4 4V6a2 2 0 012-2h12a2 2 0 012 2z"/>';
export const WIFIOFF = '<path d="M1 1l22 22"/><path d="M16.7 11.1A11 11 0 0119 12.6"/><path d="M5 12.6a11 11 0 015.2-2.4"/><path d="M10.7 5.1A16 16 0 0122.6 9"/><path d="M1.4 9a16 16 0 014.7-2.9"/><path d="M8.5 16.1a6 6 0 016.9 0"/><path d="M12 20h.01"/>';
export const QR = '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h3M20 17v4"/>';
export const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
export const MOON = '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>';
