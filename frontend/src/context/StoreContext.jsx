import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import useCollection from '../hooks/useCollection'
import { COUPONS, FREE_SHIPPING, uid } from '../utils/format'
import { PRODUCTS, ORDERS } from '../data/seed'
import { api } from '../utils/api'

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

export function StoreProvider({ children }) {
  const products = useCollection('dp_products', PRODUCTS)
  const orders   = useCollection('dp_orders', ORDERS)

  const [cart,     setCart]     = useState(() => read('dp_cart', []))
  const [wishlist, setWishlist] = useState(() => read('dp_wish', []))
  const [user,     setUser]     = useState(null)
  const [coupon,   setCoupon]   = useState(null)
  const [drawer,   setDrawer]   = useState(false)
  const [toasts,   setToasts]   = useState([])
  const [authLoading, setAuthLoading] = useState(true)

  const persist = (k, v, set) => { set(v); localStorage.setItem(k, JSON.stringify(v)) }

  const toast = useCallback((msg, type = 'ok') => {
    const id = uid('t'); setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  // ── VÉRIFICATION SESSION AU CHARGEMENT ─────────────────────
  useEffect(() => {
    if (!api.hasToken()) { setAuthLoading(false); return }
    api.get('/api/user')
      .then((data) => setUser(data))
      .catch(() => { api.setToken(null); setUser(null) })
      .finally(() => setAuthLoading(false))
  }, [])

  // ── AUTHENTIFICATION ────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const data = await api.post('/api/login', { email, password })
    api.setToken(data.token)
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (name, email, phone, password, password_confirmation) => {
    const data = await api.post('/api/register', { name, email, phone, password, password_confirmation })
    api.setToken(data.token)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try { await api.post('/api/logout', {}) } catch { /* ignore */ }
    api.setToken(null)
    setUser(null)
    toast('À bientôt !')
  }, [toast])

  // ── PANIER ──────────────────────────────────────────────────
  const addToCart = (p, variant, qty = 1) => {
    const key = `${p.id}|${variant || ''}`
    const next = cart.some((i) => i.key === key)
      ? cart.map((i) => (i.key === key ? { ...i, qty: Math.min(i.qty + qty, 10) } : i))
      : [...cart, { key, id: p.id, variant, qty }]
    persist('dp_cart', next, setCart); setDrawer(true); toast(`${p.name} ajouté au panier`)
  }
  const setQty   = (key, qty) => persist('dp_cart', qty < 1 ? cart.filter((i) => i.key !== key) : cart.map((i) => (i.key === key ? { ...i, qty: Math.min(qty, 10) } : i)), setCart)
  const clearCart = () => { persist('dp_cart', [], setCart); setCoupon(null) }

  const toggleWish = (p) => {
    const has = wishlist.includes(p.id)
    persist('dp_wish', has ? wishlist.filter((x) => x !== p.id) : [...wishlist, p.id], setWishlist)
    toast(has ? 'Retiré de vos favoris' : 'Ajouté à vos favoris')
  }

  const applyCoupon = (code) => {
    const c     = code.trim().toUpperCase()
    const found = COUPONS[c] ?? (read('dp_coupons', []).find((x) => x.code === c && x.active === 'Oui')?.discount)
    if (found) { setCoupon({ code: c, pct: found }); toast(`Code ${c} appliqué (-${found} %)`) }
    else toast('Code promo invalide', 'err')
  }

  const lines    = useMemo(() => cart.map((i) => ({ ...i, product: products.items.find((p) => p.id === i.id) })).filter((l) => l.product), [cart, products.items])
  const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0)
  const discount = coupon ? Math.round((subtotal * coupon.pct) / 100) : 0
  const shipping = subtotal - discount >= FREE_SHIPPING || !subtotal ? 0 : 35
  const total    = subtotal - discount + shipping
  const count    = cart.reduce((s, i) => s + i.qty, 0)

  const isAuthenticated = !!user
  const isAdmin         = user?.role === 'admin'

  const value = {
    products, orders,
    cart: lines, count, subtotal, discount, shipping, total, coupon, applyCoupon, addToCart, setQty, clearCart,
    wishlist, toggleWish,
    user, login, register, logout, isAuthenticated, isAdmin, authLoading,
    drawer, setDrawer, toasts, toast,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
