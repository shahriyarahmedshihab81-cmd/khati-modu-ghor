import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Download,
  ExternalLink,
  FolderTree,
  LogOut,
  MessageSquare,
  Package,
  Palette,
  Plus,
  RefreshCw,
  ShoppingCart,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { useStore } from '../../context/StoreContext';
import { db, handleFirestoreError, OperationType, storage } from '../../lib/firebase';
import { DEFAULT_CATEGORIES, DEFAULT_PRODUCTS, DEFAULT_REVIEWS, DEFAULT_SETTINGS } from '../../data/seedCatalog';
import type {
  Category,
  Coupon,
  CustomerProfile,
  NotificationItem,
  Order,
  OrderStatus,
  PaymentMethodKey,
  PaymentStatus,
  Product,
  Review,
  SiteSettings,
} from '../../types';
import { AdminCharts } from '../../components/admin/AdminCharts';
import {
  formatBDT,
  formatOrderDate,
  getOrderStatusBn,
  getPaymentMethodBn,
  getPaymentStatusBn,
  slugify,
  toBanglaDigits,
} from '../../utils/format';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'shipping'
  | 'settings'
  | 'marketing';

export const AdminDashboardPage: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    isAdmin,
    categories,
    products,
    settings,
    refreshCatalog,
    logoutAll,
    showToast,
  } = useStore();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Product Form State
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodNameBn, setProdNameBn] = useState('');
  const [prodNameEn, setProdNameEn] = useState('');
  const [prodCatId, setProdCatId] = useState(categories[0]?.id || 'cat-sundarban');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDiscountPrice, setProdDiscountPrice] = useState('');
  const [prodStock, setProdStock] = useState('25');
  const [prodWeight, setProdWeight] = useState('৫০০ গ্রাম');
  const [prodOrigin, setProdOrigin] = useState('বাংলাদেশ');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [prodFeatured, setProdFeatured] = useState(true);
  const [prodBestSeller, setProdBestSeller] = useState(false);
  const [prodNewArrival, setProdNewArrival] = useState(true);
  const [uploadingImages, setUploadingImages] = useState(false);

  // Category Form State
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catNameBn, setCatNameBn] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSortOrder, setCatSortOrder] = useState('1');

  // Settings Form State
  const [siteDraft, setSiteDraft] = useState<SiteSettings>(settings);

  // Coupon & Notification Form State
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'flat'>('percent');
  const [couponValue, setCouponValue] = useState('10');
  const [couponMinOrder, setCouponMinOrder] = useState('500');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  useEffect(() => {
    setSiteDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (authReady && (!firebaseUser || !isAdmin)) {
      navigate('/admin/login', { replace: true });
    }
  }, [authReady, firebaseUser, isAdmin, navigate]);

  const loadAdminData = useCallback(async () => {
    if (!firebaseUser || !isAdmin) return;
    setLoadingAdmin(true);
    try {
      const [ordSnap, custSnap, coupSnap, revSnap, notifSnap] = await Promise.all([
        getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'customers'), limit(100))),
        getDocs(query(collection(db, 'coupons'), limit(50))),
        getDocs(query(collection(db, 'reviews'), limit(100))),
        getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(50))),
      ]);

      const mergedOrders: Record<string, Order> = {};
      for (const d of ordSnap.docs) {
        mergedOrders[d.id] = { id: d.id, ...(d.data() as Omit<Order, 'id'>), source: 'firestore' };
      }

      const mergedCustomers: Record<string, CustomerProfile> = {};
      for (const d of custSnap.docs) {
        mergedCustomers[d.id] = d.data() as CustomerProfile;
      }

      // Also fetch server-side orders & mobile-registered customers via verified Firebase ID Token
      try {
        const idToken = await firebaseUser.getIdToken();
        const srvRes = await fetch('/api/admin/server-data', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (srvRes.ok) {
          const srvData = (await srvRes.json()) as { orders?: Order[]; customers?: CustomerProfile[] };
          for (const o of srvData.orders || []) {
            if (!mergedOrders[o.id]) {
              mergedOrders[o.id] = { ...o, source: 'server' };
            }
          }
          for (const c of srvData.customers || []) {
            if (!mergedCustomers[c.uid]) {
              mergedCustomers[c.uid] = c;
            }
          }
        }
      } catch {
        // ignore if offline
      }

      setOrders(Object.values(mergedOrders));
      setCustomers(Object.values(mergedCustomers));
      setCoupons(coupSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) })));
      setAllReviews(revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) })));
      setNotifications(notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
    } finally {
      setLoadingAdmin(false);
    }
  }, [firebaseUser, isAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleSeedFirestore = async () => {
    setSeeding(true);
    try {
      for (const cat of DEFAULT_CATEGORIES) {
        await setDoc(doc(db, 'categories', cat.id), {
          nameBn: cat.nameBn,
          nameEn: cat.nameEn || '',
          slug: cat.slug,
          description: cat.description || '',
          iconKey: cat.iconKey || 'honey',
          sortOrder: cat.sortOrder,
          active: cat.active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const p of DEFAULT_PRODUCTS) {
        await setDoc(doc(db, 'products', p.id), {
          nameBn: p.nameBn,
          nameEn: p.nameEn || '',
          slug: p.slug,
          categoryId: p.categoryId,
          categoryName: p.categoryName,
          description: p.description,
          price: p.price,
          ...(p.discountPrice ? { discountPrice: p.discountPrice } : {}),
          stock: p.stock,
          weight: p.weight || '',
          origin: p.origin || '',
          images: p.images,
          imageStyleKey: p.imageStyleKey || 'sundarban',
          featured: p.featured,
          bestSeller: p.bestSeller,
          newArrival: p.newArrival,
          ...(p.offerBadge ? { offerBadge: p.offerBadge } : {}),
          ratingAvg: p.ratingAvg || 4.9,
          ratingCount: p.ratingCount || 0,
          active: p.active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'settings', 'storefront'), {
        ...DEFAULT_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      for (const r of DEFAULT_REVIEWS) {
        await setDoc(doc(db, 'reviews', r.id), {
          productId: r.productId,
          productName: r.productName || '',
          customerUid: r.customerUid,
          customerName: r.customerName,
          rating: r.rating,
          comment: r.comment,
          approved: true,
          createdAt: serverTimestamp(),
        });
      }
      await refreshCatalog();
      await loadAdminData();
      showToast('প্রাথমিক ১২টি ক্যাটাগরি, ১২টি পণ্য এবং সেটিংস সফলভাবে Firestore-এ সেভ হয়েছে!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed_catalog');
    } finally {
      setSeeding(false);
    }
  };

  // Product Handlers
  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImages(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const storageRef = ref(storage, `products/${Date.now()}_${file.name}`);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);
        uploaded.push(url);
      }
      setProdImages((prev) => [...prev, ...uploaded].slice(0, 8));
      showToast('ছবি সফলভাবে আপলোড হয়েছে।');
    } catch {
      showToast('Firebase Storage আপলোড করতে পারেনি। অনুগ্রহ করে Firebase Console থেকে Storage চালু করুন অথবা সরাসরি ছবির লিংক দিন।');
    } finally {
      setUploadingImages(false);
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdNameBn('');
    setProdNameEn('');
    setProdPrice('');
    setProdDiscountPrice('');
    setProdStock('25');
    setProdWeight('৫০০ গ্রাম');
    setProdOrigin('বাংলাদেশ');
    setProdDesc('');
    setProdImages([]);
    setProdFeatured(true);
    setProdBestSeller(false);
    setProdNewArrival(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat = categories.find((c) => c.id === prodCatId) || categories[0];
    if (!cat || !prodNameBn.trim() || !prodPrice) return;
    const priceNum = Number(prodPrice);
    const discNum = prodDiscountPrice ? Number(prodDiscountPrice) : undefined;
    const id = editingProductId || `prod-${Date.now()}`;
    const payload = {
      nameBn: prodNameBn.trim(),
      nameEn: prodNameEn.trim(),
      slug: slugify(prodNameEn || prodNameBn || id),
      categoryId: cat.id,
      categoryName: cat.nameBn,
      description: prodDesc.trim() || prodNameBn.trim(),
      price: priceNum,
      ...(discNum && discNum > 0 && discNum <= priceNum ? { discountPrice: discNum } : {}),
      stock: Math.max(0, Number(prodStock) || 0),
      weight: prodWeight.trim(),
      origin: prodOrigin.trim(),
      images: prodImages.slice(0, 8),
      imageStyleKey: cat.iconKey || 'sundarban',
      featured: prodFeatured,
      bestSeller: prodBestSeller,
      newArrival: prodNewArrival,
      ratingAvg: 4.9,
      ratingCount: 1,
      active: true,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingProductId) {
        await updateDoc(doc(db, 'products', id), payload);
        showToast('পণ্য হালনাগাদ হয়েছে।');
      } else {
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('নতুন পণ্য যোগ হয়েছে।');
      }
      resetProductForm();
      await refreshCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    }
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdNameBn(p.nameBn);
    setProdNameEn(p.nameEn || '');
    setProdCatId(p.categoryId);
    setProdPrice(String(p.price));
    setProdDiscountPrice(p.discountPrice ? String(p.discountPrice) : '');
    setProdStock(String(p.stock));
    setProdWeight(p.weight || '');
    setProdOrigin(p.origin || '');
    setProdDesc(p.description);
    setProdImages(p.images || []);
    setProdFeatured(p.featured);
    setProdBestSeller(p.bestSeller);
    setProdNewArrival(p.newArrival);
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteDoc(doc(db, 'products', productId));
      showToast('পণ্যটি মুছে ফেলা হয়েছে।');
      await refreshCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
    }
  };

  // Category Handlers
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameBn.trim()) return;
    const id = editingCatId || `cat-${Date.now()}`;
    const payload = {
      nameBn: catNameBn.trim(),
      nameEn: catNameEn.trim(),
      slug: slugify(catNameEn || id),
      description: catDesc.trim(),
      iconKey: 'honey',
      sortOrder: Number(catSortOrder) || 1,
      active: true,
      updatedAt: serverTimestamp(),
    };
    try {
      if (editingCatId) {
        await updateDoc(doc(db, 'categories', id), payload);
      } else {
        await setDoc(doc(db, 'categories', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      setEditingCatId(null);
      setCatNameBn('');
      setCatNameEn('');
      setCatDesc('');
      showToast('ক্যাটাগরি সংরক্ষিত হয়েছে।');
      await refreshCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    try {
      await deleteDoc(doc(db, 'categories', catId));
      showToast('ক্যাটাগরি মুছে ফেলা হয়েছে।');
      await refreshCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
    }
  };

  // Order Handlers
  const handleUpdateOrder = async (
    order: Order,
    updates: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus },
  ) => {
    try {
      if (order.source === 'firestore') {
        await updateDoc(doc(db, 'orders', order.id), {
          ...updates,
          updatedAt: serverTimestamp(),
        });
      }
      if (firebaseUser) {
        const idToken = await firebaseUser.getIdToken();
        await fetch(`/api/admin/server-orders/${order.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify(updates),
        });
      }
      showToast('অর্ডারের অবস্থা হালনাগাদ হয়েছে।');
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  // Customer Block Toggle
  const handleToggleBlockCustomer = async (cust: CustomerProfile) => {
    try {
      const nextBlocked = !cust.blocked;
      try {
        await updateDoc(doc(db, 'customers', cust.uid), {
          blocked: nextBlocked,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // might be server-only customer
      }
      if (firebaseUser && cust.phone) {
        const idToken = await firebaseUser.getIdToken();
        await fetch(`/api/admin/server-customers/${encodeURIComponent(cust.phone)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ blocked: nextBlocked }),
        });
      }
      showToast(nextBlocked ? 'গ্রাহক অ্যাকাউন্ট ব্লক করা হয়েছে।' : 'গ্রাহক অ্যাকাউন্ট সচল করা হয়েছে।');
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${cust.uid}`);
    }
  };

  // Save Storefront Settings
  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'storefront'), {
        ...siteDraft,
        updatedAt: serverTimestamp(),
      });
      showToast('ওয়েবসাইট সেটিংস লাইভ আপডেট হয়েছে!');
      await refreshCatalog();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/storefront');
    }
  };

  // Coupons, Reviews & Notifications
  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (code.length < 2) return;
    try {
      await setDoc(doc(db, 'coupons', code), {
        code,
        discountType: couponType,
        discountValue: Number(couponValue) || 10,
        minOrderAmount: Number(couponMinOrder) || 0,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCouponCode('');
      showToast(`"${code}" কুপন তৈরি হয়েছে।`);
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `coupons/${code}`);
    }
  };

  const handlePublishNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    try {
      await addDoc(collection(db, 'notifications'), {
        title: notifTitle.trim(),
        message: notifMessage.trim(),
        targetRole: 'all',
        read: false,
        createdAt: serverTimestamp(),
      });
      setNotifTitle('');
      setNotifMessage('');
      showToast('নোটিফিকেশন প্রকাশিত হয়েছে।');
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'notifications');
    }
  };

  // Export CSV Sales Report (Requirement #20)
  const handleExportReport = () => {
    const header = [
      'Order Number',
      'Customer Name',
      'Phone',
      'Shipping Area',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Subtotal',
      'Delivery Charge',
      'Total Amount',
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      `"${o.customerName.replace(/"/g, '""')}"`,
      o.customerPhone,
      `"${o.shippingArea.replace(/"/g, '""')}"`,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
      o.subtotal,
      o.deliveryCharge,
      o.totalAmount,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khati-modhu-ghor-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('বিক্রয় ও অর্ডার রিপোর্ট (CSV) ডাউনলোড হয়েছে।');
  };

  if (!authReady || !firebaseUser || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F2]">
        <p className="text-sm text-[#143D28]">অনুমতি যাচাই হচ্ছে...</p>
      </div>
    );
  }

  const totalSales = orders
    .filter((o) => o.orderStatus !== 'cancelled')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const pendingOrders = orders.filter((o) => o.orderStatus === 'pending').length;
  const completedOrders = orders.filter((o) => o.orderStatus === 'delivered').length;

  const navItems: Array<{ key: AdminTab; label: string; icon: React.ReactNode }> = [
    { key: 'overview', label: 'ড্যাশবোর্ড ও বিশ্লেষণ', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'products', label: 'পণ্য ব্যবস্থাপনা', icon: <Package className="w-4 h-4" /> },
    { key: 'categories', label: 'ক্যাটাগরি সমূহ', icon: <FolderTree className="w-4 h-4" /> },
    { key: 'orders', label: 'অর্ডার ও রিপোর্ট', icon: <ShoppingCart className="w-4 h-4" /> },
    { key: 'customers', label: 'গ্রাহক তালিকা', icon: <Users className="w-4 h-4" /> },
    { key: 'shipping', label: 'ডেলিভারি ও পেমেন্ট', icon: <Truck className="w-4 h-4" /> },
    { key: 'settings', label: 'সাইট ও ব্যানার সেটিংস', icon: <Palette className="w-4 h-4" /> },
    { key: 'marketing', label: 'রিভিউ, কুপন ও নোটিফিকেশন', icon: <Bell className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F2]">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#0F2E1E] text-[#FAF8F2] shrink-0 flex flex-col justify-between p-5">
        <div className="space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-white/10">
            <img
              src={settings.logoUrl || '/assets/aistudio/1796983035295_6bfd352c.jpg'}
              alt={settings.brandName}
              className="w-9 h-9 rounded-full object-cover"
            />
            <div className="min-w-0">
              <p className="font-display font-bold text-sm truncate">{settings.brandName}</p>
              <p className="text-[11px] text-[#FBBF24]">অ্যাডমিন কন্ট্রোল প্যানেল</p>
            </div>
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left transition-colors ${
                  tab === item.key
                    ? 'bg-[#D97706] text-white'
                    : 'text-[#FAF8F2]/80 hover:bg-white/10'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-6 mt-6 border-t border-white/10 space-y-2">
          <Link
            to="/"
            className="flex items-center justify-between px-3 py-2 rounded-lg text-xs bg-white/10 hover:bg-white/15"
          >
            <span>লাইভ ওয়েবসাইট দেখুন</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => {
              void logoutAll();
              navigate('/admin/login');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-red-200 hover:bg-red-500/20"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>সুরক্ষিত লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 p-5 sm:p-8 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#143D28]/10">
          <div>
            <p className="text-xs text-[#142419]/60">অ্যাডমিন / {navItems.find((n) => n.key === tab)?.label}</p>
            <h1 className="font-display text-2xl font-bold text-[#143D28]">
              {navItems.find((n) => n.key === tab)?.label}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleSeedFirestore()}
              disabled={seeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#143D28] text-white text-xs font-semibold hover:bg-[#0F2E1E]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
              <span>{seeding ? 'সিঙ্ক হচ্ছে...' : 'প্রাথমিক ক্যাটালগ Firestore-এ সেভ করুন'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D97706] text-white text-xs font-semibold hover:bg-[#B45309]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV রিপোর্ট ডাউনলোড</span>
            </button>
          </div>
        </header>

        {/* TAB: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 tabular-nums">
              {[
                { label: 'মোট বিক্রয়', value: formatBDT(totalSales) },
                { label: 'মোট অর্ডার', value: toBanglaDigits(orders.length) },
                { label: 'অপেক্ষমাণ অর্ডার', value: toBanglaDigits(pendingOrders) },
                { label: 'সম্পন্ন অর্ডার', value: toBanglaDigits(completedOrders) },
                { label: 'মোট গ্রাহক', value: toBanglaDigits(customers.length) },
                { label: 'মোট পণ্য', value: toBanglaDigits(products.length) },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#143D28]/15 rounded-xl p-4 space-y-1">
                  <p className="text-xs text-[#142419]/65">{kpi.label}</p>
                  <p className="text-xl font-bold text-[#143D28]">{kpi.value}</p>
                </div>
              ))}
            </div>

            <AdminCharts orders={orders} />
          </div>
        )}

        {/* TAB: PRODUCTS */}
        {tab === 'products' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveProduct}
              className="xl:col-span-5 bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#143D28]">
                  {editingProductId ? 'পণ্য সম্পাদনা করুন' : 'নতুন পণ্য যোগ করুন'}
                </h2>
                {editingProductId && (
                  <button type="button" onClick={resetProductForm} className="text-xs text-[#D97706] hover:underline">
                    নতুন ফর্ম
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">পণ্যের নাম (বাংলা) *</label>
                  <input
                    type="text"
                    required
                    value={prodNameBn}
                    onChange={(e) => setProdNameBn(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">পণ্যের নাম (ইংরেজি)</label>
                  <input
                    type="text"
                    value={prodNameEn}
                    onChange={(e) => setProdNameEn(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">ক্যাটাগরি *</label>
                  <select
                    value={prodCatId}
                    onChange={(e) => setProdCatId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameBn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">ওজন / পরিমাণ</label>
                  <input
                    type="text"
                    value={prodWeight}
                    onChange={(e) => setProdWeight(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">মূল্য (৳) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">ছাড়ের মূল্য (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={prodDiscountPrice}
                    onChange={(e) => setProdDiscountPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">স্টক *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">উৎস / স্থান</label>
                <input
                  type="text"
                  value={prodOrigin}
                  onChange={(e) => setProdOrigin(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">বিস্তারিত বিবরণ *</label>
                <textarea
                  rows={3}
                  required
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>

              {/* Multi-image upload & URL */}
              <div className="space-y-2">
                <label className="block text-xs font-medium">একাধিক ছবি আপলোড বা URL যোগ করুন</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    placeholder="ছবির URL পেস্ট করুন"
                    className="flex-1 px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newImageUrl.trim()) {
                        setProdImages((p) => [...p, newImageUrl.trim()].slice(0, 8));
                        setNewImageUrl('');
                      }
                    }}
                    className="px-3 py-2 rounded-lg bg-[#143D28] text-white text-xs font-semibold"
                  >
                    যোগ
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#143D28]/30 text-xs cursor-pointer hover:bg-[#FAF8F2]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImages ? 'আপলোড হচ্ছে...' : 'Firebase Storage-এ ছবি আপলোড করুন'}</span>
                  <input type="file" multiple accept="image/*" onChange={handleImageFileUpload} className="hidden" />
                </label>

                {prodImages.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {prodImages.map((img, i) => (
                      <div key={i} className="relative w-14 h-14 rounded-lg overflow-hidden border border-[#143D28]/20">
                        <img src={img} alt="preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setProdImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute top-0 right-0 bg-black/70 text-white text-[10px] px-1"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={prodFeatured} onChange={(e) => setProdFeatured(e.target.checked)} />
                  <span>ফিচার্ড</span>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={prodBestSeller} onChange={(e) => setProdBestSeller(e.target.checked)} />
                  <span>বেস্ট সেলার</span>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={prodNewArrival} onChange={(e) => setProdNewArrival(e.target.checked)} />
                  <span>নতুন পণ্য</span>
                </label>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#D97706] text-white text-sm font-semibold hover:bg-[#B45309]"
              >
                {editingProductId ? 'পণ্য আপডেট করুন' : 'পণ্য সংরক্ষণ করুন'}
              </button>
            </form>

            <div className="xl:col-span-7 bg-white border border-[#143D28]/15 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F2] border-b border-[#143D28]/10 text-[#142419]/70">
                    <tr>
                      <th className="p-3.5">পণ্য</th>
                      <th className="p-3.5">ক্যাটাগরি</th>
                      <th className="p-3.5 text-right">মূল্য</th>
                      <th className="p-3.5 text-right">স্টক</th>
                      <th className="p-3.5 text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#143D28]/10 tabular-nums">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAF8F2]/60">
                        <td className="p-3.5 font-semibold text-[#142419] max-w-[200px] truncate">{p.nameBn}</td>
                        <td className="p-3.5 text-[#142419]/75">{p.categoryName}</td>
                        <td className="p-3.5 text-right font-semibold text-[#143D28]">
                          {formatBDT(p.discountPrice || p.price)}
                        </td>
                        <td className="p-3.5 text-right">{toBanglaDigits(p.stock)}</td>
                        <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEditProduct(p)}
                            className="text-[#D97706] font-semibold hover:underline"
                          >
                            সম্পাদনা
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(p.id)}
                            className="text-[#DC2626] font-semibold hover:underline"
                          >
                            মুছুন
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: CATEGORIES */}
        {tab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveCategory}
              className="lg:col-span-4 bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#143D28]">
                {editingCatId ? 'ক্যাটাগরি সম্পাদনা' : 'নতুন ক্যাটাগরি যোগ করুন'}
              </h2>
              <div>
                <label className="block text-xs font-medium mb-1">নাম (বাংলা) *</label>
                <input
                  type="text"
                  required
                  value={catNameBn}
                  onChange={(e) => setCatNameBn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">নাম (ইংরেজি)</label>
                <input
                  type="text"
                  value={catNameEn}
                  onChange={(e) => setCatNameEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">সংক্ষিপ্ত বিবরণ</label>
                <textarea
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">ক্রম (Sort Order)</label>
                <input
                  type="number"
                  value={catSortOrder}
                  onChange={(e) => setCatSortOrder(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#143D28] text-white text-sm font-semibold"
              >
                সংরক্ষণ করুন
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-[#143D28]/15 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] border-b border-[#143D28]/10">
                  <tr>
                    <th className="p-3.5">ক্রম</th>
                    <th className="p-3.5">ক্যাটাগরি</th>
                    <th className="p-3.5">বিবরণ</th>
                    <th className="p-3.5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#143D28]/10">
                  {categories.map((cat: Category) => (
                    <tr key={cat.id}>
                      <td className="p-3.5 tabular-nums">{toBanglaDigits(cat.sortOrder)}</td>
                      <td className="p-3.5 font-semibold text-[#143D28]">{cat.nameBn}</td>
                      <td className="p-3.5 text-[#142419]/70 max-w-xs truncate">{cat.description}</td>
                      <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setCatNameBn(cat.nameBn);
                            setCatNameEn(cat.nameEn || '');
                            setCatDesc(cat.description || '');
                            setCatSortOrder(String(cat.sortOrder));
                          }}
                          className="text-[#D97706] font-semibold hover:underline"
                        >
                          সম্পাদনা
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCategory(cat.id)}
                          className="text-[#DC2626] font-semibold hover:underline"
                        >
                          মুছুন
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB: ORDERS */}
        {tab === 'orders' && (
          <div className="bg-white border border-[#143D28]/15 rounded-xl overflow-hidden">
            {loadingAdmin ? (
              <p className="p-6 text-sm">অর্ডার লোড হচ্ছে...</p>
            ) : orders.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#142419]/70">এখনো কোনো অর্ডার আসেনি।</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F2] border-b border-[#143D28]/10">
                    <tr>
                      <th className="p-3.5">অর্ডার নম্বর</th>
                      <th className="p-3.5">গ্রাহক ও ঠিকানা</th>
                      <th className="p-3.5">পেমেন্ট</th>
                      <th className="p-3.5 text-right">মোট টাকা</th>
                      <th className="p-3.5">পেমেন্ট স্ট্যাটাস</th>
                      <th className="p-3.5">অর্ডার স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#143D28]/10 tabular-nums">
                    {orders.map((o) => (
                      <tr key={o.id} className="hover:bg-[#FAF8F2]/50">
                        <td className="p-3.5 font-mono-num font-bold text-[#143D28]">
                          {o.orderNumber}
                          <div className="text-[10px] font-sans font-normal text-[#142419]/60">
                            {formatOrderDate(o.createdAt)}
                          </div>
                        </td>
                        <td className="p-3.5">
                          <div className="font-semibold">{o.customerName}</div>
                          <div className="text-[#142419]/70">{o.customerPhone} · {o.shippingArea}</div>
                        </td>
                        <td className="p-3.5">
                          <div>{getPaymentMethodBn(o.paymentMethod)}</div>
                          {o.paymentRef && <div className="text-[10px] font-mono-num text-[#B45309]">{o.paymentRef}</div>}
                        </td>
                        <td className="p-3.5 text-right font-bold text-[#143D28]">{formatBDT(o.totalAmount)}</td>
                        <td className="p-3.5">
                          <select
                            value={o.paymentStatus}
                            onChange={(e) =>
                              void handleUpdateOrder(o, { paymentStatus: e.target.value as PaymentStatus })
                            }
                            className="px-2 py-1 rounded border border-[#143D28]/20 bg-[#FAF8F2]"
                          >
                            {(['pending', 'verified', 'paid', 'failed'] as PaymentStatus[]).map((ps) => (
                              <option key={ps} value={ps}>
                                {getPaymentStatusBn(ps)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3.5">
                          <select
                            value={o.orderStatus}
                            onChange={(e) =>
                              void handleUpdateOrder(o, { orderStatus: e.target.value as OrderStatus })
                            }
                            className="px-2 py-1 rounded border border-[#143D28]/20 bg-[#FAF8F2]"
                          >
                            {(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'] as OrderStatus[]).map(
                              (os) => (
                                <option key={os} value={os}>
                                  {getOrderStatusBn(os)}
                                </option>
                              ),
                            )}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB: CUSTOMERS */}
        {tab === 'customers' && (
          <div className="bg-white border border-[#143D28]/15 rounded-xl overflow-hidden">
            {customers.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#142419]/70">এখনো কোনো নিবন্ধিত গ্রাহক নেই।</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] border-b border-[#143D28]/10">
                  <tr>
                    <th className="p-3.5">নাম</th>
                    <th className="p-3.5">মোবাইল / ইমেইল</th>
                    <th className="p-3.5">ঠিকানা সংখ্যা</th>
                    <th className="p-3.5">অবস্থা</th>
                    <th className="p-3.5 text-right">নিয়ন্ত্রণ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#143D28]/10">
                  {customers.map((c) => (
                    <tr key={c.uid}>
                      <td className="p-3.5 font-semibold text-[#143D28]">{c.name}</td>
                      <td className="p-3.5">{c.phone || c.email || '—'}</td>
                      <td className="p-3.5 tabular-nums">{toBanglaDigits(c.addresses?.length || 0)}</td>
                      <td className="p-3.5">
                        <span className={c.blocked ? 'text-[#DC2626] font-semibold' : 'text-[#16A34A] font-semibold'}>
                          {c.blocked ? 'ব্লকড' : 'সচল'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleToggleBlockCustomer(c)}
                          className="text-xs font-semibold text-[#D97706] hover:underline"
                        >
                          {c.blocked ? 'আনব্লক করুন' : 'ব্লক করুন'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB: SHIPPING & PAYMENTS */}
        {tab === 'shipping' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#143D28]">ডেলিভারি এলাকা ও চার্জ</h2>
                <button
                  type="button"
                  onClick={() =>
                    setSiteDraft((s) => ({
                      ...s,
                      deliveryAreas: [
                        ...s.deliveryAreas,
                        { id: `area-${Date.now()}`, name: 'নতুন এলাকা', charge: 100, estimatedDays: '২-৩ দিন', active: true },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#D97706]"
                >
                  <Plus className="w-3.5 h-3.5" /> এলাকা যোগ করুন
                </button>
              </div>

              <div className="space-y-3">
                {siteDraft.deliveryAreas.map((area, idx) => (
                  <div key={area.id} className="grid grid-cols-12 gap-2 items-center bg-[#FAF8F2] p-3 rounded-lg">
                    <input
                      type="text"
                      value={area.name}
                      onChange={(e) => {
                        const next = [...siteDraft.deliveryAreas];
                        next[idx] = { ...area, name: e.target.value };
                        setSiteDraft({ ...siteDraft, deliveryAreas: next });
                      }}
                      className="col-span-5 px-2.5 py-1.5 rounded border border-[#143D28]/20 bg-white text-xs"
                    />
                    <input
                      type="number"
                      value={area.charge}
                      onChange={(e) => {
                        const next = [...siteDraft.deliveryAreas];
                        next[idx] = { ...area, charge: Number(e.target.value) || 0 };
                        setSiteDraft({ ...siteDraft, deliveryAreas: next });
                      }}
                      className="col-span-3 px-2.5 py-1.5 rounded border border-[#143D28]/20 bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={area.estimatedDays}
                      onChange={(e) => {
                        const next = [...siteDraft.deliveryAreas];
                        next[idx] = { ...area, estimatedDays: e.target.value };
                        setSiteDraft({ ...siteDraft, deliveryAreas: next });
                      }}
                      className="col-span-3 px-2.5 py-1.5 rounded border border-[#143D28]/20 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSiteDraft({
                          ...siteDraft,
                          deliveryAreas: siteDraft.deliveryAreas.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 text-[#DC2626] flex justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleSaveSettings()}
                className="px-5 py-2.5 bg-[#143D28] text-white text-xs font-semibold rounded-lg"
              >
                ডেলিভারি সেটিংস সেভ করুন
              </button>
            </div>

            <div className="bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#143D28]">পেমেন্ট মেথড ব্যবস্থাপনা</h2>
              <div className="space-y-3">
                {(Object.keys(siteDraft.paymentMethods) as PaymentMethodKey[]).map((key) => {
                  const cfg = siteDraft.paymentMethods[key];
                  return (
                    <div key={key} className="bg-[#FAF8F2] p-3.5 rounded-lg space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#143D28]">{cfg.label}</span>
                        <label className="inline-flex items-center gap-1.5 font-medium">
                          <input
                            type="checkbox"
                            checked={cfg.enabled}
                            onChange={(e) =>
                              setSiteDraft({
                                ...siteDraft,
                                paymentMethods: {
                                  ...siteDraft.paymentMethods,
                                  [key]: { ...cfg, enabled: e.target.checked },
                                },
                              })
                            }
                          />
                          <span>সক্রিয়</span>
                        </label>
                      </div>
                      {key !== 'cod' && key !== 'online' && (
                        <input
                          type="text"
                          value={cfg.accountNumber || ''}
                          onChange={(e) =>
                            setSiteDraft({
                              ...siteDraft,
                              paymentMethods: {
                                ...siteDraft.paymentMethods,
                                [key]: { ...cfg, accountNumber: e.target.value },
                              },
                            })
                          }
                          placeholder="অ্যাকাউন্ট / মার্চেন্ট নম্বর"
                          className="w-full px-2.5 py-1.5 rounded border border-[#143D28]/20 bg-white"
                        />
                      )}
                      <input
                        type="text"
                        value={cfg.instructions}
                        onChange={(e) =>
                          setSiteDraft({
                            ...siteDraft,
                            paymentMethods: {
                              ...siteDraft.paymentMethods,
                              [key]: { ...cfg, instructions: e.target.value },
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-[#143D28]/20 bg-white"
                      />
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => void handleSaveSettings()}
                className="px-5 py-2.5 bg-[#D97706] text-white text-xs font-semibold rounded-lg"
              >
                পেমেন্ট সেটিংস সেভ করুন
              </button>
            </div>
          </div>
        )}

        {/* TAB: SITE & BANNER SETTINGS */}
        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-6 max-w-4xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">ওয়েবসাইটের নাম</label>
                <input
                  type="text"
                  value={siteDraft.brandName}
                  onChange={(e) => setSiteDraft({ ...siteDraft, brandName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">ট্যাগলাইন</label>
                <input
                  type="text"
                  value={siteDraft.tagline}
                  onChange={(e) => setSiteDraft({ ...siteDraft, tagline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">লোগো URL</label>
                <input
                  type="text"
                  value={siteDraft.logoUrl || ''}
                  onChange={(e) => setSiteDraft({ ...siteDraft, logoUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">প্রাইমারি রঙ (সবুজ)</label>
                  <input
                    type="color"
                    value={siteDraft.primaryColor || '#143D28'}
                    onChange={(e) => setSiteDraft({ ...siteDraft, primaryColor: e.target.value })}
                    className="w-full h-10 rounded-lg border border-[#143D28]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">অ্যাকসেন্ট রঙ (সোনালি)</label>
                  <input
                    type="color"
                    value={siteDraft.accentColor || '#D97706'}
                    onChange={(e) => setSiteDraft({ ...siteDraft, accentColor: e.target.value })}
                    className="w-full h-10 rounded-lg border border-[#143D28]/20"
                  />
                </div>
              </div>
            </div>

            {siteDraft.heroBanners[0] && (
              <div className="border-t border-[#143D28]/10 pt-5 space-y-3">
                <h3 className="font-display text-base font-bold text-[#143D28]">হোমপেজ হিরো ব্যানার কাস্টমাইজেশন</h3>
                <input
                  type="text"
                  value={siteDraft.heroBanners[0].title}
                  onChange={(e) => {
                    const next = [...siteDraft.heroBanners];
                    next[0] = { ...next[0], title: e.target.value };
                    setSiteDraft({ ...siteDraft, heroBanners: next });
                  }}
                  placeholder="হিরো শিরোনাম"
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
                <textarea
                  rows={2}
                  value={siteDraft.heroBanners[0].subtitle}
                  onChange={(e) => {
                    const next = [...siteDraft.heroBanners];
                    next[0] = { ...next[0], subtitle: e.target.value };
                    setSiteDraft({ ...siteDraft, heroBanners: next });
                  }}
                  placeholder="হিরো সাবটাইটেল"
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={siteDraft.heroBanners[0].ctaText}
                    onChange={(e) => {
                      const next = [...siteDraft.heroBanners];
                      next[0] = { ...next[0], ctaText: e.target.value };
                      setSiteDraft({ ...siteDraft, heroBanners: next });
                    }}
                    placeholder="বাটন টেক্সট"
                    className="px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                  <input
                    type="text"
                    value={siteDraft.heroBanners[0].imageUrl || ''}
                    onChange={(e) => {
                      const next = [...siteDraft.heroBanners];
                      next[0] = { ...next[0], imageUrl: e.target.value };
                      setSiteDraft({ ...siteDraft, heroBanners: next });
                    }}
                    placeholder="ব্যানার ছবি URL"
                    className="px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                  />
                </div>
              </div>
            )}

            <div className="border-t border-[#143D28]/10 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">যোগাযোগ ফোন</label>
                <input
                  type="text"
                  value={siteDraft.contactPhone}
                  onChange={(e) => setSiteDraft({ ...siteDraft, contactPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">হোয়াটসঅ্যাপ নম্বর (কোডসহ, যেমন: 88017...)</label>
                <input
                  type="text"
                  value={siteDraft.whatsappNumber}
                  onChange={(e) => setSiteDraft({ ...siteDraft, whatsappNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">ইমেইল</label>
                <input
                  type="email"
                  value={siteDraft.contactEmail}
                  onChange={(e) => setSiteDraft({ ...siteDraft, contactEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">ঠিকানা</label>
                <input
                  type="text"
                  value={siteDraft.address}
                  onChange={(e) => setSiteDraft({ ...siteDraft, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">ফুটার তথ্য</label>
                <textarea
                  rows={2}
                  value={siteDraft.footerText}
                  onChange={(e) => setSiteDraft({ ...siteDraft, footerText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">টপ অফার বার টেক্সট</label>
                <input
                  type="text"
                  value={siteDraft.announcementText}
                  onChange={(e) => setSiteDraft({ ...siteDraft, announcementText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-lg bg-[#143D28] text-white text-sm font-semibold hover:bg-[#0F2E1E]"
            >
              সব পরিবর্তন লাইভ ওয়েবসাইটে সেভ করুন
            </button>
          </form>
        )}

        {/* TAB: MARKETING, REVIEWS & NOTIFICATIONS */}
        {tab === 'marketing' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Coupons */}
            <div className="lg:col-span-5 space-y-6">
              <form onSubmit={handleCreateCoupon} className="bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#143D28] flex items-center gap-2">
                  <Tag className="w-4 h-4" /> নতুন কুপন ও অফার
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="কোড (যেমন: EID20)"
                    className="px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-xs uppercase"
                  />
                  <select
                    value={couponType}
                    onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat')}
                    className="px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-xs"
                  >
                    <option value="percent">শতাংশ (%)</option>
                    <option value="flat">নির্দিষ্ট টাকা (৳)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    required
                    value={couponValue}
                    onChange={(e) => setCouponValue(e.target.value)}
                    placeholder="ছাড়ের পরিমাণ"
                    className="px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-xs"
                  />
                  <input
                    type="number"
                    required
                    value={couponMinOrder}
                    onChange={(e) => setCouponMinOrder(e.target.value)}
                    placeholder="ন্যূনতম অর্ডার (৳)"
                    className="px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-xs"
                  />
                </div>
                <button type="submit" className="w-full py-2.5 bg-[#D97706] text-white text-xs font-semibold rounded-lg">
                  কুপন তৈরি করুন
                </button>

                <div className="space-y-2 pt-2">
                  {coupons.map((cp) => (
                    <div key={cp.id} className="flex items-center justify-between bg-[#FAF8F2] p-2.5 rounded-lg text-xs">
                      <span className="font-mono-num font-bold text-[#143D28]">
                        {cp.code} ({cp.discountType === 'percent' ? `${cp.discountValue}%` : formatBDT(cp.discountValue)})
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'coupons', cp.id));
                          await loadAdminData();
                        }}
                        className="text-[#DC2626] font-semibold"
                      >
                        মুছুন
                      </button>
                    </div>
                  ))}
                </div>
              </form>

              <form onSubmit={handlePublishNotification} className="bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#143D28] flex items-center gap-2">
                  <Bell className="w-4 h-4" /> নোটিফিকেশন পাঠান
                </h2>
                <input
                  type="text"
                  required
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="শিরোনাম"
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-xs"
                />
                <textarea
                  rows={2}
                  required
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder="বার্তা"
                  className="w-full px-3 py-2 rounded-lg border border-[#143D28]/20 bg-[#FAF8F2] text-xs"
                />
                <button type="submit" className="w-full py-2.5 bg-[#143D28] text-white text-xs font-semibold rounded-lg">
                  প্রকাশ করুন
                </button>
                <div className="space-y-2 pt-2">
                  {notifications.slice(0, 5).map((n) => (
                    <div key={n.id} className="bg-[#FAF8F2] p-2.5 rounded-lg text-xs flex justify-between gap-2">
                      <div>
                        <p className="font-semibold">{n.title}</p>
                        <p className="text-[#142419]/70">{n.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteDoc(doc(db, 'notifications', n.id));
                          await loadAdminData();
                        }}
                        className="text-[#DC2626]"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </form>
            </div>

            {/* Reviews Moderation */}
            <div className="lg:col-span-7 bg-white border border-[#143D28]/15 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#143D28] flex items-center gap-2">
                <MessageSquare className="w-4 h-4" /> গ্রাহকদের রিভিউ ব্যবস্থাপনা
              </h2>
              {allReviews.length === 0 ? (
                <p className="text-xs text-[#142419]/70">কোনো রিভিউ পাওয়া যায়নি।</p>
              ) : (
                <div className="space-y-3">
                  {allReviews.map((rev) => (
                    <div key={rev.id} className="bg-[#FAF8F2] p-4 rounded-xl space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#143D28]">
                          {rev.customerName} · {toBanglaDigits(rev.rating)}★
                        </span>
                        <div className="space-x-3">
                          <button
                            type="button"
                            onClick={async () => {
                              await updateDoc(doc(db, 'reviews', rev.id), { approved: !rev.approved });
                              await loadAdminData();
                              await refreshCatalog();
                            }}
                            className="font-semibold text-[#143D28] hover:underline"
                          >
                            {rev.approved ? 'লুকান' : 'অনুমোদন দিন'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDoc(doc(db, 'reviews', rev.id));
                              await loadAdminData();
                              await refreshCatalog();
                            }}
                            className="font-semibold text-[#DC2626] hover:underline"
                          >
                            মুছুন
                          </button>
                        </div>
                      </div>
                      <p className="text-[#142419]/85">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
