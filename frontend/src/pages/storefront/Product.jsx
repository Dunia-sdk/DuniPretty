import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Heart, Minus, Plus, Star, Truck } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { Img, Stars, SectionTitle } from '../../components/ui'
import ProductCard from '../../components/ProductCard'
import { mad } from '../../utils/format'
import { api } from '../../utils/api'

export default function Product() {
  const { id } = useParams()
  const { products, addToCart, toggleWish, wishlist, isAuthenticated, toast } = useStore()
  const p = products.items.find((x) => x.id === id)
  const [shade, setShade] = useState(null)
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState('desc')
  const [zoom, setZoom] = useState(false)

  // ── Avis clients (publiés uniquement) ───────────────────────
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedMsg, setSubmittedMsg] = useState('')
  const [reviewError, setReviewError] = useState('')

  const productId = p?.id

  useEffect(() => {
    if (!productId) return
    let active = true
    setReviewsLoading(true)
    setSubmittedMsg('')
    setReviewError('')
    api.get(`/api/products/${productId}/reviews`)
      .then((data) => {
        if (active) setReviews(data.reviews ?? [])
      })
      .catch(() => {
        if (active) setReviews([])
      })
      .finally(() => {
        if (active) setReviewsLoading(false)
      })
    return () => { active = false }
  }, [productId])

  if (!p) return <div className="container-x py-32 text-center"><h1 className="text-3xl">Produit introuvable</h1><Link to="/boutique" className="btn-primary mt-6">Retour à la boutique</Link></div>

  const variant = shade ?? p.shades?.[0]
  const displayCount = reviews.length > 0 ? reviews.length : p.reviews
  const displayRating = reviews.length > 0
    ? Number((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1))
    : p.rating

  const submitReview = async (e) => {
    e.preventDefault()
    setReviewError('')
    setSubmittedMsg('')

    if (comment.trim().length < 5) {
      setReviewError('Votre avis doit contenir au moins 5 caractères.')
      return
    }

    setSubmitting(true)
    try {
      const res = await api.post(`/api/products/${p.id}/reviews`, {
        rating,
        comment: comment.trim(),
      })
      setComment('')
      setRating(5)
      setSubmittedMsg(res.message || 'Votre avis a été soumis et sera publié après validation par un administrateur.')
      toast('Avis envoyé pour validation !')
    } catch (err) {
      const msg = err.errors?.comment?.[0] || err.errors?.rating?.[0] || err.message || 'Impossible d’envoyer votre avis.'
      setReviewError(msg)
      toast(msg, 'err')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="container-x py-12">
      <p className="mb-6 text-xs text-mute"><Link to="/">Accueil</Link> / <Link to="/boutique">Boutique</Link> / {p.name}</p>
      <div className="grid gap-12 md:grid-cols-2">
        <div className="cursor-zoom-in overflow-hidden" onMouseEnter={() => setZoom(true)} onMouseLeave={() => setZoom(false)}>
          <Img src={p.img} alt={p.name} className={`aspect-square [&_img]:transition-transform [&_img]:duration-700 ${zoom ? '[&_img]:scale-125' : ''}`} /></div>
        <div>
          {p.badge && <span className="label-caps bg-blush px-2 py-1 text-wine">{p.badge}</span>}
          <h1 className="mt-3 text-4xl">{p.name}</h1>
          <div className="mt-3"><Stars value={displayRating} count={displayCount} /></div>
          <p className="mt-4 text-2xl font-bold text-wine">{mad(p.price)} {p.old > 0 && <s className="ml-2 text-base font-normal text-mute/60">{mad(p.old)}</s>}</p>
          <p className="mt-5 text-mute">{p.desc}</p>
          {p.shades && <div className="mt-6"><p className="label-caps mb-2">Variante : {variant}</p><div className="flex flex-wrap gap-2">
            {p.shades.map((s) => <button key={s} onClick={() => setShade(s)} aria-pressed={variant === s} className={`border px-4 py-2 text-sm transition ${variant === s ? 'border-wine bg-wine text-white' : 'border-line hover:border-wine'}`}>{s}</button>)}</div></div>}
          <p className={`mt-5 text-sm ${p.stock < 1 ? 'text-red-700' : p.stock < 10 ? 'text-amber-700' : 'text-green-800'}`}>{p.stock < 1 ? 'Épuisé' : p.stock < 10 ? `Plus que ${p.stock} en stock` : 'En stock'}</p>
          <div className="mt-6 flex gap-3">
            <div className="flex items-center border border-line"><button aria-label="Moins" className="p-3" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={14} /></button><span className="w-8 text-center">{qty}</span><button aria-label="Plus" className="p-3" onClick={() => setQty(Math.min(10, qty + 1))}><Plus size={14} /></button></div>
            <button disabled={p.stock < 1} onClick={() => addToCart(p, variant, qty)} className="btn-primary flex-1">Ajouter au panier</button>
            <button aria-label="Favoris" onClick={() => toggleWish(p)} className="border border-line p-3"><Heart className={wishlist.includes(p.id) ? 'fill-wine text-wine' : ''} /></button></div>
          <p className="mt-5 flex items-center gap-2 text-xs text-mute"><Truck size={16} />Livraison 24-72 h partout au Maroc · Paiement à la livraison</p>
          <div className="mt-10 flex gap-6 border-b border-line">{[['desc', 'Description'], ['ing', 'Ingrédients'], ['use', 'Utilisation']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`label-caps pb-3 ${tab === k ? 'border-b-2 border-wine text-wine' : ''}`}>{l}</button>)}</div>
          <p className="py-5 text-sm text-mute">{tab === 'desc' ? p.desc : tab === 'ing' ? p.ingredients : 'Appliquer matin et soir sur une peau propre. Éviter le contour des yeux sauf indication contraire.'}</p>
        </div>
      </div>

      {/* ── SECTION AVIS CLIENTS ──────────────────────────────── */}
      <section className="mt-20 border-t border-line pt-16">
        <SectionTitle kicker="Retours d’expérience" title={`Avis clients (${reviews.length})`} />

        <div className="grid gap-10 lg:grid-cols-12">
          {/* Formulaire d'ajout d'avis */}
          <div className="lg:col-span-5">
            <div className="bg-white p-6">
              <h3 className="mb-1 text-2xl">Laisser un avis</h3>
              <p className="mb-5 text-xs text-mute">
                Chaque avis est vérifié et validé par notre équipe avant sa publication.
              </p>

              {isAuthenticated ? (
                <form onSubmit={submitReview} className="space-y-4">
                  <div>
                    <p className="label-caps mb-2">Votre note</p>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
                          onClick={() => setRating(n)}
                          className="p-1 transition hover:scale-110"
                        >
                          <Star
                            size={20}
                            className={n <= rating ? 'fill-amber-500 text-amber-500' : 'text-line'}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="label-caps mb-2 block" htmlFor="review-comment">
                      Votre commentaire
                    </label>
                    <textarea
                      id="review-comment"
                      rows={4}
                      className="input"
                      placeholder="Partagez votre expérience avec ce soin…"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      disabled={submitting}
                    />
                  </div>

                  {reviewError && <p className="text-xs text-red-700">{reviewError}</p>}
                  {submittedMsg && (
                    <p className="bg-blush/60 p-3 text-xs text-wine">{submittedMsg}</p>
                  )}

                  <button type="submit" className="btn-primary w-full" disabled={submitting}>
                    {submitting ? 'Envoi en cours…' : 'Envoyer mon avis'}
                  </button>
                </form>
              ) : (
                <div className="space-y-4 text-sm text-mute">
                  <p>Connectez-vous à votre compte client pour partager votre avis sur ce produit.</p>
                  <Link to="/connexion" className="btn-outline inline-block">
                    Se connecter
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Liste des avis publiés */}
          <div className="space-y-4 lg:col-span-7">
            {reviewsLoading ? (
              <p className="text-sm text-mute">Chargement des avis…</p>
            ) : reviews.length === 0 ? (
              <div className="bg-white p-6 text-sm text-mute">
                Aucun avis publié pour le moment. Soyez la première à donner votre avis !
              </div>
            ) : (
              reviews.map((r) => (
                <article key={r.id} className="bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <b className="text-sm">{r.author}</b>
                      <div className="mt-1"><Stars value={r.rating} /></div>
                    </div>
                    <span className="text-xs text-mute">
                      {r.created_at ? new Date(r.created_at).toLocaleDateString('fr-FR') : ''}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-ink/90">{r.comment}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      <div className="pt-24"><SectionTitle kicker="Complétez votre rituel" title="Vous aimerez aussi" />
        <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">{products.items.filter((x) => x.id !== p.id && x.category === p.category).concat(products.items).filter((x, i, a) => x.id !== p.id && a.indexOf(x) === i).slice(0, 4).map((x, i) => <ProductCard key={x.id} p={x} index={i} />)}</div></div>
    </div>
  )
}
