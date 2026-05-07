import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import { AgGridReact } from "ag-grid-react"
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community"
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend } from "chart.js"
import { Bar, Doughnut } from "react-chartjs-2"
import "./App.css"

ModuleRegistry.registerModules([AllCommunityModule])
ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

const fmt = (n) => {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B"
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M"
  if (n >= 1e3) return (n / 1e3).toFixed(0) + "K"
  return n?.toLocaleString() ?? "N/A"
}

const REGION_COLORS = { Africa: "#c9a84c", Americas: "#4c8fcf", Asia: "#4caf88", Europe: "#9b72cf", Oceania: "#f87171" }

function FlagCell({ data }) {
  return (
    <div className="flag-cell">
      <img className="flag-img" src={data.flag} alt="" />
      <span>{data.name}</span>
    </div>
  )
}

function PopCell({ value, data }) {
  const pct = Math.min((data.population / 1441720000) * 60, 60)
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ width: Math.max(pct, 2) + "px", height: 4, background: "var(--gold)", borderRadius: 2, opacity: 0.7, flexShrink: 0 }} />
      <span>{fmt(value)}</span>
    </div>
  )
}

function RegionCell({ value }) {
  const color = REGION_COLORS[value] ?? "#6b7170"
  return (
    <span style={{ fontSize: "0.7rem", fontFamily: "DM Mono,monospace", letterSpacing: "0.08em", textTransform: "uppercase", color, background: color + "25", padding: "2px 8px", borderRadius: 20 }}>
      {value}
    </span>
  )
}

export default function App() {
  const [countries, setCountries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState("")
  const gridRef = useRef()

  useEffect(() => {
    fetch("https://restcountries.com/v3.1/all?fields=name,capital,region,population,area,flags")
      .then(r => { if (!r.ok) throw new Error("API error"); return r.json() })
      .then(data => {
        const rows = data.map(c => ({
          name: c.name?.common ?? "Unknown",
          capital: c.capital?.[0] ?? "N/A",
          region: c.region ?? "N/A",
          population: c.population ?? 0,
          area: c.area ?? 0,
          flag: c.flags?.svg ?? c.flags?.png ?? "",
        }))
        setCountries(rows)
        setLoading(false)
      })
      .catch(e => { setError(e.message); setLoading(false) })
  }, [])

  const stats = useMemo(() => {
    if (!countries.length) return {}
    const totalPop = countries.reduce((s, c) => s + c.population, 0)
    const largest = countries.reduce((a, b) => a.area > b.area ? a : b)
    const regions = [...new Set(countries.map(c => c.region))].filter(Boolean)
    return { total: countries.length, totalPop, largest, regions: regions.length }
  }, [countries])

  const barData = useMemo(() => {
    const top10 = [...countries].sort((a, b) => b.population - a.population).slice(0, 10)
    return {
      labels: top10.map(c => c.name),
      datasets: [{ label: "Population", data: top10.map(c => c.population), backgroundColor: "rgba(201,168,76,0.75)", borderColor: "#c9a84c", borderWidth: 1, borderRadius: 4 }]
    }
  }, [countries])

  const doughnutData = useMemo(() => {
    const counts = {}
    countries.forEach(c => { counts[c.region] = (counts[c.region] || 0) + 1 })
    const entries = Object.entries(counts).filter(([k]) => k && k !== "N/A")
    return {
      labels: entries.map(([k]) => k),
      datasets: [{ data: entries.map(([, v]) => v), backgroundColor: entries.map(([k]) => REGION_COLORS[k] ?? "#555"), borderColor: "#111414", borderWidth: 3 }]
    }
  }, [countries])

  const colDefs = useMemo(() => [
    { field: "name", headerName: "Country", flex: 2, minWidth: 180, cellRenderer: FlagCell, sortable: true, filter: true },
    { field: "capital", headerName: "Capital", flex: 1, minWidth: 120, sortable: true, filter: true },
    { field: "region", headerName: "Region", flex: 1, minWidth: 120, cellRenderer: RegionCell, sortable: true, filter: true },
    { field: "population", headerName: "Population", flex: 1, minWidth: 160, cellRenderer: PopCell, sortable: true },
    { field: "area", headerName: "Area (km2)", flex: 1, minWidth: 130, sortable: true, valueFormatter: p => p.value ? p.value.toLocaleString() + " km2" : "N/A" },
  ], [])

  const onSearch = useCallback(e => {
    setSearch(e.target.value)
    gridRef.current?.api?.setGridOption("quickFilterText", e.target.value)
  }, [])

  const chartOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { backgroundColor: "#16161f", borderColor: "#252a2a", borderWidth: 1, titleColor: "#c9a84c", bodyColor: "#e8e4dc" } },
    scales: {
      x: { ticks: { color: "#6b7170", font: { size: 10 }, maxRotation: 35 }, grid: { color: "#1e2222" } },
      y: { ticks: { color: "#6b7170", font: { size: 10 }, callback: v => fmt(v) }, grid: { color: "#1e2222" } }
    }
  }

  const doughnutOpts = {
    responsive: true, maintainAspectRatio: false, cutout: "65%",
    plugins: { legend: { position: "bottom", labels: { color: "#6b7170", font: { size: 10 }, boxWidth: 12, padding: 12 } }, tooltip: { backgroundColor: "#16161f", borderColor: "#252a2a", borderWidth: 1, titleColor: "#c9a84c", bodyColor: "#e8e4dc" } }
  }

  if (loading) return (
    <div className="loading-state">
      <div className="loading-spinner" />
      <span className="loading-text">Fetching country data...</span>
    </div>
  )

  if (error) return <div className="error-state">Failed to load data — {error}</div>

  return (
    <div className="dashboard">
      <header className="dash-header">
        <div className="dash-logo">
          <div className="dash-logo-icon">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="1" y="8" width="3" height="6" fill="white" rx="1"/>
              <rect x="6" y="5" width="3" height="9" fill="white" rx="1"/>
              <rect x="11" y="2" width="3" height="12" fill="white" rx="1"/>
            </svg>
          </div>
          <div>
            <div className="dash-title">Analytics Dashboard</div>
            <div className="dash-subtitle">World Countries · REST API</div>
          </div>
        </div>
        <div className="dash-live"><div className="live-dot" />{countries.length} countries loaded</div>
      </header>

      <div className="stats-row">
        <div className="stat-card"><div className="stat-label">Total Countries</div><div className="stat-value">{stats.total}</div><div className="stat-sub">across all regions</div></div>
        <div className="stat-card"><div className="stat-label">World Population</div><div className="stat-value">{fmt(stats.totalPop)}</div><div className="stat-sub">combined total</div></div>
        <div className="stat-card"><div className="stat-label">Largest Country</div><div className="stat-value" style={{ fontSize: "1.1rem" }}>{stats.largest?.name}</div><div className="stat-sub">{stats.largest?.area?.toLocaleString()} km2</div></div>
        <div className="stat-card"><div className="stat-label">Regions</div><div className="stat-value">{stats.regions}</div><div className="stat-sub">geographic regions</div></div>
      </div>

      <div className="charts-row">
        <div className="chart-card">
          <div className="chart-title">Top 10 Countries by Population</div>
          <div className="chart-wrap"><Bar data={barData} options={chartOpts} /></div>
        </div>
        <div className="chart-card">
          <div className="chart-title">Countries by Region</div>
          <div className="chart-wrap"><Doughnut data={doughnutData} options={doughnutOpts} /></div>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <div className="table-title">All Countries</div>
          <input className="search-input" placeholder="Search countries..." value={search} onChange={onSearch} />
        </div>
        <div className="ag-theme-custom" style={{ height: 480 }}>
          <AgGridReact ref={gridRef} rowData={countries} columnDefs={colDefs} pagination paginationPageSize={10} paginationPageSizeSelector={[10, 20, 50]} defaultColDef={{ resizable: true }} animateRows />
        </div>
      </div>
    </div>
  )
}
