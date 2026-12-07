import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import useCollection from '../hooks/useCollection'
import { COUPONS, FREE_SHIPPING, uid } from '../utils/format'
import { PRODUCTS, ORDERS } from '../data/seed'
import { api } from '../utils/api'

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

const GUEST_CART_KEY = 'dp_cart_guest'
const GUEST_WISH_KEY = 'dp_wish_guest'

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }

export function StoreProvider({ children }) {
  const products = useCollection('dp_products', PRODUCTS)
  const orders   = useCollection('dp_orders', ORDERS)

  // Nettoyer les anciennes clés globales partagées entre comptes
  useEffect(() => {
    localStorage.removeItem('dp_cart')
    localStorage.removeItem('dp_wish')
  }, [])

  const [cart,        setCart]        = useState(() => (api.hasToken() ? [] : read(GUEST_CART_KEY, [])))
  const [wishlist,    setWishlist]    = useState(() => (api.hasToken() ? [] : read(GUEST_WISH_KEY, [])))
  const [user,        setUser]        = useState(null)
  const [coupon,      setCoupon]      = useState(null)
  const [drawer,      setDrawer]      = useState(false)
  const [toasts,      setToasts]      = useState([])
  const [authLoading, setAuthLoading] = useState(true)

  const toast = useCallback((msg, type = 'ok') => {
    const id = uid('t'); setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const syncAccountData = useCallback(async () => {
    const [cartData, wishData] = await Promise.all([
      api.get('/api/cart'),
      api.get('/api/wishlist'),
    ])
    setCart(Array.isArray(cartData?.items) ? cartData.items : [])
    setWishlist(Array.isArray(wishData?.items) ? wishData.items : [])
  }, [])

  // ── VÉRIFICATION SESSION AU CHARGEMENT ─────────────────────
  useEffect(() => {
    if (!api.hasToken()) { setAuthLoading(false); return }
    Promise.all([
      api.get('/api/user'),
      api.get('/api/cart'),
      api.get('/api/wishlist'),
    ])
      .then(([userData, cartData, wishData]) => {
        setUser(userData)
        setCart(Array.isArray(cartData?.items) ? cartData.items : [])
        setWishlist(Array.isArray(wishData?.items) ? wishData.items : [])
      })
      .catch(() => {
        api.setToken(null)
        setUser(null)
        setCart([])
        setWishlist([])
      })
      .finally(() => setAuthLoading(false))
  }, [])

  // ── AUTHENTIFICATION ────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    const data = await api.post('/api/login', { email, password })
    api.setToken(data.token)
    setUser(data.user)
    setCoupon(null)
    // Charger immédiatement le panier et les favoris propres à ce compte
    await syncAccountData()
    return data.user
  }, [syncAccountData])

  const register = useCallback(async (name, email, phone, password, password_confirmation) => {
    const data = await api.post('/api/register', { name, email, phone, password, password_confirmation })
    api.setToken(data.token)
    setUser(data.user)
    // Un nouveau compte démarre toujours avec un panier et des favoris vides
    setCart([])
    setWishlist([])
    setCoupon(null)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try { await api.post('/api/logout', {}) } catch { /* ignore */ }
    api.setToken(null)
    localStorage.removeItem(GUEST_CART_KEY)
    localStorage.removeItem(GUEST_WISH_KEY)
    setUser(null)
    setCart([])
    setWishlist([])
    setCoupon(null)
    setDrawer(false)
    toast('À bientôt !')
  }, [toast])

  // ── PANIER (isolé par compte connecté) ──────────────────────
  const addToCart = useCallback((p, variant, qty = 1) => {
    const cleanVariant = variant || ''
    const key = `${p.id}|${cleanVariant}`
    setCart((prev) => {
      const next = prev.some((i) => i.key === key)
        ? prev.map((i) => (i.key === key ? { ...i, qty: Math.min(i.qty + qty, 10) } : i))
        : [...prev, { key, id: p.id, variant: cleanVariant || null, qty }]
      if (!user) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next))
      return next
    })
    setDrawer(true)
    toast(`${p.name} ajouté au panier`)

    if (user) {
      api.post('/api/cart/items', { product_id: p.id, variant: cleanVariant, qty })
        .then((res) => { if (Array.isArray(res?.items)) setCart(res.items) })
        .catch(() => toast('Erreur de synchronisation du panier', 'err'))
    }
  }, [user, toast])

  const setQty = useCallback((key, qty) => {
    const [id, variant = ''] = key.split('|')
    setCart((prev) => {
      const next = qty < 1
        ? prev.filter((i) => i.key !== key)
        : prev.map((i) => (i.key === key ? { ...i, qty: Math.min(qty, 10) } : i))
      if (!user) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(next))
      return next
    })

    if (user) {
      api.patch('/api/cart/items', { product_id: id, variant, qty: Math.max(0, qty) })
        .then((res) => { if (Array.isArray(res?.items)) setCart(res.items) })
        .catch(() => toast('Erreur de mise à jour du panier', 'err'))
    }
  }, [user, toast])

  const clearCart = useCallback(() => {
    setCart([])
    setCoupon(null)
    if (!user) {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify([]))
      return
    }
    api.delete('/api/cart').catch(() => {})
  }, [user])

  // ── FAVORIS (isolés par compte connecté) ────────────────────
  const toggleWish = useCallback((p) => {
    setWishlist((prev) => {
      const has = prev.includes(p.id)
      const next = has ? prev.filter((x) => x !== p.id) : [...prev, p.id]
      if (!user) localStorage.setItem(GUEST_WISH_KEY, JSON.stringify(next))
      toast(has ? 'Retiré de vos favoris' : 'Ajouté à vos favoris')
      return next
    })

    if (user) {
      api.post('/api/wishlist/toggle', { product_id: p.id })
        .then((res) => { if (Array.isArray(res?.items)) setWishlist(res.items) })
        .catch(() => toast('Erreur de synchronisation des favoris', 'err'))
    }
  }, [user, toast])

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
