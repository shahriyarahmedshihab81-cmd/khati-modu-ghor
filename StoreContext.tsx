import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { ADMIN_EMAILS, auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_CATEGORIES, DEFAULT_PRODUCTS, DEFAULT_REVIEWS, DEFAULT_SETTINGS } from '../data/seedCatalog';
import type {
  CartItem,
  Category,
  CustomerProfile,
  NotificationItem,
  Product,
  Review,
  SiteSettings,
} from '../types';

interface StoreContextValue {
  // Catalog & Settings
  categories: Category[];
  products: Product[];
  settings: SiteSettings;
  reviews: Review[];
  notifications: NotificationItem[];
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;

  // Auth (Firebase + Customer Session)
  authReady: boolean;
  firebaseUser: User | null;
  isAdmin: boolean;
  customerToken: string | null;
  customerProfile: CustomerProfile | null;
  setCustomerSession: (token: string | null, profile: CustomerProfile | null) => void;
  logoutAll: () => Promise<void>;

  // Cart & Wishlist
  cart: CartItem[];
  wishlist: string[];
  addToCart: (product: Product, quantity?: number) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  cartCount: number;
  cartSubtotal: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'kmg_cart_v1';
const WISHLIST_STORAGE_KEY = 'kmg_wishlist_v1';

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [reviews, setReviews] = useState<Review[]>(DEFAULT_REVIEWS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Bearer token held strictly in memory (never in localStorage)
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const [catSnap, prodSnap, setSnap, revSnap, notifSnap] = await Promise.all([
        getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(50))),
        getDocs(query(collection(db, 'products'), limit(100))),
        getDoc(doc(db, 'settings', 'storefront')),
        getDocs(query(collection(db, 'reviews'), where('approved', '==', true), limit(50))),
        getDocs(query(collection(db, 'notifications'), where('targetRole', '==', 'all'), limit(10))),
      ]);

      if (!catSnap.empty) {
        setCategories(catSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Category)));
      }
      if (!prodSnap.empty) {
        setProducts(prodSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)));
      }
      if (setSnap.exists()) {
        setSettings({ ...DEFAULT_SETTINGS, ...(setSnap.data() as Partial<SiteSettings>) });
      }
      if (!revSnap.empty) {
        setReviews(revSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Review)));
      }
      if (!notifSnap.empty) {
        setNotifications(notifSnap.docs.map((d) => ({ id: d.id, ...d.data() } as NotificationItem)));
      }
    } catch (err) {
      // Keep default catalog available while logging diagnostics cleanly
      console.warn('Catalog load fallback active:', err);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        const emailMatch = Boolean(
          user.email && user.emailVerified && ADMIN_EMAILS.includes(user.email.toLowerCase()),
        );
        let adminDocExists = false;
        if (!emailMatch) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            adminDocExists = adminSnap.exists() && adminSnap.data()?.active === true;
          } catch {
            adminDocExists = false;
          }
        }
        const adminStatus = emailMatch || adminDocExists;
        setIsAdmin(adminStatus);

        // Load customer profile from Firestore if not an admin-only session
        if (!adminStatus) {
          try {
            const custSnap = await getDoc(doc(db, 'customers', user.uid));
            if (custSnap.exists()) {
              const prof = custSnap.data() as CustomerProfile;
              setCustomerProfile(prof);
              if (Array.isArray(prof.wishlist)) {
                setWishlist(prof.wishlist);
              }
            }
          } catch {
            // ignore if profile hasn't been created yet
          }
        }
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const setCustomerSession = useCallback((token: string | null, profile: CustomerProfile | null) => {
    setCustomerToken(token);
    setCustomerProfile(profile);
    if (profile?.wishlist && profile.wishlist.length > 0) {
      setWishlist(profile.wishlist);
    }
  }, []);

  const logoutAll = useCallback(async () => {
    setCustomerToken(null);
    setCustomerProfile(null);
    setIsAdmin(false);
    if (auth.currentUser) {
      await signOut(auth);
    }
    showToast('সফলভাবে লগআউট সম্পন্ন হয়েছে।');
  }, [showToast]);

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      if (product.stock <= 0) {
        showToast('দুঃখিত, এই পণ্যটি বর্তমানে স্টকে নেই।');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          return prev.map((item) =>
            item.product.id === product.id ? { ...item, product, quantity: nextQty } : item,
          );
        }
        return [...prev, { product, quantity: Math.min(product.stock, quantity) }];
      });
      showToast(`"${product.nameBn}" কার্টে যোগ করা হয়েছে।`);
    },
    [showToast],
  );

  const updateCartQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId
          ? { ...item, quantity: Math.min(item.product.stock || 99, quantity) }
          : item,
      ),
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const next = wishlist.includes(productId)
        ? wishlist.filter((id) => id !== productId)
        : [...wishlist, productId];
      setWishlist(next);
      showToast(wishlist.includes(productId) ? 'উইশলিস্ট থেকে সরানো হয়েছে।' : 'উইশলিস্টে সংরক্ষিত হয়েছে।');

      if (customerToken && customerProfile) {
        try {
          await fetch('/api/auth/profile', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${customerToken}`,
            },
            body: JSON.stringify({ wishlist: next }),
          });
        } catch {
          // ignore transient sync errors
        }
      } else if (firebaseUser && !isAdmin && customerProfile) {
        try {
          await setDoc(
            doc(db, 'customers', firebaseUser.uid),
            {
              ...customerProfile,
              wishlist: next,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `customers/${firebaseUser.uid}`);
        }
      }
    },
    [wishlist, customerToken, customerProfile, firebaseUser, isAdmin, showToast],
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const unitPrice =
          item.product.discountPrice && item.product.discountPrice > 0
            ? item.product.discountPrice
            : item.product.price;
        return sum + unitPrice * item.quantity;
      }, 0),
    [cart],
  );

  const value: StoreContextValue = {
    categories,
    products,
    settings,
    reviews,
    notifications,
    catalogLoading,
    refreshCatalog,
    authReady,
    firebaseUser,
    isAdmin,
    customerToken,
    customerProfile,
    setCustomerSession,
    logoutAll,
    cart,
    wishlist,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    cartCount,
    cartSubtotal,
    toastMessage,
    showToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
