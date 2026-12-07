import { Garment, GarmentRecommendation, Order, Customer, CustomerMeasurements, QrLookupResult, Store, User, CreateUserInput, TailoringRecord, TailoringStatus, ReturnOrderRequest, OrderItem, SizeStockEntry } from './types';
export type { Garment, GarmentRecommendation, Order, Customer, CustomerMeasurements, QrLookupResult, Store, User, CreateUserInput, TailoringRecord, TailoringStatus, ReturnOrderRequest, GarmentStatus, SizeStockEntry } from './types';

export const API_BASE = (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_API_URL) 
  ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1` 
  : 'http://localhost:8080/api/v1';

export interface DashboardCounts {
  garmentsCount: number;
  laundryCount: number;
  rotationAlertCount: number;
  customersCount: number;
  usersCount: number;
  pendingTailoringCount: number;
  activeOrdersCount: number;
}

export interface DocumentLookupResult {
  found: boolean;
  alreadyRegistered: boolean;
  existingCustomerId?: number | null;
  tipoDocumento: 'DNI' | 'RUC';
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  nombreCompleto: string;
  direccion: string;
  email: string;
  telefono: string;
  estadoSunat?: string;
  condicionSunat?: string;
  source: string;
}

function notifyIfUnauthorized(res: Response): void {
  if (res.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('igav:unauthorized'));
  }
}

async function extractErrorMessage(res: Response, fallback: string): Promise<string> {
  notifyIfUnauthorized(res);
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

export async function fetchDashboardCounts(): Promise<DashboardCounts | null> {
  try {
    const res = await fetch(`${API_BASE}/dashboard/counts`, { headers: getAuthHeaders() });
    notifyIfUnauthorized(res);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    console.warn('API error en dashboard/counts');
  }
  return null;
}

export async function fetchGarmentsByStore(storeId: number = 1): Promise<Garment[]> {
  try {
    const res = await fetch(`${API_BASE}/garments/store/${storeId}`, { headers: getAuthHeaders() });
    notifyIfUnauthorized(res);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch {
    console.warn('API error en garments');
  }
  return [];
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

  let parsedMedidas: CustomerMeasurements | undefined = undefined;
  let metaObj = asRecord(c.metadata);
  if (!metaObj && typeof c.metadata === 'string' && c.metadata.trim()) {
    try {
      metaObj = asRecord(JSON.parse(c.metadata));
    } catch {
      metaObj = null;
    }
  }
  const rawMedidas = metaObj ? asRecord(metaObj.medidas) : null;
  if (rawMedidas) {
    parsedMedidas = {
      bustoCm: rawMedidas.bustoCm != null ? Number(rawMedidas.bustoCm) : undefined,
      cinturaCm: rawMedidas.cinturaCm != null ? Number(rawMedidas.cinturaCm) : undefined,
      caderaCm: rawMedidas.caderaCm != null ? Number(rawMedidas.caderaCm) : undefined,
      alturaConTaconCm: rawMedidas.alturaConTaconCm != null ? Number(rawMedidas.alturaConTaconCm) : undefined,
      hombroCm: rawMedidas.hombroCm != null ? Number(rawMedidas.hombroCm) : undefined,
      largoMangaCm: rawMedidas.largoMangaCm != null ? Number(rawMedidas.largoMangaCm) : undefined,
      bastaPantalonCm: rawMedidas.bastaPantalonCm != null ? Number(rawMedidas.bastaPantalonCm) : undefined,
      talleSacoCm: rawMedidas.talleSacoCm != null ? Number(rawMedidas.talleSacoCm) : undefined,
      notasCalce: typeof rawMedidas.notasCalce === 'string' ? rawMedidas.notasCalce : undefined,
      updatedAt: typeof rawMedidas.updatedAt === 'string' ? rawMedidas.updatedAt : undefined,
    };
  }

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
    fechaRegistro: String(c.fechaRegistro || '2026-09-28'),
    activo: c.clientStatus ? c.clientStatus === 'ACTIVE' : true,
    medidas: parsedMedidas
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
    esSedePrincipal: typeof s.esSedePrincipal === 'boolean' ? s.esSedePrincipal : (id === 1),
    activo: typeof s.activo === 'boolean' ? s.activo : true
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
    notifyIfUnauthorized(res);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map(normalizeCustomer);
      }
    }
  } catch {
    console.warn('API error en customers');
  }
  return [];
}

export async function fetchStores(): Promise<Store[]> {
  try {
    const res = await fetch(`${API_BASE}/stores`, { headers: getAuthHeaders() });
    notifyIfUnauthorized(res);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map(normalizeStore);
      }
    }
  } catch {
    console.warn('API error en stores');
  }
  return [];
}

export async function fetchUsers(): Promise<User[]> {
  try {
    const res = await fetch(`${API_BASE}/users`, { headers: getAuthHeaders() });
    notifyIfUnauthorized(res);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map(normalizeUser);
      }
    }
  } catch {
    console.warn('API error en users');
  }
  return [];
}

export async function fetchTailoringRecords(): Promise<TailoringRecord[]> {
  try {
    const res = await fetch(`${API_BASE}/tailoring`, { headers: getAuthHeaders() });
    notifyIfUnauthorized(res);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) return data;
    }
  } catch {
    console.warn('API error en tailoring');
  }
  return [];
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

export async function updateUserApi(
  userId: number,
  payload: { username: string; nombreCompleto: string; email: string; rol: User['rol']; storeId: number }
): Promise<User> {
  const cleanName = payload.nombreCompleto.trim();
  const parts = cleanName.split(/\s+/);
  const nombres = parts[0] || cleanName;
  const apellidos = parts.slice(1).join(' ') || 'IGAV';

  const res = await fetch(`${API_BASE}/users/${userId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      username: payload.username,
      nombres,
      apellidos,
      email: payload.email,
      rol: payload.rol,
      storeId: payload.storeId
    })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeUser(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar el usuario'));
}

export async function resetUserPasswordApi(
  userId: number,
  newPassword: string,
  requirePasswordChange: boolean
): Promise<User> {
  const res = await fetch(`${API_BASE}/users/${userId}/password`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ newPassword, requirePasswordChange })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeUser(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo restablecer la contraseña del usuario'));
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
      branchId: storeId
    })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeCustomer(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar el cliente en la base de datos'));
}

export async function updateCustomerApi(
  customerId: number,
  cust: Partial<Customer>
): Promise<Customer> {
  const cleanTel = cust.telefono ? cust.telefono.replace(/[\s\-()]/g, '') : undefined;
  const res = await fetch(`${API_BASE}/customers/${customerId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      nombres: cust.nombres,
      apellidos: cust.apellidos,
      nombreCompleto: cust.nombreCompleto,
      tipoDocumento: cust.tipoDocumento,
      numeroDocumento: cust.numeroDocumento,
      email: cust.email,
      telefono: cleanTel && cleanTel.match(/^\+?\d{9,12}$/) ? cleanTel : cust.telefono,
      direccion: cust.direccion,
      activo: cust.activo
    })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeCustomer(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar el cliente'));
}

export async function deleteCustomerApi(
  customerId: number
): Promise<{ deleted: boolean; deactivated: boolean; id?: number; message: string; customer?: Customer }> {
  const res = await fetch(`${API_BASE}/customers/${customerId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    const data = await res.json();
    return {
      deleted: Boolean(data.deleted),
      deactivated: Boolean(data.deactivated),
      id: data.id != null ? Number(data.id) : customerId,
      message: String(data.message || 'Operación completada.'),
      customer: data.customer ? normalizeCustomer(data.customer) : undefined
    };
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo eliminar el cliente'));
}

export async function lookupDocumentApi(
  tipo: 'DNI' | 'RUC',
  numero: string
): Promise<DocumentLookupResult> {
  const res = await fetch(
    `${API_BASE}/customers/lookup?tipo=${encodeURIComponent(tipo)}&numero=${encodeURIComponent(numero)}`,
    { headers: getAuthHeaders() }
  );
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo consultar el documento'));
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

export async function updateStoreApi(
  storeId: number,
  store: Partial<Store>
): Promise<Store> {
  const res = await fetch(`${API_BASE}/stores/${storeId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      codigoTenant: store.codigoTenant,
      nombreComercial: store.nombre,
      nombre: store.nombre,
      telefono: store.telefono,
      direccion: store.direccion,
      ciudad: store.ciudad,
      activo: store.activo
    })
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeStore(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar la sede'));
}

export async function deleteStoreApi(
  storeId: number
): Promise<{ deleted: boolean; deactivated: boolean; id?: number; message: string; store?: Store }> {
  const res = await fetch(`${API_BASE}/stores/${storeId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    const data = await res.json();
    return {
      deleted: Boolean(data.deleted),
      deactivated: Boolean(data.deactivated),
      id: data.id != null ? Number(data.id) : storeId,
      message: String(data.message || 'Operación completada.'),
      store: data.store ? normalizeStore(data.store) : undefined
    };
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo eliminar la sede'));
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

export async function createGarmentBatchApi(
  payload: {
    nombre: string;
    descripcion: string;
    color: string;
    precioAlquiler: number;
    precioVenta?: number;
    depositoGarantia: number;
    maxUsosRecomendados: number;
    horasTintoreriaBloqueo: number;
    categoryName?: string;
    imageUrl?: string;
    tallasStock: SizeStockEntry[];
  },
  storeId: number = 1
): Promise<Garment[]> {
  const res = await fetch(`${API_BASE}/garments/batch`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ ...payload, storeId })
  });
  if (res.ok) {
    const data = await res.json();
    return Array.isArray(data?.items) ? (data.items as Garment[]) : [];
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar el lote de tallas'));
}

export async function addGarmentUnitsApi(
  baseGarmentId: number,
  tallasStock: SizeStockEntry[],
  color?: string
): Promise<Garment[]> {
  const res = await fetch(`${API_BASE}/garments/${baseGarmentId}/add-units`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ tallasStock, color })
  });
  if (res.ok) {
    const data = await res.json();
    return Array.isArray(data?.items) ? (data.items as Garment[]) : [];
  }
  throw new Error(await extractErrorMessage(res, 'No se pudieron agregar las unidades al modelo'));
}

export async function fetchNextGarmentCodeApi(): Promise<string> {
  const res = await fetch(`${API_BASE}/garments/next-code`, {
    headers: getAuthHeaders()
  });
  if (res.ok) {
    const data = await res.json();
    if (typeof data?.nextCode === 'string' && data.nextCode.trim()) {
      return data.nextCode.trim();
    }
  }
  throw new Error('No se pudo obtener el siguiente código correlativo');
}

export async function updateGarmentApi(
  garmentId: number,
  payload: Partial<Garment>
): Promise<Garment> {
  const res = await fetch(`${API_BASE}/garments/${garmentId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar la prenda'));
}

export async function deleteGarmentApi(
  garmentId: number
): Promise<{ deleted: boolean; retired: boolean; id?: number; message: string; garment?: Garment }> {
  const res = await fetch(`${API_BASE}/garments/${garmentId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo eliminar la prenda'));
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

export async function updateTailoringApi(
  recordId: number,
  payload: Partial<TailoringRecord>
): Promise<TailoringRecord> {
  const res = await fetch(`${API_BASE}/tailoring/${recordId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar la ficha de sastrería'));
}

export async function deleteTailoringApi(
  recordId: number
): Promise<{ deleted: boolean; id?: number; message: string }> {
  const res = await fetch(`${API_BASE}/tailoring/${recordId}`, {
    method: 'DELETE',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo eliminar la ficha de sastrería'));
}

export async function updateOrderApi(
  orderId: number,
  payload: {
    fechaEntregaAcordada?: string;
    fechaDevolucionAcordada?: string;
    grupoEvento?: string;
    fechaEvento?: string;
    observaciones?: string;
  }
): Promise<Order> {
  const fEntrega = payload.fechaEntregaAcordada
    ? (payload.fechaEntregaAcordada.includes('T')
        ? payload.fechaEntregaAcordada
        : `${payload.fechaEntregaAcordada}T10:00:00`)
    : undefined;
  const fDevolucion = payload.fechaDevolucionAcordada
    ? (payload.fechaDevolucionAcordada.includes('T')
        ? payload.fechaDevolucionAcordada
        : `${payload.fechaDevolucionAcordada}T18:00:00`)
    : undefined;

  const res = await fetch(`${API_BASE}/orders/${orderId}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      ...payload,
      fechaEntregaAcordada: fEntrega,
      fechaDevolucionAcordada: fDevolucion
    })
  });
  if (res.ok) {
    const o = asRecord(await res.json()) ?? {};
    return {
      id: Number(o.id || orderId),
      codigoContrato: String(o.codigoContrato || ''),
      customerId: o.customerId != null ? Number(o.customerId) : undefined,
      clienteDocumento: typeof o.clienteDocumento === 'string' ? o.clienteDocumento : undefined,
      clienteNombreCompleto: String(o.clienteNombreCompleto || 'Cliente'),
      clienteTelefono: typeof o.clienteTelefono === 'string' ? o.clienteTelefono : undefined,
      storeId: Number(o.storeId || 1),
      tipo: (o.tipo === 'ALQUILER' ? 'ALQUILAR' : (o.tipo || 'ALQUILAR')) as Order['tipo'],
      fechaEntregaAcordada:
        typeof o.fechaEntregaAcordada === 'string' ? o.fechaEntregaAcordada.split('T')[0] : '',
      fechaDevolucionAcordada:
        typeof o.fechaDevolucionAcordada === 'string' ? o.fechaDevolucionAcordada.split('T')[0] : '',
      subtotal: Number(o.subtotal || 0),
      montoGarantiaTotal: Number(o.montoGarantiaTotal || 0),
      descuentoGarantia: Number(o.descuentoGarantia || 0),
      montoPenalizacion: Number(o.montoPenalizacion || 0),
      montoTotal: Number(o.montoTotal || 0),
      garantiaDevueltaNeta: Number(o.garantiaDevueltaNeta || 0),
      estado: (o.estado === 'EN_ALQUILER' ? 'EN_ALQUILAR' : (o.estado || 'CONFIRMADA')) as Order['estado'],
      grupoEvento: typeof o.grupoEvento === 'string' ? o.grupoEvento : undefined,
      fechaEvento: typeof o.fechaEvento === 'string' ? o.fechaEvento : undefined,
      descuentoPack: o.descuentoPack != null ? Number(o.descuentoPack) : 0,
      seguroDanos: o.seguroDanos != null ? Number(o.seguroDanos) : 0,
      tieneSeguroDanos: o.tieneSeguroDanos === true,
      montoAdelanto: o.montoAdelanto != null ? Number(o.montoAdelanto) : undefined,
      saldoPendiente: o.saldoPendiente != null ? Number(o.saldoPendiente) : 0,
      firmaClienteDataUrl: typeof o.firmaClienteDataUrl === 'string' ? o.firmaClienteDataUrl : undefined,
      evidenciaFotos: Array.isArray(o.evidenciaFotos) ? o.evidenciaFotos.filter((p): p is string => typeof p === 'string') : [],
      items: Array.isArray(o.items)
        ? o.items.map((rawItem: unknown): OrderItem => {
            const it = asRecord(rawItem) ?? {};
            return {
              garmentId: Number(it.garmentId || 0),
              garmentName: String(it.garmentName || 'Prenda de Gala'),
              garmentSku: String(it.garmentSku || 'SKU-GAL'),
              tipoItem: (it.tipoItem || 'ALQUILAR') as OrderItem['tipoItem'],
              precioAplicado: Number(it.precioAplicado || 0),
              garantiaAplicada: Number(it.garantiaAplicada || 0)
            };
          })
        : []
    };
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo actualizar el contrato'));
}

export async function cancelOrderApi(
  orderId: number
): Promise<{ success: boolean; message: string; order: Order }> {
  const res = await fetch(`${API_BASE}/orders/${orderId}/cancel`, {
    method: 'PATCH',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    const data = await res.json();
    const o = asRecord(data.order) ?? {};
    return {
      success: Boolean(data.success),
      message: String(data.message || 'Contrato anulado correctamente.'),
      order: {
        id: Number(o.id || orderId),
        codigoContrato: String(o.codigoContrato || ''),
        customerId: o.customerId != null ? Number(o.customerId) : undefined,
        clienteDocumento: typeof o.clienteDocumento === 'string' ? o.clienteDocumento : undefined,
        clienteNombreCompleto: String(o.clienteNombreCompleto || 'Cliente'),
        clienteTelefono: typeof o.clienteTelefono === 'string' ? o.clienteTelefono : undefined,
        storeId: Number(o.storeId || 1),
        tipo: (o.tipo === 'ALQUILER' ? 'ALQUILAR' : (o.tipo || 'ALQUILAR')) as Order['tipo'],
        fechaEntregaAcordada:
          typeof o.fechaEntregaAcordada === 'string' ? o.fechaEntregaAcordada.split('T')[0] : '',
        fechaDevolucionAcordada:
          typeof o.fechaDevolucionAcordada === 'string' ? o.fechaDevolucionAcordada.split('T')[0] : '',
        subtotal: Number(o.subtotal || 0),
        montoGarantiaTotal: Number(o.montoGarantiaTotal || 0),
        descuentoGarantia: Number(o.descuentoGarantia || 0),
        montoPenalizacion: Number(o.montoPenalizacion || 0),
        montoTotal: Number(o.montoTotal || 0),
        garantiaDevueltaNeta: Number(o.garantiaDevueltaNeta || 0),
        estado: (o.estado === 'EN_ALQUILER' ? 'EN_ALQUILAR' : (o.estado || 'CANCELADA')) as Order['estado'],
        grupoEvento: typeof o.grupoEvento === 'string' ? o.grupoEvento : undefined,
        fechaEvento: typeof o.fechaEvento === 'string' ? o.fechaEvento : undefined,
        descuentoPack: o.descuentoPack != null ? Number(o.descuentoPack) : 0,
        seguroDanos: o.seguroDanos != null ? Number(o.seguroDanos) : 0,
        tieneSeguroDanos: o.tieneSeguroDanos === true,
        montoAdelanto: o.montoAdelanto != null ? Number(o.montoAdelanto) : undefined,
        saldoPendiente: o.saldoPendiente != null ? Number(o.saldoPendiente) : 0,
        firmaClienteDataUrl: typeof o.firmaClienteDataUrl === 'string' ? o.firmaClienteDataUrl : undefined,
        evidenciaFotos: Array.isArray(o.evidenciaFotos) ? o.evidenciaFotos.filter((p): p is string => typeof p === 'string') : [],
        items: Array.isArray(o.items)
          ? o.items.map((rawItem: unknown): OrderItem => {
              const it = asRecord(rawItem) ?? {};
              return {
                garmentId: Number(it.garmentId || 0),
                garmentName: String(it.garmentName || 'Prenda de Gala'),
                garmentSku: String(it.garmentSku || 'SKU-GAL'),
                tipoItem: (it.tipoItem || 'ALQUILAR') as OrderItem['tipoItem'],
                precioAplicado: Number(it.precioAplicado || 0),
                garantiaAplicada: Number(it.garantiaAplicada || 0)
              };
            })
          : []
      }
    };
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo anular el contrato'));
}

export async function fetchOrders(): Promise<Order[]> {
  try {
    const res = await fetch(`${API_BASE}/orders`, { headers: getAuthHeaders() });
    notifyIfUnauthorized(res);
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
            grupoEvento: typeof o.grupoEvento === 'string' ? o.grupoEvento : undefined,
            fechaEvento: typeof o.fechaEvento === 'string' ? o.fechaEvento : undefined,
            descuentoPack: o.descuentoPack != null ? Number(o.descuentoPack) : 0,
            seguroDanos: o.seguroDanos != null ? Number(o.seguroDanos) : 0,
            tieneSeguroDanos: o.tieneSeguroDanos === true,
            montoAdelanto: o.montoAdelanto != null ? Number(o.montoAdelanto) : undefined,
            saldoPendiente: o.saldoPendiente != null ? Number(o.saldoPendiente) : 0,
            firmaClienteDataUrl: typeof o.firmaClienteDataUrl === 'string' ? o.firmaClienteDataUrl : undefined,
            evidenciaFotos: Array.isArray(o.evidenciaFotos) ? o.evidenciaFotos.filter((p): p is string => typeof p === 'string') : [],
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
  return [];
}

export async function createOrderApi(order: Order): Promise<Order> {
  const fEntrega = order.fechaEntregaAcordada.includes('T')
    ? order.fechaEntregaAcordada
    : `${order.fechaEntregaAcordada}T10:00:00`;
  const fDevolucion = order.fechaDevolucionAcordada.includes('T')
    ? order.fechaDevolucionAcordada
    : `${order.fechaDevolucionAcordada}T18:00:00`;

  const resolvedApiTipo =
    order.tipo === 'VENTA' ? 'VENTA' : order.tipo === 'MIXTO' ? 'MIXTO' : 'ALQUILER';
  const orderObservation =
    resolvedApiTipo === 'VENTA'
      ? `Contrato de Compraventa de Gala ${order.codigoContrato}`
      : resolvedApiTipo === 'MIXTO'
      ? `Contrato de Alquiler y Compra ${order.codigoContrato}`
      : `Contrato de Alquiler de Gala ${order.codigoContrato}`;

  const res = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({
      storeId: order.storeId || 1,
      customerId: order.customerId || 1,
      tipo: resolvedApiTipo,
      fechaEntregaAcordada: fEntrega,
      fechaDevolucionAcordada: fDevolucion,
      observaciones: orderObservation,
      grupoEvento: order.grupoEvento,
      fechaEvento: order.fechaEvento,
      descuentoPack: order.descuentoPack,
      seguroDanos: order.seguroDanos,
      montoAdelanto: order.montoAdelanto,
      firmaClienteDataUrl: order.firmaClienteDataUrl,
      items: (order.items || []).map(i => ({
        garmentId: i.garmentId,
        tipoItem: i.tipoItem === 'VENTA' ? 'VENTA' : 'ALQUILER',
        precioAplicado: i.precioAplicado,
        garantiaAplicada: i.tipoItem === 'VENTA' ? 0 : i.garantiaAplicada
      })),
      createdBy: 'SYSTEM'
    })
  });

  if (res.ok) {
    const data = await res.json();
    const mappedTipo = (
      data.tipo === 'ALQUILER' ? 'ALQUILAR' : (data.tipo || order.tipo)
    ) as Order['tipo'];
    const mappedEstado = (
      data.estado === 'EN_ALQUILER' ? 'EN_ALQUILAR' : (data.estado || order.estado)
    ) as Order['estado'];
    return {
      ...order,
      id: data.id || order.id,
      codigoContrato: data.codigoContrato || order.codigoContrato,
      clienteNombreCompleto: data.clienteNombreCompleto || order.clienteNombreCompleto,
      tipo: mappedTipo,
      estado: mappedEstado,
      subtotal: data.subtotal != null ? Number(data.subtotal) : order.subtotal,
      montoGarantiaTotal:
        data.montoGarantiaTotal != null ? Number(data.montoGarantiaTotal) : order.montoGarantiaTotal,
      montoTotal: data.montoTotal != null ? Number(data.montoTotal) : order.montoTotal,
      grupoEvento: typeof data.grupoEvento === 'string' ? data.grupoEvento : order.grupoEvento,
      fechaEvento: typeof data.fechaEvento === 'string' ? data.fechaEvento : order.fechaEvento,
      descuentoPack: data.descuentoPack != null ? Number(data.descuentoPack) : (order.descuentoPack || 0),
      seguroDanos: data.seguroDanos != null ? Number(data.seguroDanos) : (order.seguroDanos || 0),
      tieneSeguroDanos: data.tieneSeguroDanos === true || Boolean(order.seguroDanos && order.seguroDanos > 0),
      montoAdelanto: data.montoAdelanto != null ? Number(data.montoAdelanto) : order.montoAdelanto,
      saldoPendiente: data.saldoPendiente != null ? Number(data.saldoPendiente) : (order.saldoPendiente || 0),
      firmaClienteDataUrl: typeof data.firmaClienteDataUrl === 'string' ? data.firmaClienteDataUrl : order.firmaClienteDataUrl,
      evidenciaFotos: Array.isArray(data.evidenciaFotos) ? data.evidenciaFotos : [],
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
    throw new Error(await extractErrorMessage(res, 'Error del servidor al registrar orden'));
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
    throw new Error(await extractErrorMessage(res, 'Error al descargar reporte Excel de alquileres'));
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
    throw new Error(await extractErrorMessage(res, 'Error al descargar reporte Excel de inventario'));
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

// ============================================================================
// WhatsApp (Baileys): Vinculación por QR / Código, Boletas PDF y Avisos
// ============================================================================

export interface WhatsAppRecentMessage {
  id: string;
  timestamp: string;
  phone: string;
  contractCode: string;
  type: string;
  pdfAttached: boolean;
  mode: string;
}

export interface WhatsAppStatus {
  status: 'DISCONNECTED' | 'CONNECTING' | 'WAITING_QR' | 'PAIRING_CODE' | 'CONNECTED' | 'OFFLINE';
  engine: string;
  reachable: boolean;
  hasQr: boolean;
  qrDataUrl: string | null;
  pairingCode: string | null;
  connectedPhone: string | null;
  connectedName: string | null;
  lastError: string | null;
  recentMessages: WhatsAppRecentMessage[];
  timestamp?: string;
}

export async function getWhatsAppStatusApi(): Promise<WhatsAppStatus> {
  const res = await fetch(`${API_BASE}/whatsapp/status`, {
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo consultar el estado de WhatsApp'));
}

export async function connectWhatsAppQrApi(forceReset: boolean = false): Promise<WhatsAppStatus> {
  const res = await fetch(`${API_BASE}/whatsapp/connect`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ forceReset })
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo generar el código QR de WhatsApp'));
}

export async function requestWhatsAppPairingCodeApi(phone: string): Promise<WhatsAppStatus & { success?: boolean; phone?: string }> {
  const res = await fetch(`${API_BASE}/whatsapp/pairing-code`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ phone })
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo generar el código de 8 dígitos'));
}

export async function disconnectWhatsAppApi(): Promise<WhatsAppStatus> {
  const res = await fetch(`${API_BASE}/whatsapp/disconnect`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo desvincular la sesión de WhatsApp'));
}

export async function sendWhatsAppTestApi(
  phone: string,
  message?: string
): Promise<{ success: boolean; mode: string; phone: string }> {
  const res = await fetch(`${API_BASE}/whatsapp/test`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ phone, message })
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo enviar el mensaje de prueba'));
}

export async function runWhatsAppRemindersApi(): Promise<{
  eligible: number;
  connected: boolean;
  sent: number;
  skipped: number;
  message: string;
}> {
  const res = await fetch(`${API_BASE}/whatsapp/reminders/run`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudieron ejecutar los recordatorios de vencimiento'));
}

export async function sendWhatsAppAlertApi(payload: {
  phone: string;
  type: 'EVENT_REMINDER' | 'RETURN_ALERT' | 'CONTRACT_CONFIRMATION';
  clientName: string;
  clientDocument?: string;
  contractCode: string;
  date: string;
  eventDate?: string;
  returnDate?: string;
  garmentName: string;
  depositAmount: number;
  subtotal?: number;
  totalAmount?: number;
  storeName?: string;
  attachPdf?: boolean;
  items?: Array<{ garmentSku?: string; garmentName: string; precioAplicado: number }>;
}): Promise<{
  success: boolean;
  mode: string;
  engine?: string;
  pdfAttached?: boolean;
  directWhatsAppUrl?: string;
}> {
  const res = await fetch(`${API_BASE}/whatsapp/send-alert`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo enviar el comunicado por WhatsApp'));
}

export async function sendWhatsAppReceiptApi(orderId: number): Promise<{
  success: boolean;
  mode: string;
  pdfAttached?: boolean;
  directWhatsAppUrl?: string;
}> {
  const res = await fetch(`${API_BASE}/whatsapp/send-receipt/${orderId}`, {
    method: 'POST',
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo enviar la boleta PDF por WhatsApp'));
}

export async function fetchGarmentRecommendationsApi(
  garmentIds: number[],
  storeId?: number,
  limit = 4
): Promise<GarmentRecommendation[]> {
  const validIds = garmentIds.filter((id) => Number.isFinite(id) && id > 0);
  if (validIds.length === 0) return [];

  const params = new URLSearchParams();
  params.set('garmentIds', validIds.join(','));
  if (storeId && Number.isFinite(storeId)) {
    params.set('storeId', String(storeId));
  }
  params.set('limit', String(Math.max(1, Math.min(limit, 8))));

  try {
    const res = await fetch(`${API_BASE}/garments/recommendations?${params.toString()}`, {
      headers: getAuthHeaders()
    });
    notifyIfUnauthorized(res);
    if (!res.ok) return [];

    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data.map((raw) => {
      const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      return {
        id: Number(r.id || 0),
        codigoUnico: String(r.codigoUnico || ''),
        nombre: String(r.nombre || 'Complemento de Gala'),
        descripcion: String(r.descripcion || ''),
        color: String(r.color || 'Clásico'),
        talla: String(r.talla || 'MEDIDA_CUSTOM') as Garment['talla'],
        precioAlquiler: Number(r.precioAlquiler || 0),
        precioVenta: r.precioVenta !== undefined ? Number(r.precioVenta) : undefined,
        depositoGarantia: Number(r.depositoGarantia || 0),
        estado: String(r.estado || 'DISPONIBLE') as Garment['estado'],
        usosAcumulados: Number(r.usosAcumulados || 0),
        maxUsosRecomendados: Number(r.maxUsosRecomendados || 12),
        horasTintoreriaBloqueo: Number(r.horasTintoreriaBloqueo || 24),
        categoryName: typeof r.categoryName === 'string' ? r.categoryName : undefined,
        imageUrl: typeof r.imageUrl === 'string' ? r.imageUrl : undefined,
        complementCategory: String(r.complementCategory || 'Complemento de Gala'),
        matchTag: String(r.matchTag || 'Complemento esencial'),
        recommendationReason: String(r.recommendationReason || 'Sugerido para completar el look.'),
        compatibilityScore: Number(r.compatibilityScore || 90)
      };
    });
  } catch {
    return [];
  }
}

export async function saveCustomerMeasurementsApi(
  customerId: number,
  measurements: CustomerMeasurements
): Promise<Customer> {
  const res = await fetch(`${API_BASE}/customers/${customerId}/measurements`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(measurements)
  });
  if (res.ok) {
    const data = await res.json();
    return normalizeCustomer(data);
  }
  throw new Error(await extractErrorMessage(res, 'No se pudieron guardar las medidas del cliente'));
}

export async function saveOrderSignatureApi(
  orderId: number,
  firmaClienteDataUrl: string
): Promise<Order> {
  const res = await fetch(`${API_BASE}/orders/${orderId}/signature`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify({ firmaClienteDataUrl })
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo guardar la firma digital'));
}

export async function registerOrderPaymentApi(
  orderId: number,
  payload: { montoPagoAdicional?: number; liquidarSaldo?: boolean }
): Promise<Order> {
  const res = await fetch(`${API_BASE}/orders/${orderId}/payment`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(payload)
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo registrar el pago del contrato'));
}

export async function lookupGarmentByQrApi(serialCode: string): Promise<QrLookupResult> {
  const clean = serialCode.trim().replace(/^IGAV:/i, '');
  const res = await fetch(`${API_BASE}/garments/qr/${encodeURIComponent(clean)}`, {
    headers: getAuthHeaders()
  });
  if (res.ok) {
    return await res.json();
  }
  throw new Error(await extractErrorMessage(res, 'No se encontró ninguna prenda para este código QR'));
}

export interface ConvertToSaleResult {
  success: boolean;
  message: string;
  precioVentaTotal: number;
  yaPagadoPrevio: number;
  diferenciaAPagar: number;
  order: Order;
}

export async function convertOrderToSaleApi(
  orderId: number,
  liquidarDiferencia = true
): Promise<ConvertToSaleResult> {
  const res = await fetch(`${API_BASE}/orders/${orderId}/convert-to-sale`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ liquidarDiferencia })
  });
  if (res.ok) {
    const data = await res.json();
    const rawOrder = asRecord(data.order) ?? {};
    const mappedOrder: Order = {
      id: Number(rawOrder.id || orderId),
      codigoContrato: String(rawOrder.codigoContrato || ''),
      customerId: rawOrder.customerId != null ? Number(rawOrder.customerId) : undefined,
      clienteDocumento: typeof rawOrder.clienteDocumento === 'string' ? rawOrder.clienteDocumento : undefined,
      clienteNombreCompleto: String(rawOrder.clienteNombreCompleto || 'Cliente'),
      clienteTelefono: typeof rawOrder.clienteTelefono === 'string' ? rawOrder.clienteTelefono : undefined,
      storeId: Number(rawOrder.storeId || 1),
      tipo: (rawOrder.tipo === 'ALQUILER' ? 'ALQUILAR' : (rawOrder.tipo || 'VENTA')) as Order['tipo'],
      fechaEntregaAcordada:
        typeof rawOrder.fechaEntregaAcordada === 'string' ? rawOrder.fechaEntregaAcordada.split('T')[0] : '',
      fechaDevolucionAcordada:
        typeof rawOrder.fechaDevolucionAcordada === 'string' ? rawOrder.fechaDevolucionAcordada.split('T')[0] : '',
      subtotal: Number(rawOrder.subtotal || 0),
      montoGarantiaTotal: Number(rawOrder.montoGarantiaTotal || 0),
      descuentoGarantia: Number(rawOrder.descuentoGarantia || 0),
      montoPenalizacion: Number(rawOrder.montoPenalizacion || 0),
      montoTotal: Number(rawOrder.montoTotal || 0),
      garantiaDevueltaNeta: Number(rawOrder.garantiaDevueltaNeta || 0),
      estado: (rawOrder.estado === 'EN_ALQUILER' ? 'EN_ALQUILAR' : (rawOrder.estado || 'COMPLETADA')) as Order['estado'],
      grupoEvento: typeof rawOrder.grupoEvento === 'string' ? rawOrder.grupoEvento : undefined,
      fechaEvento: typeof rawOrder.fechaEvento === 'string' ? rawOrder.fechaEvento : undefined,
      descuentoPack: rawOrder.descuentoPack != null ? Number(rawOrder.descuentoPack) : 0,
      seguroDanos: rawOrder.seguroDanos != null ? Number(rawOrder.seguroDanos) : 0,
      tieneSeguroDanos: rawOrder.tieneSeguroDanos === true,
      montoAdelanto: rawOrder.montoAdelanto != null ? Number(rawOrder.montoAdelanto) : undefined,
      saldoPendiente: rawOrder.saldoPendiente != null ? Number(rawOrder.saldoPendiente) : 0,
      firmaClienteDataUrl:
        typeof rawOrder.firmaClienteDataUrl === 'string' ? rawOrder.firmaClienteDataUrl : undefined,
      evidenciaFotos: Array.isArray(rawOrder.evidenciaFotos)
        ? rawOrder.evidenciaFotos.filter((p): p is string => typeof p === 'string')
        : [],
      items: Array.isArray(rawOrder.items)
        ? rawOrder.items.map((rawItem: unknown): OrderItem => {
            const it = asRecord(rawItem) ?? {};
            return {
              garmentId: Number(it.garmentId || 0),
              garmentName: String(it.garmentName || 'Prenda de Gala'),
              garmentSku: String(it.garmentSku || 'SKU-GAL'),
              tipoItem: (it.tipoItem || 'VENTA') as OrderItem['tipoItem'],
              precioAplicado: Number(it.precioAplicado || 0),
              garantiaAplicada: Number(it.garantiaAplicada || 0)
            };
          })
        : []
    };
    return {
      success: Boolean(data.success),
      message: String(data.message || 'Orden convertida a compra definitiva.'),
      precioVentaTotal: Number(data.precioVentaTotal || 0),
      yaPagadoPrevio: Number(data.yaPagadoPrevio || 0),
      diferenciaAPagar: Number(data.diferenciaAPagar || 0),
      order: mappedOrder
    };
  }
  throw new Error(await extractErrorMessage(res, 'No se pudo convertir la orden a compra'));
}
