'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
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
import { ChangePasswordModal } from '@/components/ChangePasswordModal';
import { LoginScreen, AuthSession } from '@/components/LoginScreen';
import { 
  API_BASE,
  DashboardCounts,
  Garment, Customer, Order, Store, User, CreateUserInput, TailoringRecord, TailoringStatus, 
  fetchDashboardCounts, fetchGarmentsByStore, fetchCustomers, fetchStores, fetchUsers, fetchOrders, fetchTailoringRecords,
  createUserApi, updateUserApi, resetUserPasswordApi, toggleUserStatusApi, createCustomerApi, createStoreApi, createOrderApi,
  createGarmentApi, releaseGarmentApi, resetGarmentWearApi, retireGarmentApi,
  createTailoringApi, updateTailoringStatusApi
} from '@/lib/api';
import { UserRole } from '@/lib/types';
import { formatSize } from '@/lib/formatters';
import { toast } from 'sonner';
import { useTheme } from 'next-themes';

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
  const [garments, setGarments] = useState<Garment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [tailoringRecords, setTailoringRecords] = useState<TailoringRecord[]>([]);
  const [dashboardCounts, setDashboardCounts] = useState<DashboardCounts | null>(null);
  const [loadedTabs, setLoadedTabs] = useState<Partial<Record<TabType, boolean>>>({});

  const [activeStoreId, setActiveStoreId] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isOpenNewOrderModal, setIsOpenNewOrderModal] = useState<boolean>(false);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<number | undefined>(undefined);
  const [isOpenReturnModal, setIsOpenReturnModal] = useState<boolean>(false);
  const [selectedReturnOrderId, setSelectedReturnOrderId] = useState<number | undefined>(undefined);
  const [cart, setCart] = useState<Garment[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState<boolean>(false);

  // Estados para las nuevas funcionalidades: JWT, PDF y WhatsApp (wsp-js)
  const [userSession, setUserSession] = useState<AuthSession | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [selectedOrderForPdf, setSelectedOrderForPdf] = useState<Order | null>(null);
  const [selectedOrderForWhatsApp, setSelectedOrderForWhatsApp] = useState<Order | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const unauthorizedNotifiedRef = useRef<boolean>(false);

  // Carga bajo demanda por pestaña (stale-while-revalidate)
  const loadTabData = useCallback(async (tab: TabType, showToast: boolean = false) => {
    setIsLoading(true);
    try {
      const countsPromise = fetchDashboardCounts();

      switch (tab) {
        case 'dashboard': {
          const [gData, oData, sData, counts] = await Promise.all([
            fetchGarmentsByStore(activeStoreId),
            fetchOrders(),
            fetchStores(),
            countsPromise
          ]);
          setGarments(Array.isArray(gData) ? gData : []);
          setOrders(Array.isArray(oData) ? oData : []);
          setStores(Array.isArray(sData) ? sData : []);
          if (counts) setDashboardCounts(counts);
          break;
        }
        case 'garments':
        case 'laundry':
        case 'alerts': {
          const [gData, counts] = await Promise.all([
            fetchGarmentsByStore(activeStoreId),
            countsPromise
          ]);
          setGarments(Array.isArray(gData) ? gData : []);
          if (counts) setDashboardCounts(counts);
          break;
        }
        case 'customers': {
          const [cData, counts] = await Promise.all([
            fetchCustomers(),
            countsPromise
          ]);
          setCustomers(Array.isArray(cData) ? cData : []);
          if (counts) setDashboardCounts(counts);
          break;
        }
        case 'orders': {
          const [oData, gData, cData, counts] = await Promise.all([
            fetchOrders(),
            fetchGarmentsByStore(activeStoreId),
            fetchCustomers(),
            countsPromise
          ]);
          setOrders(Array.isArray(oData) ? oData : []);
          setGarments(Array.isArray(gData) ? gData : []);
          setCustomers(Array.isArray(cData) ? cData : []);
          if (counts) setDashboardCounts(counts);
          break;
        }
        case 'tailoring': {
          const [tData, oData, counts] = await Promise.all([
            fetchTailoringRecords(),
            fetchOrders(),
            countsPromise
          ]);
          setTailoringRecords(Array.isArray(tData) ? tData : []);
          setOrders(Array.isArray(oData) ? oData : []);
          if (counts) setDashboardCounts(counts);
          break;
        }
        case 'stores': {
          const [sData, counts] = await Promise.all([
            fetchStores(),
            countsPromise
          ]);
          setStores(Array.isArray(sData) ? sData : []);
          if (counts) setDashboardCounts(counts);
          break;
        }
        case 'users': {
          const [uData, sData, counts] = await Promise.all([
            fetchUsers(),
            fetchStores(),
            countsPromise
          ]);
          setUsers(Array.isArray(uData) ? uData : []);
          setStores(Array.isArray(sData) ? sData : []);
          if (counts) setDashboardCounts(counts);
          break;
        }
      }

      setLoadedTabs((prev) => ({ ...prev, [tab]: true }));

      if (showToast) {
        toast.success('Vista actualizada correctamente');
      }
    } catch {
      toast.error('No se pudieron cargar los datos desde el servidor.');
    } finally {
      setIsLoading(false);
    }
  }, [activeStoreId]);

  // Escucha global de expiración de sesión (HTTP 401)
  useEffect(() => {
    const handleUnauthorized = () => {
      if (unauthorizedNotifiedRef.current) return;
      unauthorizedNotifiedRef.current = true;
      localStorage.removeItem('igav_token');
      localStorage.removeItem('igav_user');
      setUserSession(null);
      setLoadedTabs({});
      setDashboardCounts(null);
      setGarments([]);
      setCustomers([]);
      setOrders([]);
      setStores([]);
      setUsers([]);
      setTailoringRecords([]);
      toast.warning('Tu sesión ha expirado o no es válida. Inicia sesión nuevamente.');
    };
    window.addEventListener('igav:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('igav:unauthorized', handleUnauthorized);
  }, []);

  // Verificación real del token JWT almacenado contra /api/v1/auth/me
  useEffect(() => {
    let active = true;
    const verifySession = async () => {
      if (typeof window === 'undefined') return;
      const savedUser = localStorage.getItem('igav_user');
      const savedToken = localStorage.getItem('igav_token');
      if (!savedUser || !savedToken) {
        if (active) setIsCheckingAuth(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` }
        });
        if (res.ok) {
          const parsed = JSON.parse(savedUser) as AuthSession;
          if (active) setUserSession(parsed);
        } else {
          localStorage.removeItem('igav_token');
          localStorage.removeItem('igav_user');
        }
      } catch {
        localStorage.removeItem('igav_token');
        localStorage.removeItem('igav_user');
      } finally {
        if (active) setIsCheckingAuth(false);
      }
    };

    void verifySession();
    return () => {
      active = false;
    };
  }, []);

  const handleLoginSuccess = (session: AuthSession) => {
    unauthorizedNotifiedRef.current = false;
    setLoadedTabs({});
    setUserSession(session);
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
    setLoadedTabs({});
    setDashboardCounts(null);
    setGarments([]);
    setCustomers([]);
    setOrders([]);
    setStores([]);
    setUsers([]);
    setTailoringRecords([]);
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

  const currentStore: Store = stores.find((s) => s.id === activeStoreId) || stores[0] || {
    id: 1,
    codigoTenant: 'IGAV',
    nombre: 'Sede Principal',
    direccion: '',
    telefono: '',
    ciudad: 'Lima',
    esSedePrincipal: true
  };

  useEffect(() => {
    if (!userSession) return;
    if (!allowedTabs.includes(activeTab)) return;
    const timer = window.setTimeout(() => {
      void loadTabData(activeTab, false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [userSession, activeTab, allowedTabs, loadTabData]);

  // Asegura clientes disponibles si se abre el carrito desde el catálogo o panel
  useEffect(() => {
    if (!userSession || !isCartOpen || loadedTabs.customers) return;
    let active = true;
    const loadCustomersForCart = async () => {
      const cData = await fetchCustomers();
      if (active) {
        setCustomers(Array.isArray(cData) ? cData : []);
        setLoadedTabs((prev) => ({ ...prev, customers: true }));
      }
    };
    void loadCustomersForCart();
    return () => {
      active = false;
    };
  }, [userSession, isCartOpen, loadedTabs.customers]);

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

  const handleUpdateUser = async (
    userId: number,
    data: { username: string; nombreCompleto: string; email: string; rol: UserRole; storeId: number }
  ) => {
    try {
      const updated = await updateUserApi(userId, data);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? updated : u))
      );
      toast.success(`Perfil de "${updated.nombreCompleto}" actualizado correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el usuario.';
      toast.error(message);
      throw err;
    }
  };

  const handleResetUserPassword = async (
    userId: number,
    newPassword: string,
    requirePasswordChange: boolean
  ) => {
    try {
      const updated = await resetUserPasswordApi(userId, newPassword, requirePasswordChange);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? updated : u))
      );
      toast.success(
        requirePasswordChange
          ? `Contraseña de "${updated.username}" restablecida. Deberá cambiarla en el próximo ingreso.`
          : `Contraseña de "${updated.username}" actualizada correctamente.`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo restablecer la contraseña.';
      toast.error(message);
      throw err;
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

  const hasGarmentsData = Boolean(loadedTabs.garments || loadedTabs.laundry || loadedTabs.alerts || loadedTabs.dashboard);
  const rotationAlertCount = hasGarmentsData
    ? garments.filter((g) => g.usosAcumulados >= g.maxUsosRecomendados).length
    : (dashboardCounts?.rotationAlertCount ?? 0);

  const laundryCount = hasGarmentsData
    ? garments.filter((g) => g.estado === 'EN_TINTORERIA').length
    : (dashboardCounts?.laundryCount ?? 0);

  const sidebarCustomerCount = (loadedTabs.customers || loadedTabs.orders)
    ? customers.length
    : (dashboardCounts?.customersCount ?? 0);

  const sidebarUserCount = loadedTabs.users
    ? users.length
    : (dashboardCounts?.usersCount ?? 0);

  const sidebarTailoringCount = loadedTabs.tailoring
    ? tailoringRecords.filter(t => t.estado !== 'ENTALLADO_LISTO_ENTREGA').length
    : (dashboardCounts?.pendingTailoringCount ?? 0);

  const showTabSkeleton = !loadedTabs[activeTab] && isLoading;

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
        onRefresh={() => void loadTabData(activeTab, true)}
        isLoading={isLoading}
        cartCount={cart.length}
        onOpenCart={() => setIsCartOpen(true)}
        userSession={userSession}
        onLogout={handleLogout}
        onOpenChangePassword={() => setIsChangePasswordOpen(true)}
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
          customerCount={sidebarCustomerCount}
          userCount={sidebarUserCount}
          tailoringCount={sidebarTailoringCount}
          userRole={currentRole}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0 w-full">
          {showTabSkeleton ? (
            <div className="max-w-7xl mx-auto space-y-6 animate-pulse">
              <div className="h-20 bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 flex flex-col justify-center gap-2">
                <div className="h-2.5 w-36 bg-[var(--surface-elevated)]" />
                <div className="h-6 w-64 bg-[var(--surface-elevated)]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="h-44 bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 space-y-3">
                    <div className="h-4 w-2/3 bg-[var(--surface-elevated)]" />
                    <div className="h-3 w-1/2 bg-[var(--surface-elevated)]" />
                    <div className="h-16 w-full bg-[var(--surface-elevated)]" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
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
              onUpdateUser={handleUpdateUser}
              onResetUserPassword={handleResetUserPassword}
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
            </>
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

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        session={userSession}
        onSessionUpdated={(updated) => setUserSession(updated)}
      />
    </div>
  );
}
