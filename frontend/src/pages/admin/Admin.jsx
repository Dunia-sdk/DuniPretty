import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Trash2, X } from 'lucide-react'
import AdminCrud from '../../components/AdminCrud'
import { Field } from '../../components/ui'
import useCollection from '../../hooks/useCollection'
import { useStore } from '../../context/StoreContext'
import { CATEGORIES, CUSTOMERS, COUPON_SEED } from '../../data/seed'
import { mad } from '../../utils/format'
import { api } from '../../utils/api'

const catOpts = CATEGORIES.map((c) => c.id)
const STATUS = ['En préparation', 'Expédiée', 'Livrée', 'Annulée']
const Badge = ({ s }) => <span className={`px-2 py-1 text-xs ${/Livr|Publi|Oui/.test(s) ? 'bg-green-100 text-green-900' : /Annul|Non|Rejet/.test(s) ? 'bg-red-100 text-red-900' : 'bg-blush text-wine'}`}>{s}</span>

export function Products() {
  const { products } = useStore()
  return <AdminCrud title="Produits" coll={products} newItem={{ category: 'skincare', stock: 0, rating: 4.5, reviews: 0, old: 0, img: '' }}
    columns={[{ key: 'name', label: 'Nom' }, { key: 'category', label: 'Catégorie' }, { key: 'price', label: 'Prix', render: (r) => mad(r.price) }, { key: 'stock', label: 'Stock' }]}
    fields={[{ key: 'name', label: 'Nom', required: true }, { key: 'category', label: 'Catégorie', options: catOpts }, { key: 'price', label: 'Prix (DH)', type: 'number', required: true }, { key: 'old', label: 'Ancien prix (DH)', type: 'number' },
      { key: 'stock', label: 'Stock', type: 'number', required: true }, { key: 'img', label: 'URL image' }, { key: 'desc', label: 'Description', type: 'textarea', required: true }]} />
}
export function Categories() {
  const coll = useCollection('dp_categories', CATEGORIES)
  return <AdminCrud title="Catégories" coll={coll} columns={[{ key: 'name', label: 'Nom' }, { key: 'blurb', label: 'Description' }]} fields={[{ key: 'name', label: 'Nom', required: true }, { key: 'blurb', label: 'Description' }, { key: 'image', label: 'URL image' }]} />
}
export function OrdersAdmin() {
  const { orders } = useStore()
  return <AdminCrud title="Commandes" coll={orders} canAdd={false} columns={[{ key: 'id', label: 'N°' }, { key: 'customer', label: 'Client' }, { key: 'date', label: 'Date' }, { key: 'total', label: 'Total', render: (r) => mad(r.total) }, { key: 'status', label: 'Statut', render: (r) => <Badge s={r.status} /> }]}
    fields={[{ key: 'status', label: 'Statut', options: STATUS }]} />
}
export function Customers() {
  const coll = useCollection('dp_customers', CUSTOMERS)
  return <AdminCrud title="Clients" coll={coll} columns={[{ key: 'name', label: 'Nom' }, { key: 'email', label: 'E-mail' }, { key: 'city', label: 'Ville' }, { key: 'orders', label: 'Commandes' }, { key: 'spent', label: 'Dépensé', render: (r) => mad(r.spent) }]}
    fields={[{ key: 'name', label: 'Nom', required: true }, { key: 'email', label: 'E-mail', required: true }, { key: 'city', label: 'Ville' }]} newItem={{ orders: 0, spent: 0 }} />
}
export function Inventory() {
  const { products } = useStore()
  return <AdminCrud title="Stock" coll={products} canAdd={false} canDelete={false} columns={[{ key: 'name', label: 'Produit' }, { key: 'stock', label: 'Quantité' },
    { key: 'lvl', label: 'État', render: (r) => <Badge s={r.stock < 1 ? 'Non' : r.stock < 10 ? 'Faible' : 'Oui'} /> }]} fields={[{ key: 'stock', label: 'Quantité en stock', type: 'number', required: true }]} />
}
export function Promotions() {
  const coll = useCollection('dp_coupons', COUPON_SEED)
  return <AdminCrud title="Promotions & coupons" coll={coll} newItem={{ active: 'Oui', uses: 0 }} columns={[{ key: 'code', label: 'Code' }, { key: 'discount', label: 'Remise', render: (r) => `${r.discount} %` }, { key: 'active', label: 'Actif', render: (r) => <Badge s={r.active} /> }, { key: 'uses', label: 'Utilisations' }]}
    fields={[{ key: 'code', label: 'Code', required: true }, { key: 'discount', label: 'Remise (%)', type: 'number', required: true }, { key: 'active', label: 'Actif', options: ['Oui', 'Non'] }]} />
}
const REVIEW_LABELS = {
  pending:   'En attente',
  published: 'Publié',
  rejected:  'Rejeté',
}

export function Reviews() {
  const { toast } = useStore()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    api.get('/api/admin/reviews')
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch((err) => toast(err.message || 'Erreur de chargement des avis', 'err'))
      .finally(() => setLoading(false))
  }, [toast])

  useEffect(() => { load() }, [load])

  const changeStatus = async (id, status) => {
    setBusyId(id)
    try {
      const res = await api.patch(`/api/admin/reviews/${id}`, { status })
      setItems((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
      toast(res.message || 'Statut mis à jour')
    } catch (err) {
      toast(err.message || 'Action impossible', 'err')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (id) => {
    setBusyId(id)
    try {
      await api.delete(`/api/admin/reviews/${id}`)
      setItems((prev) => prev.filter((r) => r.id !== id))
      toast('Avis supprimé')
    } catch (err) {
      toast(err.message || 'Suppression impossible', 'err')
    } finally {
      setBusyId(null)
    }
  }

  const filtered = filter === 'all' ? items : items.filter((r) => r.status === filter)
  const pendingCount = items.filter((r) => r.status === 'pending').length

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl">Avis clients</h1>
          <p className="mt-1 text-xs text-mute">
            {pendingCount > 0
              ? `${pendingCount} avis en attente de validation avant publication.`
              : 'Tous les avis ont été traités.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ['all',       `Tous (${items.length})`],
            ['pending',   `En attente (${pendingCount})`],
            ['published', 'Publiés'],
            ['rejected',  'Rejetés'],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`border px-3 py-1.5 text-xs transition ${
                filter === k ? 'border-wine bg-wine text-white' : 'border-line bg-white hover:border-wine'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto bg-white">
        {loading ? (
          <p className="p-6 text-sm text-mute">Chargement des avis…</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-sm text-mute">Aucun avis dans cette catégorie.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-cream/60 text-xs uppercase text-mute">
              <tr>
                <th className="p-4">Produit</th>
                <th className="p-4">Auteur</th>
                <th className="p-4">Note</th>
                <th className="p-4">Avis</th>
                <th className="p-4">Statut</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((r) => {
                const label = REVIEW_LABELS[r.status] || r.status
                const disabled = busyId === r.id
                return (
                  <tr key={r.id}>
                    <td className="p-4 font-medium">{r.product_name}</td>
                    <td className="p-4">
                      <div>{r.author}</div>
                      {r.user_email && <div className="text-xs text-mute">{r.user_email}</div>}
                    </td>
                    <td className="p-4">{r.rating}/5</td>
                    <td className="max-w-md p-4 text-mute">{r.comment}</td>
                    <td className="p-4"><Badge s={label} /></td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        {r.status !== 'published' && (
                          <button
                            disabled={disabled}
                            onClick={() => changeStatus(r.id, 'published')}
                            title="Accepter et publier"
                            className="inline-flex items-center gap-1 border border-green-700 bg-green-50 px-2.5 py-1 text-xs text-green-900 transition hover:bg-green-100 disabled:opacity-50"
                          >
                            <Check size={14} />Accepter
                          </button>
                        )}
                        {r.status !== 'rejected' && (
                          <button
                            disabled={disabled}
                            onClick={() => changeStatus(r.id, 'rejected')}
                            title="Rejeter"
                            className="inline-flex items-center gap-1 border border-red-300 bg-red-50 px-2.5 py-1 text-xs text-red-900 transition hover:bg-red-100 disabled:opacity-50"
                          >
                            <X size={14} />Rejeter
                          </button>
                        )}
                        <button
                          disabled={disabled}
                          onClick={() => remove(r.id)}
                          aria-label="Supprimer"
                          title="Supprimer"
                          className="border border-line p-1.5 text-mute transition hover:border-red-400 hover:text-red-700 disabled:opacity-50"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
export function Settings() {
  const { toast } = useStore()
  const [s, setS] = useState(() => { try { return JSON.parse(localStorage.getItem('dp_settings')) || { name: 'DuniPretty', email: 'contact@dunipretty.ma', shipping: 35, free: 500 } } catch { return {} } })
  const save = (e) => { e.preventDefault(); localStorage.setItem('dp_settings', JSON.stringify(s)); toast('Paramètres enregistrés') }
  return <div className="max-w-xl"><h1 className="mb-6 text-3xl">Paramètres</h1><form onSubmit={save} className="space-y-4 bg-white p-6">
    {[['name', 'Nom de la boutique'], ['email', 'E-mail de contact'], ['shipping', 'Frais de livraison (DH)'], ['free', 'Livraison offerte dès (DH)']].map(([k, l]) => <Field key={k} label={l}><input className="input" value={s[k] ?? ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></Field>)}
    <button className="btn-primary">Enregistrer</button><p className="text-xs text-mute">Enregistré localement (démo). <Link to="/admin" className="underline">Retour</Link></p></form></div>
}
