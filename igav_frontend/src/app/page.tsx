'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Navbar } from '@/components/Navbar';
import { Sidebar, TabType, roleAccessMap } from '@/components/Sidebar';
import { DashboardOverview } from '@/components/DashboardOverview';
import { GarmentCatalog } from '@/components/GarmentCatalog';
import { CustomerManagement } from '@/components/CustomerManagement';
import { OrderManagement } from '@/components/OrderManagement';
import { AvailabilityCalendar } from '@/components/AvailabilityCalendar';
import { TailoringManagement } from '@/components/TailoringManagement';
import { LaundryManagement } from '@/components/LaundryManagement';
import { RotationAlertsView } from '@/components/RotationAlertsView';
import { StoreManagement } from '@/components/StoreManagement';
import { UserManagement } from '@/components/UserManagement';
import { ReturnInspectionModal } from '@/components/ReturnInspectionModal';
import { RentalCartDrawer } from '@/components/RentalCartDrawer';
import { ContractPdfModal } from '@/components/ContractPdfModal';
import { WhatsAppNotificationModal } from '@/components/WhatsAppNotificationModal';
import { WhatsAppSettings } from '@/components/WhatsAppSettings';
import { ChangePasswordModal } from '@/components/ChangePasswordModal';
import { GlobalSearchModal } from '@/components/GlobalSearchModal';
import { QrScannerModal } from '@/components/QrScannerModal';
import { GarmentDetailModal } from '@/components/GarmentDetailModal';
import { QrLabelModal } from '@/components/QrLabelModal';
import { LookSuggestionsModal } from '@/components/LookSuggestionsModal';
import { AppShellSkeleton, TabSkeleton } from '@/components/ui/Skeleton';
import { LoginScreen, AuthSession } from '@/components/LoginScreen';
import { 
  API_BASE,
  DashboardCounts,
  Garment, Customer, CustomerMeasurements, Order, Store, User, CreateUserInput, TailoringRecord, TailoringStatus, 
  fetchDashboardCounts, fetchGarmentsByStore, fetchCustomers, fetchStores, fetchUsers, fetchOrders, fetchTailoringRecords,
  createUserApi, updateUserApi, resetUserPasswordApi, toggleUserStatusApi,
  createCustomerApi, updateCustomerApi, deleteCustomerApi, saveCustomerMeasurementsApi,
  createStoreApi, updateStoreApi, deleteStoreApi,
  createOrderApi, updateOrderApi, cancelOrderApi, registerOrderPaymentApi, convertOrderToSaleApi,
  createGarmentApi, createGarmentBatchApi, addGarmentUnitsApi, updateGarmentApi, deleteGarmentApi, releaseGarmentApi, resetGarmentWearApi, retireGarmentApi,
  createTailoringApi, updateTailoringStatusApi, updateTailoringApi, deleteTailoringApi
} from '@/lib/api';
import { CartItemMode, SizeStockEntry, UserRole } from '@/lib/types';
import { formatSize } from '@/lib/formatters';
import { getComplementCount } from '@/lib/recommendations';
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
        const validTabs: TabType[] = ['dashboard', 'garments', 'customers', 'orders', 'tailoring', 'laundry', 'alerts', 'stores', 'users', 'whatsapp'];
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
  const [isManualRefreshing, setIsManualRefreshing] = useState<boolean>(false);
  const [isOpenNewOrderModal, setIsOpenNewOrderModal] = useState<boolean>(false);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<number | undefined>(undefined);
  const [preselectedGarmentId, setPreselectedGarmentId] = useState<number | undefined>(undefined);
  const [preselectedDeliveryDate, setPreselectedDeliveryDate] = useState<string | undefined>(undefined);
  const [preselectedReturnDate, setPreselectedReturnDate] = useState<string | undefined>(undefined);
  const [preselectedEventDate, setPreselectedEventDate] = useState<string | undefined>(undefined);
  const [isOpenReturnModal, setIsOpenReturnModal] = useState<boolean>(false);
  const [selectedReturnOrderId, setSelectedReturnOrderId] = useState<number | undefined>(undefined);
  const [cart, setCart] = useState<Garment[]>([]);
  const [cartModes, setCartModes] = useState<Record<number, CartItemMode>>({});
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState<boolean>(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState<boolean>(false);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState<boolean>(false);
  const [inspectedGarment, setInspectedGarment] = useState<Garment | null>(null);
  const [qrLabelGarment, setQrLabelGarment] = useState<Garment | null>(null);
  const [lookSuggestionsGarment, setLookSuggestionsGarment] = useState<Garment | null>(null);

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
    if (showToast) {
      setIsManualRefreshing(true);
    }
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
        case 'orders':
        case 'calendar': {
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
        case 'whatsapp': {
          const counts = await countsPromise;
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
      setIsManualRefreshing(false);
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

  // Atajo global Ctrl+K / Cmd+K para Búsqueda Global
  useEffect(() => {
    if (!userSession) return;
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [userSession]);

  // Asegura clientes/ordenes disponibles si se abre el carrito, buscador global o escáner QR
  useEffect(() => {
    const needsLookupData = isCartOpen || isGlobalSearchOpen || isQrScannerOpen;
    if (!userSession || !needsLookupData) return;
    let active = true;
    const loadQuickData = async () => {
      if (!loadedTabs.customers) {
        const cData = await fetchCustomers();
        if (active) {
          setCustomers(Array.isArray(cData) ? cData : []);
          setLoadedTabs((prev) => ({ ...prev, customers: true }));
        }
      }
      if ((isGlobalSearchOpen || isQrScannerOpen) && !loadedTabs.orders) {
        const [oData, gData] = await Promise.all([
          fetchOrders(),
          garments.length === 0 ? fetchGarmentsByStore(activeStoreId) : Promise.resolve(null)
        ]);
        if (active) {
          setOrders(Array.isArray(oData) ? oData : []);
          if (Array.isArray(gData)) setGarments(gData);
          setLoadedTabs((prev) => ({ ...prev, orders: true }));
        }
      }
    };
    void loadQuickData();
    return () => {
      active = false;
    };
  }, [
    userSession,
    isCartOpen,
    isGlobalSearchOpen,
    isQrScannerOpen,
    loadedTabs.customers,
    loadedTabs.orders,
    garments.length,
    activeStoreId
  ]);

  const handleAddGarment = async (newG: Omit<Garment, 'id' | 'usosAcumulados' | 'estado'>) => {
    try {
      const saved = await createGarmentApi(newG, activeStoreId);
      setGarments((prev) => [saved, ...prev]);
      toast.success(`La prenda "${saved.nombre}" (${saved.codigoUnico}) se guardó correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar la prenda en el servidor.';
      toast.error(message);
      throw err;
    }
  };

  const handleAddGarmentBatch = async (payload: {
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
  }) => {
    try {
      const created = await createGarmentBatchApi(payload, activeStoreId);
      setGarments((prev) => [...created, ...prev]);
      const firstCode = created[0]?.codigoUnico || '';
      const lastCode = created[created.length - 1]?.codigoUnico || '';
      toast.success(
        created.length > 1
          ? `Se registraron ${created.length} unidades de "${payload.nombre}" (${firstCode} - ${lastCode}).`
          : `La prenda "${created[0]?.nombre || payload.nombre}" (${firstCode}) se guardó correctamente.`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar el lote de tallas.';
      toast.error(message);
      throw err;
    }
  };

  const handleAddGarmentUnits = async (
    baseGarmentId: number,
    tallasStock: SizeStockEntry[],
    color?: string
  ) => {
    try {
      const created = await addGarmentUnitsApi(baseGarmentId, tallasStock, color);
      setGarments((prev) => [...created, ...prev]);
      toast.success(
        `Se agregaron ${created.length} ${created.length === 1 ? 'unidad' : 'unidades'} con código correlativo al modelo.`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudieron agregar unidades al modelo.';
      toast.error(message);
      throw err;
    }
  };

  const handleUpdateGarment = async (garmentId: number, payload: Partial<Garment>) => {
    try {
      const updated = await updateGarmentApi(garmentId, payload);
      setGarments((prev) => prev.map((g) => (g.id === garmentId ? updated : g)));
      setInspectedGarment((prev) => (prev && prev.id === garmentId ? updated : prev));
      toast.success(`Prenda "${updated.nombre}" actualizada en el maestro.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar la prenda.';
      toast.error(message);
      throw err;
    }
  };

  const handleDeleteGarment = async (garment: Garment) => {
    try {
      const res = await deleteGarmentApi(garment.id);
      if (res.deleted) {
        setGarments((prev) => prev.filter((g) => g.id !== garment.id));
        setCart((prev) => prev.filter((g) => g.id !== garment.id));
        toast.success(res.message);
      } else if (res.garment) {
        setGarments((prev) => prev.map((g) => (g.id === garment.id ? res.garment! : g)));
        toast.info(res.message);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar la prenda.';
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

  const handleUpdateCustomer = async (customerId: number, data: Partial<Customer>) => {
    try {
      const updated = await updateCustomerApi(customerId, data);
      setCustomers((prev) => prev.map((c) => (c.id === customerId ? updated : c)));
      toast.success(`Cliente "${updated.nombreCompleto}" actualizado correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el cliente.';
      toast.error(message);
      throw err;
    }
  };

  const handleDeleteCustomer = async (customer: Customer) => {
    try {
      const res = await deleteCustomerApi(customer.id);
      if (res.deleted) {
        setCustomers((prev) => prev.filter((c) => c.id !== customer.id));
        toast.success(res.message);
      } else if (res.customer) {
        setCustomers((prev) => prev.map((c) => (c.id === customer.id ? res.customer! : c)));
        toast.info(res.message);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar el cliente.';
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

  const handleUpdateStore = async (storeId: number, data: Partial<Store>) => {
    try {
      const updated = await updateStoreApi(storeId, data);
      setStores((prev) => prev.map((s) => (s.id === storeId ? updated : s)));
      toast.success(`Sede "${updated.nombre}" actualizada correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar la sede.';
      toast.error(message);
      throw err;
    }
  };

  const handleDeleteStore = async (store: Store) => {
    try {
      const res = await deleteStoreApi(store.id);
      if (res.deleted) {
        setStores((prev) => prev.filter((s) => s.id !== store.id));
        if (activeStoreId === store.id) {
          setActiveStoreId(stores.find((s) => s.id !== store.id)?.id || 1);
        }
        toast.success(res.message);
      } else if (res.store) {
        setStores((prev) => prev.map((s) => (s.id === store.id ? res.store! : s)));
        toast.info(res.message);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar la sede.';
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

  const handleUpdateTailoringRecord = async (recordId: number, data: Partial<TailoringRecord>) => {
    try {
      const updated = await updateTailoringApi(recordId, data);
      setTailoringRecords((prev) => prev.map((r) => (r.id === recordId ? updated : r)));
      toast.success(`Ficha de sastrería "${updated.orderCodigo}" actualizada.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar la ficha de sastrería.';
      toast.error(message);
      throw err;
    }
  };

  const handleDeleteTailoringRecord = async (record: TailoringRecord) => {
    try {
      const res = await deleteTailoringApi(record.id);
      setTailoringRecords((prev) => prev.filter((r) => r.id !== record.id));
      toast.success(res.message);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar la ficha de sastrería.';
      toast.error(message);
      throw err;
    }
  };

  const handleUpdateOrder = async (
    orderId: number,
    data: { fechaEntregaAcordada?: string; fechaDevolucionAcordada?: string; grupoEvento?: string; fechaEvento?: string; observaciones?: string }
  ) => {
    try {
      const updated = await updateOrderApi(orderId, data);
      handleOrderUpdated(updated);
      toast.success(`Contrato ${updated.codigoContrato} actualizado.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el contrato.';
      toast.error(message);
      throw err;
    }
  };

  const handleCancelOrder = async (order: Order) => {
    try {
      const res = await cancelOrderApi(order.id);
      handleOrderUpdated(res.order);
      const releasedIds = new Set(
        (res.order.items || order.items || [])
          .filter((i) => i.tipoItem !== 'VENTA')
          .map((i) => i.garmentId)
      );
      if (releasedIds.size > 0) {
        setGarments((prev) =>
          prev.map((g) => (releasedIds.has(g.id) ? { ...g, estado: 'DISPONIBLE' } : g))
        );
      }
      toast.success(res.message);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo anular el contrato.';
      toast.error(message);
      throw err;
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
      const itemList = saved.items || newOrder.items || [];
      const soldIds = new Set(itemList.filter((i) => i.tipoItem === 'VENTA').map((i) => i.garmentId));
      const rentedIds = new Set(itemList.filter((i) => i.tipoItem !== 'VENTA').map((i) => i.garmentId));
      if (soldIds.size > 0 || rentedIds.size > 0) {
        setGarments((prev) =>
          prev.map((g) => {
            if (soldIds.has(g.id)) {
              return { ...g, estado: 'VENDIDO' };
            }
            if (rentedIds.has(g.id)) {
              return { ...g, estado: 'ALQUILADO', usosAcumulados: g.usosAcumulados + 1 };
            }
            return g;
          })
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
      const actionLabel =
        saved.tipo === 'VENTA' ? 'Compra' : saved.tipo === 'MIXTO' ? 'Orden mixta' : 'Reserva';
      toast.success(`${actionLabel} ${saved.codigoContrato} guardada correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error al registrar la reserva en el sistema.';
      toast.error(message);
      throw err;
    }
  };

  const handleReturnProcessed = (
    updatedOrderId: number,
    deductedDeposit: number,
    laundryHours: number,
    evidenciaFotos?: string[]
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id === updatedOrderId) {
          return {
            ...o,
            descuentoGarantia: deductedDeposit,
            garantiaDevueltaNeta: Math.max(0, o.montoGarantiaTotal - deductedDeposit),
            estado: 'DEVUELTO_PENDIENTE_TINTORERIA',
            evidenciaFotos: evidenciaFotos && evidenciaFotos.length > 0 ? evidenciaFotos : o.evidenciaFotos
          };
        }
        return o;
      })
    );
    const orderObj = orders.find((o) => o.id === updatedOrderId);
    const returnedGarmentIds = new Set(
      (orderObj?.items || []).filter((i) => i.tipoItem !== 'VENTA').map((i) => i.garmentId)
    );
    if (returnedGarmentIds.size > 0) {
      setGarments((prev) =>
        prev.map((g) =>
          returnedGarmentIds.has(g.id)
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

  const handleSaveCustomerMeasurements = async (
    customerId: number,
    measurements: CustomerMeasurements
  ) => {
    try {
      const updated = await saveCustomerMeasurementsApi(customerId, measurements);
      setCustomers((prev) => prev.map((c) => (c.id === customerId ? updated : c)));
      toast.success(`Medidas de ${updated.nombreCompleto} guardadas correctamente.`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudieron guardar las medidas.';
      toast.error(message);
      throw err;
    }
  };

  const handleOrderUpdated = (updatedOrder: Order) => {
    setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder } : o)));
    setSelectedOrderForPdf((prev) => (prev && prev.id === updatedOrder.id ? { ...prev, ...updatedOrder } : prev));
  };

  const handleRegisterOrderPayment = async (
    orderId: number,
    payload: { montoPagoAdicional?: number; liquidarSaldo?: boolean }
  ) => {
    try {
      const updated = await registerOrderPaymentApi(orderId, payload);
      handleOrderUpdated(updated);
      toast.success('Saldo del contrato actualizado correctamente.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el pago.';
      toast.error(message);
    }
  };

  const handleConvertOrderToSale = async (order: Order) => {
    try {
      const result = await convertOrderToSaleApi(order.id, true);
      handleOrderUpdated(result.order);
      const soldIds = new Set((result.order.items || order.items || []).map((i) => i.garmentId));
      if (soldIds.size > 0) {
        setGarments((prev) =>
          prev.map((g) => (soldIds.has(g.id) ? { ...g, estado: 'VENDIDO' } : g))
        );
      }
      toast.success(
        `Orden ${result.order.codigoContrato} convertida a compra definitiva (Diferencia liquidada: S/ ${result.diferenciaAPagar.toFixed(2)}).`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo convertir el alquiler a compra.';
      toast.error(message);
      throw err;
    }
  };

  const handleQuickBookFromCalendar = (
    garmentId: number,
    deliveryDateIso: string,
    returnDateIso?: string,
    eventDateIso?: string
  ) => {
    setPreselectedGarmentId(garmentId);
    setPreselectedDeliveryDate(deliveryDateIso);
    setPreselectedReturnDate(returnDateIso);
    setPreselectedEventDate(eventDateIso);
    setActiveTab('orders');
    setIsOpenNewOrderModal(true);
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

  
  const handleAddToCart = (garment: Garment, mode: CartItemMode = 'ALQUILAR') => {
    if (garment.estado !== 'DISPONIBLE') {
      toast.warning(`La prenda "${garment.nombre}" no está disponible actualmente.`);
      return;
    }
    if (cart.some(g => g.id === garment.id)) {
      if (mode === 'VENTA') {
        setCartModes((prev) => ({ ...prev, [garment.id]: 'VENTA' }));
        toast.info(`"${garment.nombre}" actualizada a Compra en tu carrito.`);
        return;
      }
      toast.info(`La prenda "${garment.nombre}" ya se encuentra en tu carrito.`);
      return;
    }
    const nextCartIds = [...cart.map(g => g.id), garment.id];
    const suggestionsCount = getComplementCount(garment, garments, nextCartIds);
    setCart(prev => [...prev, garment]);
    setCartModes((prev) => ({ ...prev, [garment.id]: mode }));
    toast.success(
      mode === 'VENTA'
        ? `"${garment.nombre}" agregada para Compra.`
        : `"${garment.nombre}" agregada al carrito de alquileres.`,
      {
        description:
          mode === 'VENTA' && typeof garment.precioVenta === 'number'
            ? `Talla ${formatSize(garment.talla)} • Compra S/ ${garment.precioVenta.toFixed(2)}`
            : `Talla ${formatSize(garment.talla)} • Alquiler S/ ${garment.precioAlquiler.toFixed(2)}`,
        action: suggestionsCount > 0
          ? {
              label: 'Ver complementos',
              onClick: () => setIsCartOpen(true)
            }
          : undefined
      }
    );
  };

  const handleBuyGarment = (garment: Garment) => {
    handleAddToCart(garment, 'VENTA');
    setIsCartOpen(true);
  };

  const handleToggleCartItemMode = (garmentId: number, mode: CartItemMode) => {
    setCartModes((prev) => ({ ...prev, [garmentId]: mode }));
  };

  const handleAddLookToCart = (items: Garment[]) => {
    const existingIds = new Set(cart.map((g) => g.id));
    const toAdd = items.filter((g) => g.estado === 'DISPONIBLE' && !existingIds.has(g.id));
    if (toAdd.length === 0) {
      setIsCartOpen(true);
      return;
    }
    setCart((prev) => [...prev, ...toAdd]);
    setCartModes((prev) => {
      const next = { ...prev };
      for (const item of toAdd) {
        if (!next[item.id]) next[item.id] = 'ALQUILAR';
      }
      return next;
    });
    toast.success(
      toAdd.length === 1
        ? `"${toAdd[0].nombre}" agregada al carrito.`
        : `Look completo agregado (${toAdd.length} prendas nuevas en carrito).`
    );
    setIsCartOpen(true);
  };

  const handleRemoveFromCart = (garmentId: number) => {
    setCart(prev => prev.filter(g => g.id !== garmentId));
    setCartModes((prev) => {
      const next = { ...prev };
      delete next[garmentId];
      return next;
    });
    toast.info('Prenda removida del carrito.');
  };

  const handleClearCart = () => {
    setCart([]);
    setCartModes({});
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

  const showTabSkeleton = (!loadedTabs[activeTab] && isLoading) || isManualRefreshing;
  const showBackgroundRevalidating = isLoading && Boolean(loadedTabs[activeTab]) && !isManualRefreshing;

  const canManageGarments = ['SUPER_ADMIN', 'ADMIN_SAAS', 'ADMIN_TIENDA', 'ADMIN_STORE'].includes(
    (userSession?.rol || '').toUpperCase()
  );
  const canManageStores = ['SUPER_ADMIN', 'ADMIN_SAAS'].includes(
    (userSession?.rol || '').toUpperCase()
  );

  if (isCheckingAuth) {
    return <AppShellSkeleton />;
  }

  if (!userSession) {
    return (
      <>
        
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col transition-colors duration-300">
      

      <Navbar
        currentStore={currentStore.nombre}
        onRefresh={() => void loadTabData(activeTab, true)}
        isLoading={isLoading}
        cartCount={cart.length}
        onOpenCart={() => setIsCartOpen(true)}
        userSession={userSession}
        onLogout={handleLogout}
        onOpenChangePassword={() => setIsChangePasswordOpen(true)}
        onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
        onOpenQrScanner={() => setIsQrScannerOpen(true)}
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
          onOpenMobile={() => setIsMobileMenuOpen(true)}
          onOpenGlobalSearch={() => setIsGlobalSearchOpen(true)}
          currentStore={currentStore.nombre}
          userSession={userSession}
          onOpenChangePassword={() => {
            setIsMobileMenuOpen(false);
            setIsChangePasswordOpen(true);
          }}
          onLogout={() => {
            setIsMobileMenuOpen(false);
            handleLogout();
          }}
        />

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-8 overflow-y-auto min-w-0 w-full relative">
          {showBackgroundRevalidating && (
            <div className="absolute top-0 left-0 right-0 h-0.5 skeleton-shimmer z-10" aria-hidden="true" />
          )}
          {showTabSkeleton ? (
            <TabSkeleton tab={activeTab} />
          ) : (
            <>
          {activeTab === 'dashboard' && allowedTabs.includes('dashboard') && (
            <DashboardOverview
              garments={garments}
              orders={orders}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenNewOrder={() => handleOpenNewOrder()}
              onOpenReturnModal={openReturnForOrder}
              onSendWhatsApp={(order) => setSelectedOrderForWhatsApp(order)}
              onInspectGarment={(garment) => setInspectedGarment(garment)}
            />
          )}

          {activeTab === 'garments' && allowedTabs.includes('garments') && (
            <GarmentCatalog
              garments={garments}
              orders={orders}
              storeId={activeStoreId}
              canManageGarments={canManageGarments}
              onAddGarment={handleAddGarment}
              onAddGarmentBatch={handleAddGarmentBatch}
              onAddGarmentUnits={handleAddGarmentUnits}
              onUpdateGarment={handleUpdateGarment}
              onDeleteGarment={handleDeleteGarment}
              onBookGarment={(garment) => {
                handleAddToCart(garment, 'ALQUILAR');
                setIsCartOpen(true);
              }}
              onBuyGarment={handleBuyGarment}
              onAddToCart={handleAddToCart}
              onAddLookToCart={handleAddLookToCart}
              onOpenCart={() => setIsCartOpen(true)}
              cartGarmentIds={cart.map(g => g.id)}
            />
          )}

          {activeTab === 'customers' && allowedTabs.includes('customers') && (
            <CustomerManagement
              customers={customers}
              canManageCustomers={canManageGarments}
              onAddCustomer={handleAddCustomer}
              onUpdateCustomer={handleUpdateCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onSaveMeasurements={handleSaveCustomerMeasurements}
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
              canManageOrders={canManageGarments}
              initialCustomerId={preselectedCustomerId}
              initialGarmentId={preselectedGarmentId}
              initialDeliveryDate={preselectedDeliveryDate}
              initialReturnDate={preselectedReturnDate}
              initialEventDate={preselectedEventDate}
              isOpenNewModal={isOpenNewOrderModal}
              setIsOpenNewModal={(open) => {
                setIsOpenNewOrderModal(open);
                if (!open) {
                  setPreselectedCustomerId(undefined);
                  setPreselectedGarmentId(undefined);
                  setPreselectedDeliveryDate(undefined);
                  setPreselectedReturnDate(undefined);
                  setPreselectedEventDate(undefined);
                }
              }}
              onAddOrder={handleAddOrder}
              onUpdateOrder={handleUpdateOrder}
              onCancelOrder={handleCancelOrder}
              onSaveOrderPayment={handleRegisterOrderPayment}
              onConvertOrderToSale={handleConvertOrderToSale}
              onDownloadPdf={(order) => setSelectedOrderForPdf(order)}
              onSendWhatsApp={(order) => setSelectedOrderForWhatsApp(order)}
            />
          )}

          {activeTab === 'calendar' && allowedTabs.includes('calendar') && (
            <AvailabilityCalendar
              garments={garments}
              orders={orders}
              onQuickBookDate={handleQuickBookFromCalendar}
              onSelectOrder={(order) => setSelectedOrderForPdf(order)}
              onInspectGarment={(garment) => setInspectedGarment(garment)}
            />
          )}

          {activeTab === 'tailoring' && allowedTabs.includes('tailoring') && (
            <TailoringManagement
              records={tailoringRecords}
              orders={orders}
              canManageTailoring={canManageGarments}
              onAddRecord={handleAddTailoringRecord}
              onUpdateStatus={handleUpdateTailoringStatus}
              onUpdateRecord={handleUpdateTailoringRecord}
              onDeleteRecord={handleDeleteTailoringRecord}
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
              canManageStores={canManageStores}
              onSelectActiveStore={setActiveStoreId}
              onAddStore={handleAddStore}
              onUpdateStore={handleUpdateStore}
              onDeleteStore={handleDeleteStore}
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

          {activeTab === 'whatsapp' && allowedTabs.includes('whatsapp') && (
            <WhatsAppSettings />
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
        cartModes={cartModes}
        onToggleItemMode={handleToggleCartItemMode}
        allGarments={garments}
        storeId={activeStoreId}
        onAddToCart={handleAddToCart}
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
        onOrderUpdated={handleOrderUpdated}
        onSendWhatsApp={(order) => {
          setSelectedOrderForPdf(null);
          setSelectedOrderForWhatsApp(order);
        }}
      />

      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={() => setIsGlobalSearchOpen(false)}
        garments={garments}
        customers={customers}
        orders={orders}
        onSelectGarment={(garment) => setInspectedGarment(garment)}
        onSelectCustomer={(customer) => {
          handleOpenNewOrder(customer.id);
          toast.info(`Iniciando nueva reserva para ${customer.nombreCompleto}.`);
        }}
        onSelectOrder={(order) => setSelectedOrderForPdf(order)}
      />

      <QrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        garments={garments}
        orders={orders}
        onAddToCart={(garment) => {
          handleAddToCart(garment);
          setIsCartOpen(true);
        }}
        onOpenReturnForOrder={openReturnForOrder}
        onReleaseLaundry={handleReleaseGarment}
        onInspectGarment={(garment) => setInspectedGarment(garment)}
      />

      <GarmentDetailModal
        garment={inspectedGarment}
        modelVariants={
          inspectedGarment
            ? garments.filter((g) =>
                inspectedGarment.productId && g.productId
                  ? g.productId === inspectedGarment.productId
                  : g.nombre.trim().toLowerCase() === inspectedGarment.nombre.trim().toLowerCase() &&
                    (g.color || '').trim().toLowerCase() === (inspectedGarment.color || '').trim().toLowerCase()
              )
            : []
        }
        orders={orders}
        isInCart={inspectedGarment ? cart.some((g) => g.id === inspectedGarment.id) : false}
        canEdit={canManageGarments}
        onClose={() => setInspectedGarment(null)}
        onBookNow={(garment) => {
          handleAddToCart(garment, 'ALQUILAR');
          setIsCartOpen(true);
        }}
        onBuyNow={handleBuyGarment}
        onAddToCart={handleAddToCart}
        onSuggestLook={(garment) => setLookSuggestionsGarment(garment)}
        onShowQr={(garment) => setQrLabelGarment(garment)}
      />

      <LookSuggestionsModal
        baseGarment={lookSuggestionsGarment}
        allGarments={garments}
        cartGarmentIds={cart.map((g) => g.id)}
        storeId={activeStoreId}
        onClose={() => setLookSuggestionsGarment(null)}
        onAddToCart={handleAddToCart}
        onAddLookToCart={handleAddLookToCart}
        onOpenCart={() => setIsCartOpen(true)}
      />

      <QrLabelModal
        garment={qrLabelGarment}
        onClose={() => setQrLabelGarment(null)}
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
