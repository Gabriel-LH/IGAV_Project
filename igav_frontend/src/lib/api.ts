import { Garment, Order, Customer, Store, User, CreateUserInput, TailoringRecord, TailoringStatus, ReturnOrderRequest, OrderItem } from './types';
export type { Garment, Order, Customer, Store, User, CreateUserInput, TailoringRecord, TailoringStatus, ReturnOrderRequest, GarmentStatus } from './types';

export const API_BASE = (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_API_URL) 
  ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1` 
  : 'http://localhost:8080/api/v1';

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.message === 'string' && data.message.trim()) {
      return data.message;
    }
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // ignore JSON parse failures
  }
  return `${fallback} (HTTP ${res.status})`;
}

export function getAuthHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extraHeaders
  };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('igav_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }
  return headers;
}

export const mockTailoringRecords: TailoringRecord[] = [
  {
    id: 1,
    orderCodigo: 'ORD-2026-9812',
    clienteNombre: 'Mariana Sofia Valdivia Pastor',
    prendaNombre: 'Vestido de Gala Esmeralda',
    prendaSku: 'SKU-GAL-001',
    sastreAsignado: 'Maestra Elena (Sastrería)',
    bastaPantalonCm: 0,
    cinturaCm: 68,
    talleSacoCm: 0,
    largoMangaCm: 0,
    hombroCm: 38,
    instruccionesSastre: 'Ajuste fino en cintura -2 cm y fijación de cola con broche invisible.',
    fechaPrueba: '2026-09-28T11:00:00',
    estado: 'EN_TALLER_COSTURA'
  },
  {
    id: 2,
    orderCodigo: 'ORD-2026-7734',
    clienteNombre: 'Carlos Eduardo Mendoza Rivas',
    prendaNombre: 'Terno Entallado de Novio Champán',
    prendaSku: 'SKU-TER-002',
    sastreAsignado: 'Maestro Carlos (Sastrería)',
    bastaPantalonCm: 76,
    cinturaCm: 84,
    talleSacoCm: 72,
    largoMangaCm: 64,
    hombroCm: 44,
    instruccionesSastre: 'Basta de pantalón clásica doblada hacia adentro 3 cm.',
    fechaPrueba: '2026-09-27T15:00:00',
    estado: 'ENTALLADO_LISTO_ENTREGA'
  }
];

export const mockUsers: User[] = [
  {
    id: 1,
    username: 'admin.saas',
    nombreCompleto: 'Administrador General',
    email: 'admin@igav-saas.com',
    rol: 'ADMIN_SAAS',
    storeId: 1,
    storeNombre: 'Sede Central - San Isidro',
    activo: true
  },
  {
    id: 2,
    username: 'vendedor.sanisidro',
    nombreCompleto: 'Lucía Fernández',
    email: 'lfernandez@gala.pe',
    rol: 'VENDEDOR',
    storeId: 1,
    storeNombre: 'Sede Central - San Isidro',
    activo: true
  },
  {
    id: 3,
    username: 'tintoreria.jockey',
    nombreCompleto: 'Mateo Quispe',
    email: 'mquispe@gala.pe',
    rol: 'ENCARGADO_TINTORERIA',
    storeId: 2,
    storeNombre: 'Sede Jockey - Santiago de Surco',
    activo: true
  }
];

export const mockStores: Store[] = [
  {
    id: 1,
    codigoTenant: 'TENANT-001-SAN-ISIDRO',
    nombre: 'Sede Central - San Isidro',
    direccion: 'Av. Conquistadores 780, San Isidro, Lima',
    telefono: '+51 987 654 321',
    ciudad: 'Lima',
    esSedePrincipal: true
  },
  {
    id: 2,
    codigoTenant: 'TENANT-002-SURCO',
    nombre: 'Sede Jockey - Santiago de Surco',
    direccion: 'Av. Javier Prado Este 4200, Surco, Lima',
    telefono: '+51 912 345 678',
    ciudad: 'Lima',
    esSedePrincipal: false
  },
  {
    id: 3,
    codigoTenant: 'TENANT-003-AREQUIPA',
    nombre: 'Sede Cayma - Arequipa',
    direccion: 'Av. Ejército 1020, Cayma, Arequipa',
    telefono: '+51 954 123 789',
    ciudad: 'Arequipa',
    esSedePrincipal: false
  }
];

export const mockCustomers: Customer[] = [
  {
    id: 1,
    tipoDocumento: 'DNI',
    numeroDocumento: '72839104',
    nombres: 'Mariana Sofia',
    apellidos: 'Valdivia Pastor',
    nombreCompleto: 'Mariana Sofia Valdivia Pastor',
    email: 'marianavaldivia@gala.pe',
    telefono: '+51 981 234 567',
    direccion: 'Calle Los Cedros 340, Depto 401, San Isidro',
    categoriaCliente: 'VIP',
    totalAlquileres: 5,
    calificacion: 5,
    fechaRegistro: '2025-03-15'
  },
  {
    id: 2,
    tipoDocumento: 'DNI',
    numeroDocumento: '45910283',
    nombres: 'Carlos Eduardo',
    apellidos: 'Mendoza Rivas',
    nombreCompleto: 'Carlos Eduardo Mendoza Rivas',
    email: 'carlos.mendoza@corp.pe',
    telefono: '+51 998 765 432',
    direccion: 'Av. El Sol 512, Miraflores',
    categoriaCliente: 'FRECUENTE',
    totalAlquileres: 3,
    calificacion: 4.8,
    fechaRegistro: '2025-06-20'
  },
  {
    id: 3,
    tipoDocumento: 'PASAPORTE',
    numeroDocumento: 'P8920192',
    nombres: 'Diego',
    apellidos: 'Quispe Morales',
    nombreCompleto: 'Diego Quispe Morales',
    email: 'diego.quispe@correo.pe',
    telefono: '+51 945 112 233',
    direccion: 'Av. El Golf Los Incas 302, Surco',
    categoriaCliente: 'VIP',
    totalAlquileres: 2,
    calificacion: 5.0,
    fechaRegistro: '2026-01-10'
  },
  {
    id: 4,
    tipoDocumento: 'DNI',
    numeroDocumento: '71029384',
    nombres: 'Fiorella Maria',
    apellidos: 'Bolognesi Vega',
    nombreCompleto: 'Fiorella Maria Bolognesi Vega',
    email: 'fbolognesi@gmail.com',
    telefono: '+51 977 112 233',
    direccion: 'Jr. Batalla de Junín 145, Barranco',
    categoriaCliente: 'REGULAR',
    totalAlquileres: 1,
    calificacion: 4.5,
    fechaRegistro: '2026-08-01'
  }
];

export const mockGarments: Garment[] = [
  {
    id: 1,
    codigoUnico: 'SKU-GAL-001',
    nombre: 'Vestido de Gala Esmeralda',
    descripcion: 'Vestido largo de noche en seda esmeralda con bordados dorados en pedrería fina.',
    color: 'Verde Esmeralda',
    talla: 'M',
    precioAlquiler: 280.00,
    precioVenta: 1200.00,
    depositoGarantia: 150.00,
    estado: 'DISPONIBLE',
    usosAcumulados: 3,
    maxUsosRecomendados: 12,
    horasTintoreriaBloqueo: 24,
    categoryName: 'Vestidos de Noche',
    imageUrl: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=800&auto=format&fit=crop'
  },
  {
    id: 2,
    codigoUnico: 'SKU-TER-002',
    nombre: 'Terno Entallado de Novio Champán',
    descripcion: 'Terno de gala de 3 piezas en lana fina con solapa en raso.',
    color: 'Champán / Marfil',
    talla: 'L',
    precioAlquiler: 250.00,
    precioVenta: 950.00,
    depositoGarantia: 120.00,
    estado: 'ALQUILADO',
    usosAcumulados: 5,
    maxUsosRecomendados: 10,
    horasTintoreriaBloqueo: 24,
    categoryName: 'Ternos de Gala',
    imageUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?q=80&w=800&auto=format&fit=crop'
  },
  {
    id: 3,
    codigoUnico: 'SKU-VES-003',
    nombre: 'Vestido Sirena Azul Noche',
    descripcion: 'Corte sirena con escote corazón y cola desmontable de tul satinado.',
    color: 'Azul Noche',
    talla: 'S',
    precioAlquiler: 320.00,
    precioVenta: 1400.00,
    depositoGarantia: 200.00,
    estado: 'EN_TINTORERIA',
    usosAcumulados: 11,
    maxUsosRecomendados: 10,
    horasTintoreriaBloqueo: 48,
    categoryName: 'Vestidos de Noche',
    imageUrl: 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?q=80&w=800&auto=format&fit=crop'
  },
  {
    id: 4,
    codigoUnico: 'SKU-SAG-004',
    nombre: 'Saco Esmoquin Terciopelo Vino',
    descripcion: 'Saco de terciopelo color vino con solapa en seda negra.',
    color: 'Vino',
    talla: 'M',
    precioAlquiler: 190.00,
    precioVenta: 750.00,
    depositoGarantia: 100.00,
    estado: 'DISPONIBLE',
    usosAcumulados: 4,
    maxUsosRecomendados: 15,
    horasTintoreriaBloqueo: 24,
    categoryName: 'Sacos y Trajes',
    imageUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=800&auto=format&fit=crop'
  },
  {
    id: 5,
    codigoUnico: 'SKU-ACC-005',
    nombre: 'Juego de Tiaras & Joyería Cristal Swarovski',
    descripcion: 'Set de tiara y pendientes de gala bañados en rodio con cristales.',
    color: 'Plata / Cristal',
    talla: 'MEDIDA_CUSTOM',
    precioAlquiler: 90.00,
    precioVenta: 350.00,
    depositoGarantia: 50.00,
    estado: 'DISPONIBLE',
    usosAcumulados: 2,
    maxUsosRecomendados: 25,
    horasTintoreriaBloqueo: 12,
    categoryName: 'Accesorios de Gala',
    imageUrl: 'https://images.unsplash.com/photo-1535632066927-ab7c91b60908?q=80&w=800&auto=format&fit=crop'
  }
];

export const mockOrders: Order[] = [
  {
    id: 101,
    codigoContrato: 'ORD-2026-9812',
    customerId: 1,
    clienteDocumento: '72839104',
    clienteNombreCompleto: 'Mariana Sofia Valdivia Pastor',
    clienteTelefono: '+51 981 234 567',
    storeId: 1,
    tipo: 'ALQUILAR',
    fechaEntregaAcordada: '2026-09-28T10:00:00',
    fechaDevolucionAcordada: '2026-10-01T18:00:00',
    subtotal: 280.00,
    montoGarantiaTotal: 150.00,
    descuentoGarantia: 0,
    montoPenalizacion: 0,
    montoTotal: 280.00,
    garantiaDevueltaNeta: 150.00,
    estado: 'EN_ALQUILAR',
    items: [
      {
        garmentId: 1,
        garmentName: 'Vestido de Gala Esmeralda',
        garmentSku: 'SKU-GAL-001',
        tipoItem: 'ALQUILAR',
        precioAplicado: 280.00,
        garantiaAplicada: 150.00
      }
    ]
  },
  {
    id: 102,
    codigoContrato: 'ORD-2026-7734',
    customerId: 2,
    clienteDocumento: '45910283',
    clienteNombreCompleto: 'Carlos Eduardo Mendoza Rivas',
    clienteTelefono: '+51 998 765 432',
    storeId: 1,
    tipo: 'ALQUILAR',
    fechaEntregaAcordada: '2026-09-25T12:00:00',
    fechaDevolucionAcordada: '2026-09-27T17:00:00',
    subtotal: 250.00,
    montoGarantiaTotal: 120.00,
    descuentoGarantia: 30.00,
    montoPenalizacion: 0,
    montoTotal: 250.00,
    garantiaDevueltaNeta: 90.00,
    estado: 'DEVUELTO_PENDIENTE_TINTORERIA',
    items: [
      {
        garmentId: 2,
        garmentName: 'Terno Entallado de Novio Champán',
        garmentSku: 'SKU-TER-002',
        tipoItem: 'ALQUILAR',
        precioAplicado: 250.00,
        garantiaAplicada: 120.00
      }
    ]
  }
];

export async function fetchGarmentsByStore(storeId: number = 1): Promise<Garment[]> {
  try {
    const res = await fetch(`${API_BASE}/garments/store/${storeId}`, { headers: getAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) return data;
    }
  } catch {
    console.warn('API error');
  }
  return mockGarments;
}

type RawRecord = Record<string, unknown>;

function asRecord(val: unknown): RawRecord | null {
  return typeof val === 'object' && val !== null ? (val as RawRecord) : null;
}

function normalizeCustomer(raw: unknown): Customer {
  const c = asRecord(raw) ?? {};
  const telObj = asRecord(c.telefono);
  const tel = telObj
    ? String(telObj.value || telObj.numeroFormateado || '')
    : (typeof c.telefono === 'string' ? c.telefono : '');

  const emailObj = asRecord(c.email);
  const emailStr = emailObj
    ? String(emailObj.email || '')
    : (typeof c.email === 'string' ? c.email : '');

  const docObj = asRecord(c.documentoIdentidad);
  const tipoDoc = (docObj
    ? String(docObj.tipo || 'DNI')
    : String(c.tipoDocumento || 'DNI')) as Customer['tipoDocumento'];

  const numDoc = docObj
    ? String(docObj.numero || '')
    : String(c.numeroDocumento || '');

  const npObj = asRecord(c.nombrePersona);
  const nombresRaw = typeof c.nombres === 'string'
    ? c.nombres
    : (npObj && typeof npObj.nombres === 'string' ? npObj.nombres : '');
  const apellidosRaw = typeof c.apellidos === 'string'
    ? c.apellidos
    : (npObj && typeof npObj.apellidos === 'string' ? npObj.apellidos : '');
  const nombreCompleto = (typeof c.nombreCompleto === 'string' && c.nombreCompleto)
    || `${nombresRaw} ${apellidosRaw}`.trim()
    || 'Cliente';

  const addrObj = asRecord(c.address);
  const direccionStr = addrObj
    ? `${addrObj.calle || ''}, ${addrObj.distrito || ''}`.trim()
    : (typeof c.direccion === 'string' ? c.direccion : 'San Isidro, Lima');

  return {
    id: Number(c.id || 0),
    tipoDocumento: tipoDoc,
    numeroDocumento: numDoc,
    nombres: nombresRaw || nombreCompleto.split(' ')[0] || 'Cliente',
    apellidos: apellidosRaw || nombreCompleto.split(' ').slice(1).join(' ') || '',
    nombreCompleto,
    email: emailStr,
    telefono: tel,
    direccion: direccionStr,
    categoriaCliente: (c.categoriaCliente || 'REGULAR') as Customer['categoriaCliente'],
    totalAlquileres: Number(c.totalAlquileres || 1),
    calificacion: Number(c.calificacion || 5.0),
    fechaRegistro: String(c.fechaRegistro || '2026-09-28')
  };
}

function normalizeStore(raw: unknown): Store {
  const s = asRecord(raw) ?? {};
  const telObj = asRecord(s.telefono);
  const tel = telObj
    ? String(telObj.value || telObj.numeroFormateado || '')
    : (typeof s.telefono === 'string' ? s.telefono : '');

  const addrObj = asRecord(s.address);
  const direccionStr = addrObj
    ? `${addrObj.calle || ''}, ${addrObj.distrito || ''}`.trim()
    : (typeof s.direccion === 'string' ? s.direccion : 'Lima, Perú');

  const id = Number(s.id || 0);
  return {
    id,
    codigoTenant: String(s.codigoTenant || `TENANT-00${id}`),
    nombre: String(s.nombre || s.nombreComercial || 'Sede Principal'),
    direccion: direccionStr,
    telefono: tel,
    ciudad: String(s.ciudad || (addrObj ? addrObj.departamento : 'Lima') || 'Lima'),
    esSedePrincipal: typeof s.esSedePrincipal === 'boolean' ? s.esSedePrincipal : (id === 1)
  };
}

function normalizeUser(raw: unknown): User {
  const u = asRecord(raw) ?? {};
  const emailObj = asRecord(u.email);
  const emailStr = emailObj
    ? String(emailObj.email || '')
    : (typeof u.email === 'string' ? u.email : '');

  const nombresRaw = typeof u.nombres === 'string' ? u.nombres : '';
  const apellidosRaw = typeof u.apellidos === 'string' ? u.apellidos : '';
  const nombreCompleto = (typeof u.nombreCompleto === 'string' && u.nombreCompleto)
    || `${nombresRaw} ${apellidosRaw}`.trim()
    || 'Usuario';

  const storeObj = asRecord(u.store);
  const id = Number(u.id || 0);
  const resolvedRole = (typeof u.rol === 'string' && u.rol)
    || (typeof u.uiRole === 'string' && u.uiRole)
    || (typeof u.globalRole === 'string' && u.globalRole)
    || 'VENDEDOR';
  return {
    id,
    username: String(u.username || emailStr.split('@')[0] || `user_${id}`),
    nombreCompleto,
    email: emailStr,
    rol: resolvedRole as User['rol'],
    storeId: Number(storeObj?.id || u.storeId || 1),
    storeNombre: String(storeObj?.nombreComercial || u.storeNombre || 'Sede Central'),
    activo: u.statusUser ? u.statusUser === 'ACTIVO' : u.activo !== false,
    mustChangePassword: u.mustChangePassword === true
  };
}

export async function fetchCustomers(): Promise<Customer[]> {
  try {
    const res = await fetch(`${API_BASE}/customers`, { headers: getAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.map(normalizeCustomer);
      }
    }
  } catch {
    console.warn('API error en customers');
  }
  return mockCustomers;
}

export async function fetchStores(): Promise<Store[]> {
  try {
    const res = await fetch(`${API_BASE}/stores`, { headers: getAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.map(normalizeStore);
      }
    }
  } catch {
    console.warn('API error en stores');
  }
  return mockStores;
}

export async function fetchUsers(): Promise<User[]> {
  try {
    const res = await fetch(`${API_BASE}/users`, { headers: getAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        return data.map(normalizeUser);
      }
    }
  } catch {
    console.warn('API error en users');
  }
  return mockUsers;
}

export async function fetchTailoringRecords(): Promise<TailoringRecord[]> {
  try {
    const res = await fetch(`${API_BASE}/tailoring`, { headers: getAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch {
    console.warn('API error en tailoring');
  }
  return mockTailoringRecords;
}

export async function processReturn(request: ReturnOrderRequest): Promise<{ success: boolean; message: string; [key: string]: unknown }> {
  const res = await fetch(`${API_BASE}/orders/return`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(request)
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo procesar la devolución'));
}

export async function createUserApi(user: CreateUserInput): Promise<User> {
  const res = await fetch(`${API_BASE}/users`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      username: user.username,
      nombres: user.nombreCompleto.split(' ')[0] || user.nombreCompleto,
      apellidos: user.nombreCompleto.split(' ').slice(1).join(' ') || 'IGAV',
      email: user.email,
      rol: user.rol,
      storeId: user.storeId,
      telefono: '+51999888777',
      tipoDocumento: 'DNI',
      numeroDocumento: `${Math.floor(10000000 + Math.random() * 90000000)}`,
      password: user.password,
      requirePasswordChange: user.requirePasswordChange
    })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeUser(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar el usuario en la base de datos'));
}

export async function toggleUserStatusApi(userId: number): Promise<User> {
  const res = await fetch(`${API_BASE}/users/${userId}/toggle-status`, {
    method: 'PATCH',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeUser(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar el estado del usuario'));
}

export async function activatePasswordApi(
  token: string,
  currentPassword: string,
  newPassword: string
): Promise<{
  token: string;
  email: string;
  nombreCompleto: string;
  rol: string;
  storeId: number;
  storeNombre: string;
  mustChangePassword: boolean;
}> {
  const res = await fetch(`${API_BASE}/auth/activate-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ currentPassword, newPassword })
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo activar la cuenta'));
}

export async function createCustomerApi(
  cust: Omit<Customer, 'id' | 'totalAlquileres' | 'calificacion' | 'fechaRegistro'>,
  storeId: number = 1
): Promise<Customer> {
  const cleanTel = (cust.telefono || '+51999888777').replace(/[\s\-()]/g, '');
  const res = await fetch(`${API_BASE}/customers`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      nombres: cust.nombres || cust.nombreCompleto.split(' ')[0] || cust.nombreCompleto,
      apellidos: cust.apellidos || cust.nombreCompleto.split(' ').slice(1).join(' ') || 'Cliente',
      tipoDocumento: cust.tipoDocumento || 'DNI',
      numeroDocumento: cust.numeroDocumento,
      email: cust.email,
      telefono: cleanTel.match(/^\+?\d{9,12}$/) ? cleanTel : '+51999888777',
      direccion: cust.direccion,
      branchId: storeId,
      storeId
    })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeCustomer(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar el cliente en la base de datos'));
}

export async function createStoreApi(store: Omit<Store, 'id'>): Promise<Store> {
  const res = await fetch(`${API_BASE}/stores`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      codigoTenant: store.codigoTenant,
      nombreComercial: store.nombre,
      razonSocial: `${store.nombre} S.A.C.`,
      ruc: `2060${Math.floor(1000000 + Math.random() * 9000000)}`,
      email: `contacto@${store.codigoTenant.toLowerCase()}.pe`,
      telefono: store.telefono,
      direccion: store.direccion,
      ciudad: store.ciudad
    })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeStore(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar la sede en la base de datos'));
}

export async function createGarmentApi(
  garment: Omit<Garment, 'id' | 'usosAcumulados' | 'estado'>,
  storeId: number = 1
): Promise<Garment> {
  const res = await fetch(`${API_BASE}/garments`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ ...garment, storeId })
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar la prenda en la base de datos'));
}

export async function releaseGarmentApi(garmentId: number): Promise<Garment> {
  const res = await fetch(`${API_BASE}/garments/${garmentId}/release`, {
    method: 'PATCH',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo aprobar la limpieza de la prenda'));
}

export async function resetGarmentWearApi(garmentId: number): Promise<Garment> {
  const res = await fetch(`${API_BASE}/garments/${garmentId}/reset-wear`, {
    method: 'PATCH',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo reiniciar el contador de usos'));
}

export async function retireGarmentApi(garmentId: number): Promise<Garment> {
  const res = await fetch(`${API_BASE}/garments/${garmentId}/retire`, {
    method: 'PATCH',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo retirar la prenda'));
}

export async function createTailoringApi(record: Omit<TailoringRecord, 'id'>): Promise<TailoringRecord> {
  const res = await fetch(`${API_BASE}/tailoring`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(record)
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar la ficha de sastrería'));
}

export async function updateTailoringStatusApi(recordId: number, estado: TailoringStatus): Promise<TailoringRecord> {
  const res = await fetch(`${API_BASE}/tailoring/${recordId}/status`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ estado })
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar el estado de sastrería'));
}

export async function fetchOrders(): Promise<Order[]> {
  try {
    const res = await fetch(`${API_BASE}/orders`, { headers: getAuthHeaders() });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        if (data.length === 0) return [];
        return data.map((rawOrder: unknown): Order => {
          const o = asRecord(rawOrder) ?? {};
          return {
            id: Number(o.id || 0),
            codigoContrato: String(o.codigoContrato || ''),
            customerId: o.customerId != null ? Number(o.customerId) : undefined,
            clienteDocumento: String(o.clienteDocumento || '71029384'),
            clienteNombreCompleto: String(o.clienteNombreCompleto || o.clienteNombre || 'Cliente Registrado'),
            clienteTelefono: String(o.clienteTelefono || '+51 987 654 321'),
            storeId: Number(o.storeId || 1),
            tipo: (o.tipo === 'ALQUILER' ? 'ALQUILAR' : (o.tipo || 'ALQUILAR')) as Order['tipo'],
            fechaEntregaAcordada: typeof o.fechaEntregaAcordada === 'string' ? o.fechaEntregaAcordada.split('T')[0] : '2026-09-28',
            fechaDevolucionAcordada: typeof o.fechaDevolucionAcordada === 'string' ? o.fechaDevolucionAcordada.split('T')[0] : '2026-10-01',
            subtotal: Number(o.subtotal || 0),
            montoGarantiaTotal: Number(o.montoGarantiaTotal || 0),
            descuentoGarantia: Number(o.descuentoGarantia || 0),
            montoPenalizacion: Number(o.montoPenalizacion || 0),
            montoTotal: Number(o.montoTotal || 0),
            garantiaDevueltaNeta: Number(o.garantiaDevueltaNeta || 0),
            estado: (o.estado === 'EN_ALQUILER' ? 'EN_ALQUILAR' : (o.estado || 'CONFIRMADA')) as Order['estado'],
            metodoPago: 'TARJETA_CREDITO_DEBITO',
            items: Array.isArray(o.items) && o.items.length > 0
              ? o.items.map((rawItem: unknown): OrderItem => {
                  const i = asRecord(rawItem) ?? {};
                  return {
                    garmentId: Number(i.garmentId || 0),
                    garmentName: String(i.garmentName || 'Prenda de Gala'),
                    garmentSku: String(i.garmentSku || 'SKU-GAL'),
                    tipoItem: (i.tipoItem || 'ALQUILAR') as OrderItem['tipoItem'],
                    precioAplicado: Number(i.precioAplicado || 0),
                    garantiaAplicada: Number(i.garantiaAplicada || 0)
                  };
                })
              : []
          };
        });
      }
    }
  } catch (e) {
    console.warn('API error en orders', e);
  }
  return mockOrders;
}

export async function createOrderApi(order: Order): Promise<Order> {
  const fEntrega = order.fechaEntregaAcordada.includes('T')
    ? order.fechaEntregaAcordada
    : `${order.fechaEntregaAcordada}T10:00:00`;
  const fDevolucion = order.fechaDevolucionAcordada.includes('T')
    ? order.fechaDevolucionAcordada
    : `${order.fechaDevolucionAcordada}T18:00:00`;

  const res = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      storeId: order.storeId || 1,
      customerId: order.customerId || 1,
      tipo: 'ALQUILER',
      fechaEntregaAcordada: fEntrega,
      fechaDevolucionAcordada: fDevolucion,
      observaciones: `Contrato de Alquiler de Gala ${order.codigoContrato}`,
      items: (order.items || []).map(i => ({
        garmentId: i.garmentId,
        tipoItem: i.tipoItem === 'VENTA' ? 'VENTA' : 'ALQUILER',
        precioAplicado: i.precioAplicado,
        garantiaAplicada: i.garantiaAplicada
      })),
      createdBy: 'SYSTEM'
    })
  });

  if (res.ok) {
    const data = await res.json();
    return {
      ...order,
      id: data.id || order.id,
      codigoContrato: data.codigoContrato || order.codigoContrato,
      clienteNombreCompleto: data.clienteNombreCompleto || order.clienteNombreCompleto,
      subtotal: Number(data.subtotal || order.subtotal),
      montoGarantiaTotal: Number(data.montoGarantiaTotal || order.montoGarantiaTotal),
      montoTotal: Number(data.montoTotal || order.montoTotal),
      items: Array.isArray(data.items) && data.items.length > 0
        ? data.items.map((rawItem: unknown): OrderItem => {
            const i = asRecord(rawItem) ?? {};
            return {
              garmentId: Number(i.garmentId || 0),
              garmentName: String(i.garmentName || 'Prenda de Gala'),
              garmentSku: String(i.garmentSku || 'SKU-GAL'),
              tipoItem: (i.tipoItem || 'ALQUILAR') as OrderItem['tipoItem'],
              precioAplicado: Number(i.precioAplicado || 0),
              garantiaAplicada: Number(i.garantiaAplicada || 0)
            };
          })
        : order.items
    };
  } else {
    const errData = await res.json().catch(() => null);
    const msg = errData?.message || `Error del servidor HTTP ${res.status} al registrar orden`;
    throw new Error(msg);
  }
}

/**
 * Descarga el reporte ejecutivo de contratos de alquiler en formato Microsoft Excel (.xlsx)
 * generado directamente en el backend mediante Apache POI.
 */
export async function downloadRentalsExcelReport(): Promise<void> {
  const url = `${API_BASE}/reports/rentals/excel`;
  const res = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders()
  });

  if (!res.ok) {
    throw new Error(`Error HTTP ${res.status} al descargar reporte Excel de alquileres`);
  }

  const blob = await res.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = `reporte_alquileres_igav_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(downloadUrl);
}

/**
 * Descarga el reporte de inventario de vestidos en formato Microsoft Excel (.xlsx).
 */
export async function downloadInventoryExcelReport(): Promise<void> {
  const url = `${API_BASE}/reports/inventory/excel`;
  const res = await fetch(url, {
    method: 'GET',
    headers: getAuthHeaders()
  });

  if (!res.ok) {
    throw new Error(`Error HTTP ${res.status} al descargar reporte Excel de inventario`);
  }

  const blob = await res.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = `reporte_inventario_igav_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(downloadUrl);
}
