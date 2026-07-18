import { ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { Card, PageHeader, Meter } from '../components/ui'
import { LineChart, ColumnChart, HBarChart, Sparkline, CHART } from '../components/charts'
import { jmd } from '../lib/format'
import { revenueByMonth, revenueByService, paymentMix, carsPerWeek, techUtilization, invoiceTotal } from '../data/mock'
import { useStore, GCT_RATE } from '../lib/store'
import { ChartNoAxesColumn } from 'lucide-react'

export default function Analytics() {
  const { data } = useStore()
  const ytd = revenueByMonth.reduce((s, m) => s + m.revenue, 0)

  if (!data.seeded) {
    const collected = data.invoices.reduce((s, i) => s + i.amountPaid, 0)
    const billed = data.invoices
      .filter((i) => i.kind === 'invoice')
      .reduce((s, i) => s + Math.round(invoiceTotal(i) * (1 + GCT_RATE)), 0)
    return (
      <div>
        <PageHeader title="Analytics" subtitle="Trends appear as your shop data builds up" />
        <section className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
          {[
            { label: 'Collected (all time)', value: jmd(collected, { compact: true }) },
            { label: 'Billed (all time)', value: jmd(billed, { compact: true }) },
            { label: 'Open jobs', value: String(data.jobs.filter((j) => j.status !== 'ready').length) },
            { label: 'Customers', value: String(data.customers.length) },
          ].map((t) => (
            <Card key={t.label} className="p-4 md:p-5 animate-slide-up">
              <p className="text-xs font-medium text-ink-mute">{t.label}</p>
              <p className="font-display font-bold text-[24px] md:text-[28px] text-ink mt-1 leading-none">{t.value}</p>
            </Card>
          ))}
        </section>
        <Card className="p-10 text-center animate-slide-up">
          <div className="mx-auto w-12 h-12 rounded-2xl inset-well grid place-items-center text-azure-500 mb-3">
            <ChartNoAxesColumn size={20} aria-hidden />
          </div>
          <p className="font-display font-semibold text-ink">Charts unlock with a little history</p>
          <p className="text-sm text-ink-mute mt-1 max-w-md mx-auto">
            Once you have a few weeks of jobs and paid invoices, revenue trends, service-line mix, and payment
            breakdowns appear here automatically.
          </p>
        </Card>
      </div>
    )
  }

  const avgTicket = 24350
  const retention = 68

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Trailing 12 months · August 2025 – July 2026 (July is month-to-date)" />

      {/* KPI tiles */}
      <section className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        {[
          {
            label: 'Revenue (12 mo)', value: jmd(ytd, { compact: true }),
            delta: '+12.4% vs prior year', up: true, spark: revenueByMonth.map((m) => m.revenue),
          },
          {
            label: 'Average ticket', value: jmd(avgTicket),
            delta: '+5.1% vs last quarter', up: true, spark: [21.2, 22.0, 21.7, 22.8, 23.1, 22.9, 23.6, 24.35],
          },
          {
            label: 'Cars per week', value: '11',
            delta: '+2 vs June average', up: true, spark: carsPerWeek,
          },
          {
            label: 'No-show rate', value: '6.8%',
            delta: '−1.2 pts vs June', up: false, spark: [9.4, 8.8, 9.1, 8.2, 7.9, 8.0, 7.4, 6.8],
          },
        ].map((t, i) => (
          <Card key={t.label} className="p-4 md:p-5 animate-slide-up" >
            <p className="text-xs font-medium text-ink-mute">{t.label}</p>
            <p className="font-display font-bold text-[24px] md:text-[28px] text-ink mt-1 leading-none">{t.value}</p>
            <p className={`inline-flex items-center gap-1 text-[11px] font-semibold mt-1.5 ${i === 3 ? 'text-forest-600' : t.up ? 'text-forest-600' : 'text-status-fail'}`}>
              {t.up ? <ArrowUpRight size={12} aria-hidden /> : <ArrowDownRight size={12} aria-hidden />}
              {t.delta}
            </p>
            <div className="mt-2 -mx-1">
              <Sparkline data={t.spark} color={CHART.blue} height={28} />
            </div>
          </Card>
        ))}
      </section>

      {/* Revenue vs target */}
      <Card className="p-5 md:p-6 mb-5 animate-slide-up">
        <div className="mb-4">
          <h2 className="font-semibold text-ink text-[15px]">Monthly revenue vs target</h2>
          <p className="text-xs text-ink-mute mt-0.5">JMD, trailing 12 months — hover for exact figures</p>
        </div>
        <LineChart
          labels={revenueByMonth.map((m) => m.label)}
          series={[
            { name: 'Revenue', color: CHART.blue, values: revenueByMonth.map((m) => m.revenue) },
            { name: 'Target', color: CHART.silver, values: revenueByMonth.map((m) => m.target) },
          ]}
          format={(v) => jmd(v)}
          height={260}
        />
      </Card>

      <div className="grid lg:grid-cols-2 gap-5 mb-5">
        <Card className="p-5 md:p-6 animate-slide-up">
          <div className="mb-5">
            <h2 className="font-semibold text-ink text-[15px]">Revenue by service line</h2>
            <p className="text-xs text-ink-mute mt-0.5">Trailing 12 months, JMD</p>
          </div>
          <HBarChart data={revenueByService} format={(v) => jmd(v, { compact: true })} />
        </Card>

        <Card className="p-5 md:p-6 animate-slide-up">
          <div className="mb-5">
            <h2 className="font-semibold text-ink text-[15px]">Payments by method</h2>
            <p className="text-xs text-ink-mute mt-0.5">Share of collections, last 90 days</p>
          </div>
          <HBarChart data={paymentMix} color={CHART.silver} format={(v) => `${v}%`} />
          <p className="text-[11px] text-ink-mute mt-5 rounded-lg bg-azure-50 border border-azure-100 px-3 py-2">
            Digital payments (Lynk + Quisk + PayPal) now cover <span className="font-semibold text-azure-700">59%</span> of
            collections — up from 41% a year ago.
          </p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-5 md:p-6 animate-slide-up">
          <div className="mb-4">
            <h2 className="font-semibold text-ink text-[15px]">Cars through the shop</h2>
            <p className="text-xs text-ink-mute mt-0.5">Per week, last 12 weeks</p>
          </div>
          <ColumnChart
            data={carsPerWeek.map((v, i) => ({ label: `W${i + 1}`, value: v }))}
            format={(v) => `${v} cars`}
            height={190}
          />
        </Card>

        <Card className="p-5 md:p-6 animate-slide-up">
          <div className="mb-4">
            <h2 className="font-semibold text-ink text-[15px]">Technician performance</h2>
            <p className="text-xs text-ink-mute mt-0.5">Jobs closed and hours billed, last 90 days</p>
          </div>
          <div className="space-y-4">
            {techUtilization.map((t) => (
              <div key={t.name} className="rounded-xl border border-ice-200 bg-ice-50 p-3.5">
                <div className="flex items-baseline justify-between mb-2">
                  <p className="text-sm font-semibold text-ink">{t.name}</p>
                  <p className="text-xs text-ink-mute tabular">
                    {t.jobs} jobs · {t.hours} hrs · <span className="font-semibold text-ink-soft">{jmd(t.billed, { compact: true })}</span>
                  </p>
                </div>
                <Meter value={t.billed} max={2000000} tone="green" />
              </div>
            ))}
          </div>
          <div className="mt-5 pt-4 border-t border-ice-200 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-ink-mute">Customer retention (12 mo)</p>
              <p className="font-display font-bold text-xl text-ink mt-0.5">{retention}%</p>
            </div>
            <div className="w-32">
              <Meter value={retention} max={100} tone="green" />
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
