export function formatSize(size?: string): string {
  if (!size) return 'Única';
  if (size === 'MEDIDA_CUSTOM') return 'A medida';
  return size;
}

export function formatRole(role?: string): string {
  if (!role) return 'Personal';
  const normalized = role.trim().toUpperCase();
  switch (normalized) {
    case 'SUPER_ADMIN':
    case 'ADMIN_SAAS':
      return 'Administrador General';
    case 'ADMIN_TIENDA':
    case 'ADMIN_STORE':
      return 'Administrador de Sede';
    case 'VENDEDOR':
      return 'Asesor de Ventas';
    case 'ENCARGADO_TINTORERIA':
    case 'ENCARGADO_ALMACEN_TINTORERIA':
      return 'Encargado de Lavandería';
    case 'USER':
      return 'Personal de Tienda';
    default:
      return role.replaceAll('_', ' ');
  }
}

export function isActiveRentalOrder(status?: string): boolean {
  return status === 'EN_ALQUILAR' || status === 'EN_ALQUILER';
}

export function formatOrderStatus(status?: string): string {
  if (!status) return 'Confirmado';
  switch (status.toUpperCase()) {
    case 'EN_ALQUILAR':
    case 'EN_ALQUILER':
      return 'Alquilado';
    case 'CONFIRMADA':
      return 'Confirmado';
    case 'DEVUELTO_PENDIENTE_TINTORERIA':
      return 'En Lavandería';
    case 'COMPLETADA':
      return 'Completado';
    case 'CANCELADA':
      return 'Cancelado';
    case 'BORRADOR':
      return 'Borrador';
    default:
      return status.replaceAll('_', ' ');
  }
}
