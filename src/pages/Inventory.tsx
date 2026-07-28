import { useMemo, useState } from 'react'
import { Plus, PackagePlus, TriangleAlert } from 'lucide-react'
import { Card, PageHeader, Chip, SearchBox, Meter, SegmentedControl, EmptyState } from '../components/ui'
import { AddPartModal } from '../components/forms'
import { jmd } from '../lib/format'
import { useStore } from '../lib/store'

export default function Inventory() {
  const { data, restockPart } = useStore()
  const parts = data.parts
  const [q, setQ] = useState('')
  const [show, setShow] = useState<'all' | 'low'>('all')
  const [showAdd, setShowAdd] = useState(false)

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase()
    return parts.filter((p) => {
      if (show === 'low' && p.stock > p.reorderAt) return false
      if (!t) return true
      return `${p.name} ${p.sku} ${p.category} ${p.supplier}`.toLowerCase().includes(t)
    })
  }, [q, show, parts])

  const lowCount = parts.filter((p) => p.stock <= p.reorderAt).length
  const stockValue = parts.reduce((s, p) => s + p.stock * p.costPrice, 0)

  return (
    <div>
      <PageHeader
        title="Parts Inventory"
        subtitle={`${parts.length} SKUs · ${jmd(stockValue, { compact: true })} at cost · ${lowCount} below reorder point`}
        actions={<button className="btn-primary sheen" onClick={() => setShowAdd(true)}><Plus size={15} aria-hidden /> Add part</button>}
      />

      <div className="flex flex-wrap items-center gap-3 mb-5 animate-slide-up">
        <div className="flex-1 min-w-[220px] max-w-sm">
          <SearchBox value={q} onChange={setQ} placeholder="Search part, SKU, or supplier…" />
        </div>
        <SegmentedControl
          options={[
            { value: 'all' as const, label: 'All parts' },
            { value: 'low' as const, label: `Low stock (${lowCount})` },
          ]}
          value={show}
          onChange={setShow}
        />
      </div>

      <Card className="overflow-hidden animate-slide-up">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead className="bg-ice-50 border-b border-ice-200">
              <tr>
                <th className="table-head">Part</th>
                <th className="table-head">Category</th>
                <th className="table-head">Supplier</th>
                <th className="table-head">Stock level</th>
                <th className="table-head text-right">Cost</th>
                <th className="table-head text-right">Sell</th>
                <th className="table-head text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ice-200">
              {filtered.map((p) => {
                const low = p.stock <= p.reorderAt
                const critical = p.stock <= Math.ceil(p.reorderAt / 2)
                return (
                  <tr key={p.id} className="hover:bg-ice-50 transition-colors">
                    <td className="table-cell">
                      <p className="font-medium text-ink">{p.name}</p>
                      <p className="text-[11px] text-ink-mute mt-0.5 tabular">{p.sku} · {p.location}</p>
                    </td>
                    <td className="table-cell"><Chip tone="silver">{p.category}</Chip></td>
                    <td className="table-cell text-[13px] text-ink-soft">{p.supplier}</td>
                    <td className="table-cell min-w-[160px]">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`text-[13px] font-bold tabular ${critical ? 'text-status-fail' : low ? 'text-status-warn' : 'text-ink'}`}>
                          {p.stock}
                        </span>
                        <span className="text-[11px] text-ink-faint">/ reorder at {p.reorderAt}</span>
                        {low && (
                          <TriangleAlert
                            size={13}
                            className={critical ? 'text-status-fail' : 'text-status-warn'}
                            aria-label={critical ? 'Critical stock' : 'Low stock'}
                          />
                        )}
                      </div>
                      <Meter
                        value={p.stock}
                        max={Math.max(p.reorderAt * 2, p.stock)}
                        tone={critical ? 'red' : low ? 'gold' : 'green'}
                      />
                    </td>
                    <td className="table-cell text-right tabular text-ink-soft">{jmd(p.costPrice)}</td>
                    <td className="table-cell text-right tabular font-medium text-ink">{jmd(p.sellPrice)}</td>
                    <td className="table-cell text-right">
                      <button
                        className={`${low ? 'btn-primary' : 'btn-ghost'} !px-3 !py-1.5 !text-xs`}
                        onClick={() => restockPart(p.id, Math.max(p.reorderAt * 2 - p.stock, 1))}
                        title="Restock to twice the reorder point"
                      >
                        <PackagePlus size={13} aria-hidden /> Reorder
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && parts.length > 0 && (
          <div className="py-12 text-center text-sm text-ink-mute">No parts match your search.</div>
        )}
        {parts.length === 0 && (
          <EmptyState title="No parts yet" body="Add the parts you stock — low-stock alerts kick in automatically at your reorder point." />
        )}
      </Card>

      {showAdd && <AddPartModal onClose={() => setShowAdd(false)} />}
    </div>
  )
}
