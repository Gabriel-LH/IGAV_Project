'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Navbar } from '@/components/Navbar';
import { Sidebar, TabType, roleAccessMap } from '@/components/Sidebar';
import { DashboardOverview } from '@/components/DashboardOverview';
import { GarmentCatalog } from '@/components/GarmentCatalog';
import { CustomerManagement } from '@/components/CustomerManagement';
import { OrderManagement } from '@/components/OrderManagement';
import { TailoringManagement } from '@/components/TailoringManagement';
import { LaundryManagement } from '@/components/LaundryManagement';
import { RotationAlertsView } from '@/components/RotationAlertsView';
import { StoreManagement } from '@/components/StoreManagement';
import { UserManagement } from '@/components/UserManagement';
import { ReturnInspectionModal } from '@/components/ReturnInspectionModal';
import { RentalCartDrawer } from '@/components/RentalCartDrawer';
import { ContractPdfModal } from '@/components/ContractPdfModal';
import { WhatsAppNotificationModal } from '@/components/WhatsAppNotificationModal';
import { LoginScreen, AuthSession } from '@/components/LoginScreen';
import { 
  Garment, Customer, Order, Store, User, CreateUserInput, TailoringRecord, TailoringStatus, 
  fetchGarmentsByStore, fetchCustomers, fetchStores, fetchUsers, fetchOrders, fetchTailoringRecords,
  createUserApi, toggleUserStatusApi, createCustomerApi, createStoreApi, createOrderApi,
  createGarmentApi, releaseGarmentApi, resetGarmentWearApi, retireGarmentApi,
  createTailoringApi, updateTailoringStatusApi
} from '@/lib/api';
import { formatSize } from '@/lib/formatters';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';

const initialGarmentsMock: Garment[] = [
  {
    id: 101,
    codigoUnico: 'VEST-GAL-001',
    nombre: 'Vestido de Gala Marfil',
    talla: 'S',
    color: 'Marfil',
    precioAlquiler: 380.0,
    precioVenta: 2400.0,
    depositoGarantia: 200.0,
    estado: 'DISPONIBLE',
    categoryName: 'Vestidos de Gala',
    usosAcumulados: 3,
    maxUsosRecomendados: 10,
    horasTintoreriaBloqueo: 24,
    imageUrl: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=600',
    descripcion: 'Vestido de seda natural con pedrería cosida a mano y corte sirena.'
  },
  {
    id: 102,
    codigoUnico: 'SLIP-NOV-002',
    nombre: 'Esmoquin Clásico Italiano',
    talla: 'M',
    color: 'Negro Azabache',
    precioAlquiler: 320.0,
    precioVenta: 1950.0,
    depositoGarantia: 180.0,
    estado: 'ALQUILADO',
    categoryName: 'Ternos de Gala',
    usosAcumulados: 7,
    maxUsosRecomendados: 12,
    horasTintoreriaBloqueo: 48,
    imageUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?q=80&w=600',
    descripcion: 'Tela fina de lana con solapa de raso negro.'
  },
  {
    id: 103,
    codigoUnico: 'VEST-NOCH-003',
    nombre: 'Vestido Corte Princesa Azul Noche',
    talla: 'M',
    color: 'Azul Noche',
    precioAlquiler: 450.0,
    precioVenta: 3100.0,
    depositoGarantia: 250.0,
    estado: 'EN_TINTORERIA',
    categoryName: 'Vestidos de Gala',
    usosAcumulados: 10,
    maxUsosRecomendados: 10,
    horasTintoreriaBloqueo: 48,
    imageUrl: 'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?q=80&w=600',
    descripcion: 'Bordado con hilo plateado, escote corazón y cola larga.'
  },
  {
    id: 104,
    codigoUnico: 'SMOK-LUX-004',
    nombre: 'Saco de Terciopelo Vino',
    talla: 'L',
    color: 'Vino',
    precioAlquiler: 290.0,
    precioVenta: 1600.0,
    depositoGarantia: 150.0,
    estado: 'DISPONIBLE',
    categoryName: 'Sacos y Trajes',
    usosAcumulados: 2,
    maxUsosRecomendados: 15,
    horasTintoreriaBloqueo: 24,
    imageUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=600',
    descripcion: 'Terciopelo de algodón de alta calidad con botones forrados.'
  }
];

const initialCustomersMock: Customer[] = [
  {
    id: 1,
    tipoDocumento: 'DNI',
    numeroDocumento: '47892301',
    nombres: 'Valentina',
    apellidos: 'De La Torre',
    nombreCompleto: 'Valentina De La Torre',
    email: 'valentina.delatorre@gala.com',
    telefono: '+51 987 654 321',
    direccion: 'Av. Primavera 1230, San Isidro',
    categoriaCliente: 'VIP',
    totalAlquileres: 8,
    calificacion: 5.0,
    fechaRegistro: '2025-11-12'
  },
  {
    id: 2,
    tipoDocumento: 'DNI',
    numeroDocumento: '10982345',
    nombres: 'Carlos Hugo',
    apellidos: 'Mendoza Paz',
    nombreCompleto: 'Carlos Hugo Mendoza Paz',
    email: 'carlos.mendoza@empresa.pe',
    telefono: '+51 991 234 567',
    direccion: 'Calle Los Naranjos 450, Miraflores',
    categoriaCliente: 'REGULAR',
    totalAlquileres: 2,
    calificacion: 4.8,
    fechaRegistro: '2026-01-20'
  }
];

const initialOrdersMock: Order[] = [
  {
    id: 501,
    codigoContrato: 'CTR-2026-0089',
    customerId: 1,
    clienteDocumento: '47892301',
    clienteNombreCompleto: 'Valentina De La Torre',
    clienteTelefono: '+51 987 654 321',
    storeId: 1,
    tipo: 'ALQUILAR',
    fechaEntregaAcordada: '2026-09-28',
    fechaDevolucionAcordada: '2026-10-01',
    subtotal: 380.0,
    montoGarantiaTotal: 200.0,
    descuentoGarantia: 0,
    montoPenalizacion: 0,
    montoTotal: 580.0,
    garantiaDevueltaNeta: 200.0,
    estado: 'EN_ALQUILAR',
    items: [
      {
        garmentId: 101,
        garmentName: 'Vestido de Gala Marfil',
        garmentSku: 'VEST-GAL-001',
        tipoItem: 'ALQUILAR',
        precioAplicado: 380.0,
        garantiaAplicada: 200.0
      }
    ]
  }
];

const initialStoresMock: Store[] = [
  {
    id: 1,
    codigoTenant: 'TENANT-LIMA-CENTRAL',
    nombre: 'Sede Principal San Isidro',
    direccion: 'Av. Conquistadores 890, San Isidro',
    telefono: '+51 1 421-9988',
    ciudad: 'Lima',
    esSedePrincipal: true
  },
  {
    id: 2,
    codigoTenant: 'TENANT-MIRAFLORES',
    nombre: 'Tienda Miraflores',
    direccion: 'Av. Larco 1120, Miraflores',
    telefono: '+51 1 445-3322',
    ciudad: 'Lima',
    esSedePrincipal: false
  }
];

const initialUsersMock: User[] = [
  {
    id: 1,
    username: 'admin.gala',
    nombreCompleto: 'Administrador General',
    email: 'admin@igav.pe',
    rol: 'ADMIN_SAAS',
    activo: true,
    storeId: 1,
    storeNombre: 'Sede Principal San Isidro'
  },
  {
    id: 2,
    username: 'vendedor.novias',
    nombreCompleto: 'Sofía Mendoza (Asesora)',
    email: 'sofia@igav.pe',
    rol: 'VENDEDOR',
    activo: true,
    storeId: 2,
    storeNombre: 'Tienda Miraflores'
  }
];

const initialTailoringRecordsMock: TailoringRecord[] = [
  {
    id: 1,
    orderCodigo: 'CTR-2026-0089',
    clienteNombre: 'Valentina De La Torre',
    prendaNombre: 'Vestido de Gala Marfil',
    prendaSku: 'VEST-GAL-001',
    sastreAsignado: 'Maestra Elena (Sastrería)',
    bastaPantalonCm: 0,
    cinturaCm: -2,
    talleSacoCm: 0,
    largoMangaCm: 0,
    hombroCm: 0,
    instruccionesSastre: 'Ajustar cintura 2 cm para mejor entalle.',
    fechaPrueba: '2026-09-27',
    estado: 'EN_TALLER_COSTURA'
  }
];

export default function AppHome() {
  const { setTheme } = useTheme();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const themeParam = urlParams.get('theme');
      if (themeParam === 'light' || themeParam === 'dark') {
        setTheme(themeParam);
      }
    }
  }, [setTheme]);
  const [activeTab, setActiveTabState] = useState<TabType>('dashboard');

  const setActiveTab = (tab: TabType) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      window.location.hash = tab;
    }
  };

  useEffect(() => {
    const handleHash = () => {
      if (typeof window !== 'undefined') {
        const hash = window.location.hash.replace('#', '') as TabType;
        const validTabs: TabType[] = ['dashboard', 'garments', 'customers', 'orders', 'tailoring', 'laundry', 'alerts', 'stores', 'users'];
        if (validTabs.includes(hash)) {
          setActiveTabState(hash);
        }
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);
  const [garments, setGarments] = useState<Garment[]>(initialGarmentsMock);
  const [customers, setCustomers] = useState<Customer[]>(initialCustomersMock);
  const [orders, setOrders] = useState<Order[]>(initialOrdersMock);
  const [stores, setStores] = useState<Store[]>(initialStoresMock);
  const [users, setUsers] = useState<User[]>(initialUsersMock);
  const [tailoringRecords, setTailoringRecords] = useState<TailoringRecord[]>(initialTailoringRecordsMock);

  const [activeStoreId, setActiveStoreId] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isOpenNewOrderModal, setIsOpenNewOrderModal] = useState<boolean>(false);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<number | undefined>(undefined);
  const [isOpenReturnModal, setIsOpenReturnModal] = useState<boolean>(false);
  const [selectedReturnOrderId, setSelectedReturnOrderId] = useState<number | undefined>(undefined);
  const [cart, setCart] = useState<Garment[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  // Estados para las nuevas funcionalidades: JWT, PDF y WhatsApp (wsp-js)
  const [userSession, setUserSession] = useState<AuthSession | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [selectedOrderForPdf, setSelectedOrderForPdf] = useState<Order | null>(null);
  const [selectedOrderForWhatsApp, setSelectedOrderForWhatsApp] = useState<Order | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  // Carga asíncrona de datos desde el backend / mocks
  const loadBackendData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [gData, cData, sData, uData, oData, tData] = await Promise.all([
        fetchGarmentsByStore(activeStoreId),
        fetchCustomers(),
        fetchStores(),
        fetchUsers(),
        fetchOrders(),
        fetchTailoringRecords()
      ]);

      if (Array.isArray(gData) && gData.length > 0) setGarments(gData);
      if (Array.isArray(cData) && cData.length > 0) setCustomers(cData);
      if (Array.isArray(sData) && sData.length > 0) setStores(sData);
      if (Array.isArray(uData) && uData.length > 0) setUsers(uData);
      if (Array.isArray(oData)) setOrders(oData);
      if (Array.isArray(tData)) setTailoringRecords(tData);

      toast.success('Datos actualizados correctamente');
    } catch {
      console.log('Modo local / datos locales cargados');
    } finally {
      setIsLoading(false);
    }
  }, [activeStoreId]);

  // Restauración de sesión no-bloqueante compatible con React 19 Compiler
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedUser = localStorage.getItem('igav_user');
      const savedToken = localStorage.getItem('igav_token');
      if (savedUser && savedToken) {
        try {
          const parsed = JSON.parse(savedUser);
          React.startTransition(() => {
            setUserSession(parsed);
            setIsCheckingAuth(false);
          });
          return;
        } catch (e) {
          console.error('Error parseando sesión guardada', e);
          localStorage.removeItem('igav_token');
          localStorage.removeItem('igav_user');
        }
      }
      React.startTransition(() => {
        setIsCheckingAuth(false);
      });
    }
  }, []);

  const handleLoginSuccess = (session: AuthSession) => {
    setUserSession(session);
    loadBackendData();
    const roleKey = session.rol?.toUpperCase() || 'VENDEDOR';
    const allowed = roleAccessMap[roleKey] || roleAccessMap.VENDEDOR;
    if (!allowed.includes(activeTab)) {
      setActiveTab(allowed[0]);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('igav_token');
    localStorage.removeItem('igav_user');
    setUserSession(null);
    toast.info('Sesión cerrada correctamente. Ingrese credenciales para continuar.');
  };

  const currentRole = userSession?.rol?.toUpperCase() || 'VENDEDOR';
  const allowedTabs: TabType[] = roleAccessMap[currentRole] || roleAccessMap.VENDEDOR;

  useEffect(() => {
    if (userSession && !allowedTabs.includes(activeTab)) {
      const fallbackTab = allowedTabs[0];
      const timer = window.setTimeout(() => {
        setActiveTab(fallbackTab);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [userSession, activeTab, allowedTabs]);

  const currentStore = stores.find((s) => s.id === activeStoreId) || stores[0];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBackendData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadBackendData]);

  const handleAddGarment = async (newG: Omit<Garment, 'id' | 'usosAcumulados' | 'estado'>) => {
    try {
      const saved = await createGarmentApi(newG, activeStoreId);
      setGarments((prev) => [saved, ...prev]);
      toast.success(`La prenda "${saved.nombre}" se guardó correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar la prenda en el servidor.';
      toast.error(message);
      throw err;
    }
  };

  const handleAddCustomer = async (newC: Omit<Customer, 'id' | 'totalAlquileres' | 'calificacion' | 'fechaRegistro'>) => {
    try {
      const saved = await createCustomerApi(newC, activeStoreId);
      setCustomers((prev) => [saved, ...prev]);
      toast.success(`Cliente "${saved.nombreCompleto}" guardado correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar el cliente en el servidor.';
      toast.error(message);
      throw err;
    }
  };

  const handleAddStore = async (newS: Omit<Store, 'id'>) => {
    try {
      const saved = await createStoreApi(newS);
      setStores((prev) => [...prev, saved]);
      toast.success(`Sede "${saved.nombre}" guardada correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar la sede en el servidor.';
      toast.error(message);
      throw err;
    }
  };

  const handleAddUser = async (newU: CreateUserInput) => {
    try {
      const saved = await createUserApi(newU);
      setUsers((prev) => [saved, ...prev]);
      toast.success(
        saved.mustChangePassword
          ? `Usuario "${saved.username}" creado. Deberá cambiar su contraseña al ingresar.`
          : `Usuario "${saved.username}" guardado correctamente.`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar el usuario en el servidor.';
      toast.error(message);
      throw err;
    }
  };

  const handleAddTailoringRecord = async (newT: Omit<TailoringRecord, 'id'>) => {
    try {
      const saved = await createTailoringApi(newT);
      setTailoringRecords((prev) => [saved, ...prev]);
      toast.success(`Ficha de sastrería registrada para ${saved.orderCodigo}.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar la ficha de sastrería.';
      toast.error(message);
      throw err;
    }
  };

  const handleUpdateTailoringStatus = async (recordId: number, status: TailoringStatus) => {
    try {
      const updated = await updateTailoringStatusApi(recordId, status);
      setTailoringRecords((prev) =>
        prev.map((r) => (r.id === recordId ? updated : r))
      );
      toast.success(`Estado actualizado a: ${status === 'EN_TALLER_COSTURA' ? 'En Costura' : 'Ajuste Listo para Entrega'}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el estado de sastrería.';
      toast.error(message);
    }
  };

  const handleToggleUserStatus = async (userId: number) => {
    try {
      const updated = await toggleUserStatusApi(userId);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? updated : u))
      );
      toast.info(`Estado de "${updated.username}" actualizado a ${updated.activo ? 'Activo' : 'Suspendido'}.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el estado del usuario.';
      toast.error(message);
    }
  };

  const handleAddOrder = async (newOrder: Order) => {
    try {
      const saved = await createOrderApi({ ...newOrder, storeId: newOrder.storeId || activeStoreId });
      setOrders((prev) => [saved, ...prev]);
      const garmentIds = (saved.items || newOrder.items || []).map(i => i.garmentId);
      if (garmentIds.length > 0) {
        setGarments((prev) =>
          prev.map((g) =>
            garmentIds.includes(g.id)
              ? { ...g, estado: 'ALQUILADO', usosAcumulados: g.usosAcumulados + 1 }
              : g
          )
        );
      }
      if (saved.customerId || newOrder.customerId) {
        const cId = saved.customerId || newOrder.customerId;
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === cId
              ? { ...c, totalAlquileres: c.totalAlquileres + 1 }
              : c
          )
        );
      }
      toast.success(`Reserva ${saved.codigoContrato} guardada correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error al registrar la reserva en el sistema.';
      toast.error(message);
      throw err;
    }
  };

  const handleReturnProcessed = (
    updatedOrderId: number,
    deductedDeposit: number,
    laundryHours: number
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === updatedOrderId) {
          return {
            ...o,
            descuentoGarantia: deductedDeposit,
            garantiaDevueltaNeta: Math.max(0, o.montoGarantiaTotal - deductedDeposit),
            estado: 'DEVUELTO_PENDIENTE_TINTORERIA'
          };
        }
        return o;
      })
    );
    const orderObj = orders.find((o) => o.id === updatedOrderId);
    const garmentId = orderObj?.items?.[0]?.garmentId;
    if (garmentId) {
      setGarments((prev) =>
        prev.map((g) =>
          g.id === garmentId
            ? {
                ...g,
                estado: 'EN_TINTORERIA',
                horasTintoreriaBloqueo: laundryHours
              }
            : g
        )
      );
    }
  };

  const handleReleaseGarment = async (garmentId: number) => {
    try {
      const updated = await releaseGarmentApi(garmentId);
      setGarments((prev) =>
        prev.map((g) => (g.id === garmentId ? updated : g))
      );
      toast.success(`Prenda "${updated.nombre}" lista. Disponible nuevamente en el catálogo.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo aprobar la limpieza.';
      toast.error(message);
    }
  };

  const handleResetWear = async (garmentId: number) => {
    try {
      const updated = await resetGarmentWearApi(garmentId);
      setGarments((prev) =>
        prev.map((g) => (g.id === garmentId ? updated : g))
      );
      toast.success(`Contador de usos de "${updated.nombre}" reiniciado tras revisión.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo reiniciar el contador de usos.';
      toast.error(message);
    }
  };

  const handleRetireGarment = async (garmentId: number) => {
    try {
      const updated = await retireGarmentApi(garmentId);
      setGarments((prev) =>
        prev.map((g) => (g.id === garmentId ? updated : g))
      );
      toast.info(`Prenda "${updated.nombre}" retirada del catálogo.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo retirar la prenda.';
      toast.error(message);
    }
  };

  
  const handleAddToCart = (garment: Garment) => {
    if (garment.estado !== 'DISPONIBLE') {
      toast.warning(`La prenda "${garment.nombre}" no está disponible actualmente.`);
      return;
    }
    if (cart.some(g => g.id === garment.id)) {
      toast.info(`La prenda "${garment.nombre}" ya se encuentra en tu carrito.`);
      return;
    }
    setCart(prev => [...prev, garment]);
    toast.success(`"${garment.nombre}" agregada al carrito de alquileres.`, {
      description: `Talla ${formatSize(garment.talla)} • Alquiler S/ ${garment.precioAlquiler.toFixed(2)}`
    });
  };

  const handleRemoveFromCart = (garmentId: number) => {
    setCart(prev => prev.filter(g => g.id !== garmentId));
    toast.info('Prenda removida del carrito.');
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleCheckoutComplete = async (newOrder: Order, newCustomer?: Customer) => {
    try {
      let orderToSave = { ...newOrder, storeId: newOrder.storeId || activeStoreId };
      if (newCustomer) {
        const savedCust = await createCustomerApi(newCustomer, activeStoreId);
        setCustomers(prev => [savedCust, ...prev]);
        orderToSave = { ...orderToSave, customerId: savedCust.id };
      }
      await handleAddOrder(orderToSave);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo completar el registro del alquiler.';
      toast.error(message);
      throw err;
    }
  };

  const openReturnForOrder = (orderId?: number) => {
    setSelectedReturnOrderId(orderId);
    setIsOpenReturnModal(true);
  };

  const handleOpenNewOrder = (customerId?: number) => {
    setPreselectedCustomerId(customerId);
    setActiveTab('orders');
    setIsOpenNewOrderModal(true);
  };

  const rotationAlertCount = garments.filter(
    (g) => g.usosAcumulados >= g.maxUsosRecomendados
  ).length;

  const laundryCount = garments.filter((g) => g.estado === 'EN_TINTORERIA').length;

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[var(--bg-main)] flex flex-col items-center justify-center text-[var(--text-primary)]">
        <div className="w-10 h-10 border border-[var(--border-subtle)] border-t-[var(--accent-gold)] rounded-full animate-spin mb-4" />
        <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[var(--text-secondary)]">
          Verificando sesión en I.G.A.V....
        </p>
      </div>
    );
  }

  if (!userSession) {
    return (
      <>
        
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col transition-colors duration-300">
      

      <Navbar
        currentStore={currentStore.nombre}
        onRefresh={loadBackendData}
        isLoading={isLoading}
        cartCount={cart.length}
        onOpenCart={() => setIsCartOpen(true)}
        userSession={userSession}
        onLogout={handleLogout}
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMobileMenu={() => setIsMobileMenuOpen(prev => !prev)}
      />

      <div className="flex-1 flex w-full items-start">
        <Sidebar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setActiveTab(tab);
            setIsMobileMenuOpen(false);
          }}
          rotationAlertCount={rotationAlertCount}
          laundryCount={laundryCount}
          customerCount={customers.length}
          userCount={users.length}
          tailoringCount={tailoringRecords.filter(t => t.estado !== 'ENTALLADO_LISTO_ENTREGA').length}
          userRole={currentRole}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0 w-full">
          {activeTab === 'dashboard' && allowedTabs.includes('dashboard') && (
            <DashboardOverview
              garments={garments}
              orders={orders}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenNewOrder={() => handleOpenNewOrder()}
              onOpenReturnModal={openReturnForOrder}
            />
          )}

          {activeTab === 'garments' && allowedTabs.includes('garments') && (
            <GarmentCatalog
              garments={garments}
              onAddGarment={handleAddGarment}
              onBookGarment={(garment) => {
                handleAddToCart(garment);
                setIsCartOpen(true);
              }}
              onAddToCart={handleAddToCart}
              cartGarmentIds={cart.map(g => g.id)}
            />
          )}

          {activeTab === 'customers' && allowedTabs.includes('customers') && (
            <CustomerManagement
              customers={customers}
              onAddCustomer={handleAddCustomer}
              onSelectCustomerForOrder={(customer) => {
                handleOpenNewOrder(customer.id);
                toast.info(`Iniciando nueva reserva para ${customer.nombreCompleto}.`);
              }}
            />
          )}

          {activeTab === 'orders' && allowedTabs.includes('orders') && (
            <OrderManagement
              orders={orders}
              garments={garments}
              customers={customers}
              initialCustomerId={preselectedCustomerId}
              isOpenNewModal={isOpenNewOrderModal}
              setIsOpenNewModal={(open) => {
                setIsOpenNewOrderModal(open);
                if (!open) setPreselectedCustomerId(undefined);
              }}
              onAddOrder={handleAddOrder}
              onDownloadPdf={(order) => setSelectedOrderForPdf(order)}
              onSendWhatsApp={(order) => setSelectedOrderForWhatsApp(order)}
            />
          )}

          {activeTab === 'tailoring' && allowedTabs.includes('tailoring') && (
            <TailoringManagement
              records={tailoringRecords}
              orders={orders}
              onAddRecord={handleAddTailoringRecord}
              onUpdateStatus={handleUpdateTailoringStatus}
            />
          )}

          {activeTab === 'laundry' && allowedTabs.includes('laundry') && (
            <LaundryManagement
              laundryGarments={garments.filter((g) => g.estado === 'EN_TINTORERIA')}
              onReleaseGarment={handleReleaseGarment}
            />
          )}

          {activeTab === 'alerts' && allowedTabs.includes('alerts') && (
            <RotationAlertsView
              garments={garments}
              onResetWear={handleResetWear}
              onRetireGarment={handleRetireGarment}
            />
          )}

          {activeTab === 'stores' && allowedTabs.includes('stores') && (
            <StoreManagement
              stores={stores}
              activeStoreId={activeStoreId}
              onSelectActiveStore={setActiveStoreId}
              onAddStore={handleAddStore}
            />
          )}

          {activeTab === 'users' && allowedTabs.includes('users') && (
            <UserManagement
              users={users}
              stores={stores}
              onAddUser={handleAddUser}
              onToggleUserStatus={handleToggleUserStatus}
            />
          )}

          {!allowedTabs.includes(activeTab) && (
            <div className="flex flex-col items-center justify-center p-12 text-center border border-[var(--accent-burgundy)]/40 bg-[var(--surface-card)] shadow-[var(--shadow-sm)] my-8 max-w-xl mx-auto">
              <div className="w-12 h-12 border border-[var(--accent-burgundy)]/40 bg-[var(--accent-burgundy-light)] flex items-center justify-center text-[var(--accent-burgundy)] mb-4">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m0 0v2m0-2h2m-2 0H10m4-11a4 4 0 00-8 0v4h8V6z" />
                </svg>
              </div>
              <span className="text-[9px] font-mono uppercase tracking-[0.24em] text-[var(--accent-burgundy)] mb-1">
                Acceso Restringido
              </span>
              <h3 className="font-serif-editorial text-2xl text-[var(--text-primary)]">Acceso No Autorizado</h3>
              <p className="text-xs text-[var(--text-secondary)] max-w-md mt-2 leading-relaxed">
                Su perfil actual no cuenta con permisos asignados para esta sección.
              </p>
              <button
                onClick={() => setActiveTab(allowedTabs[0])}
                className="mt-6 px-5 py-2.5 bg-[var(--accent-gold)] hover:bg-[var(--accent-gold-hover)] text-[var(--ink-on-gold)] font-mono font-semibold text-xs tracking-wider uppercase"
              >
                Volver al Panel Principal
              </button>
            </div>
          )}
        </main>
      </div>

      <RentalCartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onRemoveFromCart={handleRemoveFromCart}
        onClearCart={handleClearCart}
        customers={customers}
        onCheckoutComplete={handleCheckoutComplete}
      />

      <ReturnInspectionModal
        isOpen={isOpenReturnModal}
        onClose={() => setIsOpenReturnModal(false)}
        orders={orders}
        selectedOrderId={selectedReturnOrderId}
        onReturnProcessed={handleReturnProcessed}
      />

      {/* Modales de Valor Agregado: PDF de Contratos y Notificaciones WhatsApp */}
      <ContractPdfModal
        isOpen={!!selectedOrderForPdf}
        onClose={() => setSelectedOrderForPdf(null)}
        order={selectedOrderForPdf}
        customer={customers.find(c => c.id === selectedOrderForPdf?.customerId)}
        store={stores.find(s => s.id === selectedOrderForPdf?.storeId) || currentStore}
        onSendWhatsApp={(order) => {
          setSelectedOrderForPdf(null);
          setSelectedOrderForWhatsApp(order);
        }}
      />

      <WhatsAppNotificationModal
        isOpen={!!selectedOrderForWhatsApp}
        onClose={() => setSelectedOrderForWhatsApp(null)}
        order={selectedOrderForWhatsApp}
        customer={customers.find(c => c.id === selectedOrderForWhatsApp?.customerId)}
        storeName={stores.find(s => s.id === selectedOrderForWhatsApp?.storeId)?.nombre || currentStore.nombre}
      />
    </div>
  );
}
