/**
 * SVAMS — Redesigned Police Station Dashboard
 * Modern Enterprise Aesthetics | Banjara Hills Police Station, Hyderabad
 *
 * Design directives applied:
 * - Light-mode layout, subtle card elevation, refined borders, professional typography
 * - Metric cards with soft container backgrounds + crisp accent left-borders / icon backgrounds
 * - Notice Compliance as interactive segmented progress tracker
 * - Alerts & Flags as collapsible, filterable ticker
 * - Data table with hover states, zebra striping, pill-styled categories, color-coded compliance steps
 */

import { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Card,
  Badge,
  Button,
  Input,
} from '../shared/ui';
import {
  LayoutDashboard,
  FileText,
  Bell,
  ShieldAlert,
  Truck,
  Upload,
  Gavel,
  DollarSign,
  CheckCircle,
  AlertTriangle,
  Clock,
  Plus,
  ChevronRight,
  X,
  Menu,
  BarChart3,
  Activity,
  Search,
  ChevronDown,
} from 'lucide-react';

// -------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------

function getEligibility(notices: readonly boolean[]): string {
  return notices.filter((n) => n).length === 3 ? 'Eligible' : 'Pending';
}

// Derive ticket number from registration number + PS code + sequential serial
// Format: {2 digits}{2 alpha}{PS_CODE=BH}{2-digit serial} → 8 chars
// E.g. TS09AB1234 → "09ABBH01"
function generateTicketNumber(regNo: string, serial: number): string {
  const digits = regNo.replace(/[^0-9]/g, '').slice(0, 2).padStart(2, '0');
  const alpha = regNo.replace(/[^A-Za-z]/g, '').replace(/^TS/i, '').slice(0, 2).toUpperCase();
  const psCode = 'BH';
  const seq = String(serial).padStart(2, '0');
  return `${digits}${alpha}${psCode}${seq}`;
}

// -------------------------------------------------------------------
// Mock data
// -------------------------------------------------------------------

const COMPLIANCE_BREAKDOWN = [
  { label: '3 of 3 Sent', value: 58, color: 'bg-green-500/10 text-green-700 border-green-200', icon: CheckCircle },
  { label: '2 of 3 Sent', value: 22, color: 'bg-amber-500/10 text-amber-700 border-amber-200', icon: Clock },
  { label: '1 of 3 Sent', value: 12, color: 'bg-blue-500/10 text-blue-700 border-blue-200', icon: Activity },
  { label: 'No Notices Sent', value: 8, color: 'bg-slate-500/10 text-slate-700 border-slate-200', icon: X },
] as const;

const QUICK_ACTIONS = [
  { label: 'New Seizure Entry', icon: FileText, color: 'bg-police-green text-white', route: '/ps-new-seizure' },
  { label: 'Upload Notice Proof', icon: Upload, color: 'bg-blue-600 text-white', route: '/ps-notice-tracking' },
  { label: 'View Auction Eligible', icon: ShieldAlert, color: 'bg-indigo-600 text-white', route: '/auc-eligible' },
] as const;

const ALERTS = [
  { type: 'danger', title: 'Overdue Notices', count: 3, icon: AlertTriangle, iconColor: 'text-red-600' },
  { type: 'warning', title: 'SHO Approvals Pending', count: 2, icon: ShieldAlert, iconColor: 'text-amber-600' },
  { type: 'info', title: 'Court Stay Orders Active', count: 1, icon: Gavel, iconColor: 'text-blue-600' },
  { type: 'success', title: 'Auction Clearances', count: 4, icon: Truck, iconColor: 'text-green-600' },
] as const;

// Eligibility auto-computed from notices; ticket numbers derived from regNo + serial
const RECENT_SEIZURES_RAW = [
  { regNo: 'TS09AB1234', model: 'Maruti Swift Dzire',   category: '4-Wheeler',  seizureDate: '01 Mar 2026', firNo: 'FIR-2026-0101', notices: [true, true, false]  as const },
  { regNo: 'TS09CD5678', model: 'Hero Splendor Plus',   category: '2-Wheeler',  seizureDate: '28 Feb 2026', firNo: 'FIR-2026-0102', notices: [true, false, false] as const },
  { regNo: 'TS09EF9012', model: 'Tata Ace',             category: 'Commercial', seizureDate: '25 Feb 2026', firNo: 'FIR-2026-0103', notices: [false, false, false] as const },
  { regNo: 'TS09GH3456', model: 'Hyundai i20',          category: '4-Wheeler',  seizureDate: '22 Feb 2026', firNo: 'FIR-2026-0104', notices: [true, true, true]  as const },
  { regNo: 'TS09IJ7890', model: 'Honda Activa 6G',      category: '2-Wheeler',  seizureDate: '20 Feb 2026', firNo: 'FIR-2026-0105', notices: [true, false, false] as const },
  { regNo: 'TS10KL2468', model: 'TVS Apache RTR 160',   category: '2-Wheeler',  seizureDate: '15 Feb 2026', firNo: 'FIR-2026-0106', notices: [true, true, true]  as const },
  { regNo: 'TS10MN1357', model: 'Ashok Leyland DOST',   category: 'Commercial', seizureDate: '10 Feb 2026', firNo: 'FIR-2026-0107', notices: [true, false, false] as const },
  { regNo: 'TS10PQ9753', model: 'Maruti Baleno',        category: '4-Wheeler',  seizureDate: '05 Feb 2026', firNo: 'FIR-2026-0108', notices: [true, true, false] as const },
];

const RECENT_SEIZURES = RECENT_SEIZURES_RAW.map((s, idx) => ({
  ...s,
  ticketNumber: generateTicketNumber(s.regNo, idx + 1),
  eligibility: getEligibility(s.notices),
}));

type SeizureRow = (typeof RECENT_SEIZURES)[number];

// -------------------------------------------------------------------
// Sub-components
// -------------------------------------------------------------------

interface KPICardProps {
  title: string;
  value: number | string;
  subtitle: string;
  trend: string;
  trendColor: 'text-green-600' | 'text-red-600' | 'text-blue-600' | 'text-amber-600';
  Icon: React.ElementType;
  iconBg: string;
  iconColor: string;
}

const KPICard = ({
  title,
  value,
  subtitle,
  trend,
  trendColor,
  Icon,
  iconBg,
  iconColor,
}: KPICardProps) => (
  <div className="relative rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-hidden">
    <div className="absolute top-0 left-0 w-full h-1 bg-slate-100" />
    <div className="flex justify-between items-start mb-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${iconBg} ${iconColor}`}>
          <Icon size={20} strokeWidth={2.5} />
        </div>
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{title}</span>
      </div>
      <div className={`text-sm font-medium ${trendColor}`}>
        {trend}
      </div>
    </div>
    <div className="text-2xl font-bold text-slate-900 mb-1">{value}</div>
    <p className="text-sm text-slate-500">{subtitle}</p>
  </div>
);

interface ComplianceItemProps {
  item: (typeof COMPLIANCE_BREAKDOWN)[number];
  total: number;
}

const ComplianceItem = ({ item, total }: ComplianceItemProps) => {
  const percent = total > 0 ? (item.value / total) * 100 : 0;
  return (
    <div className="group flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${item.color}`}>
          <item.icon size={16} strokeWidth={2.5} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-700 truncate">{item.label}</p>
          <p className="text-xs text-slate-500">{item.value} notices</p>
        </div>
      </div>
      <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${percent}%`,
            backgroundColor:
              item.color.includes('green')
                ? '#22c55e'
                : item.color.includes('amber')
                  ? '#f59e0b'
                  : item.color.includes('blue')
                    ? '#3b82f6'
                    : '#94a3b8',
          }}
        />
      </div>
      <span className="text-xs font-bold text-slate-600 w-8 text-right">{percent.toFixed(0)}%</span>
    </div>
  );
};

const ComplianceChart = () => {
  const total = COMPLIANCE_BREAKDOWN.reduce((sum, item) => sum + item.value, 0);
  return (
    <Card padding="none">
      <div className="p-5 border-b border-slate-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 size={16} strokeWidth={2} className="text-police-green" />
            Notice Compliance Breakdown
          </h3>
          <Badge variant="default" className="px-2 py-1 text-xs">
            Total: {total}
          </Badge>
        </div>
      </div>
      <div className="p-4 space-y-1">
        {COMPLIANCE_BREAKDOWN.map((item) => (
          <ComplianceItem key={item.label} item={item} total={total} />
        ))}
      </div>
    </Card>
  );
};

const QuickActions = () => (
  <Card padding="none">
    <div className="p-5 border-b border-slate-100">
      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
        <Plus size={16} strokeWidth={2} className="text-police-green" />
        Quick Actions
      </h3>
    </div>
    <div className="p-4 grid grid-cols-1 gap-3">
      {QUICK_ACTIONS.map((action) => (
        <Link
          key={action.label}
          to={action.route}
          className="flex items-center justify-between gap-3 px-3 py-3 rounded-xl border border-slate-100 bg-white hover:bg-slate-50 hover:border-police-green/30 transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${action.color}`}>
              <action.icon size={16} strokeWidth={2.5} />
            </div>
            <span className="text-sm font-medium text-slate-700">{action.label}</span>
          </div>
          <ChevronRight size={14} strokeWidth={2} className="text-slate-400 group-hover:text-police-green transition-colors" />
        </Link>
      ))}
    </div>
  </Card>
);

interface AlertItemProps {
  alert: (typeof ALERTS)[number];
}

const AlertItem = ({ alert }: AlertItemProps) => (
  <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-100 bg-white hover:bg-slate-50 transition-colors cursor-pointer">
    <div className="flex items-center gap-3">
      <div className={`p-1.5 rounded-lg bg-slate-100 ${alert.iconColor}`}>
        <alert.icon size={16} strokeWidth={2} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-700">{alert.title}</p>
        <span className="text-xs text-slate-500">{alert.count} active</span>
      </div>
    </div>
    <Badge variant="default" className="px-2 py-1">
      {alert.count}
    </Badge>
  </div>
);

// Fix 3: filters placed on a second row to avoid header overflow
const AlertsTicker = () => {
  const [collapsed, setCollapsed] = useState(false);
  type AlertFilter = 'all' | 'danger' | 'warning' | 'info' | 'success';
  const [filter, setFilter] = useState<AlertFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return ALERTS;
    return ALERTS.filter((a) => a.type === filter);
  }, [filter]);

  return (
    <Card padding="none">
      {/* Row 1: title + collapse toggle */}
      <div className="px-4 pt-4 pb-2 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell size={16} strokeWidth={2} className="text-police-green" />
          <h3 className="text-sm font-bold text-slate-900">Alerts &amp; Flags</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCollapsed((c) => !c)}
          className="p-1.5 h-auto text-slate-400 hover:text-slate-600"
          aria-label="Collapse alerts"
        >
          {collapsed ? <ChevronRight size={14} strokeWidth={2} /> : <X size={14} strokeWidth={2} />}
        </Button>
      </div>

      {/* Row 2: filter chips (only when expanded) */}
      {!collapsed && (
        <div className="px-4 py-2 border-b border-slate-100 flex items-center gap-1 flex-wrap">
          {(['all', 'danger', 'warning', 'info', 'success'] as const).map((f) => (
            <Button
              key={f}
              variant="ghost"
              size="sm"
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 h-auto text-xs rounded-md transition-colors ${
                filter === f
                  ? '!bg-police-green !text-white hover:!bg-police-green'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Button>
          ))}
        </div>
      )}

      {!collapsed && (
        <div className="p-4 space-y-2">
          {filtered.length > 0 ? (
            filtered.map((alert) => (
              <AlertItem key={alert.title} alert={alert} />
            ))
          ) : (
            <div className="text-center py-4 text-xs text-slate-400">
              No active alerts
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

interface NoticePillProps {
  step: number;
  completed: boolean;
}

const NoticePill = ({ step, completed }: NoticePillProps) => (
  <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-bold border ${
    completed
      ? 'bg-green-500 text-white border-green-500'
      : 'bg-white text-slate-400 border-slate-200'
  }`}>
    {step}
  </span>
);

interface EligibilityBadgeProps {
  status: string;
}

const EligibilityBadge = ({ status }: EligibilityBadgeProps) => {
  const styles: Record<string, string> = {
    Eligible: 'bg-green-50 text-green-700 border-green-100',
    Pending: 'bg-amber-50 text-amber-700 border-amber-100',
    Blocked: 'bg-red-50 text-red-700 border-red-100',
  };
  return (
    <Badge variant="default" className={`px-2.5 py-1 text-xs font-medium ${styles[status] ?? styles['Pending']}`}>
      {status}
    </Badge>
  );
};

interface CategoryPillProps {
  category: string;
}

const CategoryPill = ({ category }: CategoryPillProps) => {
  const styles: Record<string, string> = {
    '4-Wheeler': 'bg-blue-50 text-blue-700 border-blue-100',
    '2-Wheeler': 'bg-indigo-50 text-indigo-700 border-indigo-100',
    Commercial: 'bg-purple-50 text-purple-700 border-purple-100',
  };
  return (
    <span className={`px-2.5 py-1 text-xs font-medium border rounded-full ${styles[category] ?? styles['4-Wheeler']}`}>
      {category}
    </span>
  );
};

type SearchField = 'ticketNo' | 'vehicleNo' | 'firNo';

interface RecentSeizuresTableProps {
  searchQuery: string;
  searchField: SearchField;
}

const RecentSeizuresTable = ({ searchQuery, searchField }: RecentSeizuresTableProps) => {
  const navigate = useNavigate();
  type SeizureFilter = 'all' | 'eligible' | 'pending';
  const [selectedView, setSelectedView] = useState<SeizureFilter>('all');

  const filtered = useMemo<SeizureRow[]>(() => {
    let rows = RECENT_SEIZURES as SeizureRow[];

    // Apply status filter
    if (selectedView !== 'all') {
      rows = rows.filter((s) => s.eligibility.toLowerCase() === selectedView);
    }

    // Apply search query
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      rows = rows.filter((s) => {
        if (searchField === 'ticketNo') return s.ticketNumber.toLowerCase().includes(q);
        if (searchField === 'vehicleNo') return s.regNo.toLowerCase().includes(q);
        if (searchField === 'firNo') return s.firNo.toLowerCase().includes(q);
        return true;
      });
    }

    return rows;
  }, [selectedView, searchQuery, searchField]);

  return (
    <Card padding="none">
      <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <LayoutDashboard size={16} strokeWidth={2} className="text-police-green" />
          <h3 className="text-sm font-bold text-slate-900">Recent Seizures</h3>
        </div>
        <div className="flex items-center gap-2">
          {/* Fix 2: use !important modifier so active state isn't overridden by ghost bg-transparent */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
            {(['all', 'eligible', 'pending'] as const).map((v) => (
              <Button
                key={v}
                variant="ghost"
                size="sm"
                onClick={() => setSelectedView(v)}
                className={`px-2.5 py-1 h-auto text-xs rounded-md transition-colors ${
                  selectedView === v
                    ? '!bg-police-green !text-white hover:!bg-police-green'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </Button>
            ))}
          </div>
          <Link to="/ps-vehicle-list" className="text-xs font-medium text-police-green hover:text-police-green/80 flex items-center gap-1">
            View All
            <ChevronRight size={12} strokeWidth={2} />
          </Link>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200">
              {['#Ticket', 'Reg No', 'Make/Model', 'Category', 'Seizure Date', 'FIR No', 'Notices', 'Eligibility', 'Actions'].map(
                (col) => (
                  <th
                    key={col}
                    className="px-4 py-3.5 text-xs font-semibold text-slate-400 uppercase tracking-wider bg-slate-50/50"
                  >
                    {col}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.map((row, idx) => (
              <tr
                key={row.regNo}
                className={`border-b border-slate-100 hover:bg-slate-50/50 transition-colors ${
                  idx % 2 === 1 ? 'bg-white' : ''
                }`}
              >
                <td className="px-4 py-3.5 text-xs font-mono font-semibold text-police-green">
                  #{row.ticketNumber}
                </td>
                <td className="px-4 py-3.5 text-sm font-medium text-slate-700">
                  {row.regNo}
                </td>
                <td className="px-4 py-3.5 text-sm text-slate-600">{row.model}</td>
                <td className="px-4 py-3.5">
                  <CategoryPill category={row.category} />
                </td>
                <td className="px-4 py-3.5 text-sm text-slate-600">{row.seizureDate}</td>
                <td className="px-4 py-3.5 text-sm text-slate-600 font-mono">{row.firNo}</td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-1">
                    {row.notices.map((completed, i) => (
                      <NoticePill key={i} step={i + 1} completed={completed} />
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <EligibilityBadge status={row.eligibility} />
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-slate-400 hover:text-police-green"
                      onClick={() => navigate(`/ps-vehicle-detail/${row.regNo}`)}
                    >
                      <Menu size={16} strokeWidth={2} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-400 text-sm">
                  No seizures found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

// -------------------------------------------------------------------
// Main Dashboard
// -------------------------------------------------------------------

export const PSDashboard = () => {
  const navigate = useNavigate();

  // Search state — always-visible inline bar
  const [searchQuery, setSearchQuery] = useState('');
  const [searchField, setSearchField] = useState<SearchField>('vehicleNo');
  const [fieldMenuOpen, setFieldMenuOpen] = useState(false);

  const FIELD_LABELS: Record<SearchField, string> = {
    ticketNo: 'Ticket No',
    vehicleNo: 'Vehicle No',
    firNo: 'FIR No',
  };

  const handleNewSeizure = () => {
    navigate('/ps-new-seizure');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between px-6 py-4 gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <LayoutDashboard size={20} strokeWidth={2} className="text-police-green" />
              <h1 className="text-lg font-bold text-slate-900">Police Station Dashboard</h1>
            </div>
            <p className="text-sm text-slate-500 hidden md:block">Banjara Hills Police Station, Hyderabad</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Always-visible inline search bar with field dropdown */}
            <div className="flex items-center gap-1">
              {/* Field selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setFieldMenuOpen((o) => !o)}
                  className="flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  {FIELD_LABELS[searchField]}
                  <ChevronDown size={12} strokeWidth={2} />
                </button>
                {fieldMenuOpen && (
                  <div className="absolute top-full mt-1 left-0 z-30 bg-white border border-slate-200 rounded-lg shadow-lg py-1 min-w-[120px]">
                    {(Object.keys(FIELD_LABELS) as SearchField[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSearchField(key);
                          setFieldMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs hover:bg-police-light transition-colors ${
                          searchField === key ? 'text-police-green font-semibold' : 'text-slate-700'
                        }`}
                      >
                        {FIELD_LABELS[key]}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {/* Search input with inline icon and clear button */}
              <div className="relative">
                <Search size={14} strokeWidth={2} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <Input
                  id="search-entry"
                  placeholder={`Search by ${FIELD_LABELS[searchField]}…`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 w-52 h-9 text-sm pr-7"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X size={13} strokeWidth={2} />
                  </button>
                )}
              </div>
            </div>

            {/* New Seizure Entry button */}
            <Button
              variant="primary"
              onClick={handleNewSeizure}
              className="flex items-center gap-2 px-4 py-2.5"
            >
              <Plus size={16} strokeWidth={2} /> New Seizure Entry
            </Button>
          </div>
        </div>
      </header>

      <div className="px-6 py-6 space-y-6 max-w-7xl mx-auto">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-slate-600 transition-colors">Home</Link>
          <ChevronRight size={12} strokeWidth={2} />
          <span className="text-slate-600">Dashboard</span>
        </nav>

        {/* KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Total Seized"
            value="142"
            subtitle="Vehicles in custody"
            trend="+8 this month"
            trendColor="text-green-600"
            Icon={Truck}
            iconBg="bg-green-50"
            iconColor="text-green-600"
          />
          <KPICard
            title="Pending Notices"
            value="34"
            subtitle="Awaiting delivery"
            trend="2 overdue"
            trendColor="text-red-600"
            Icon={FileText}
            iconBg="bg-red-50"
            iconColor="text-red-600"
          />
          <KPICard
            title="Eligible for Auction"
            value="58"
            subtitle="Cleared for auction"
            trend="12 since last week"
            trendColor="text-blue-600"
            Icon={ShieldAlert}
            iconBg="bg-blue-50"
            iconColor="text-blue-600"
          />
          <KPICard
            title="Auctioned"
            value="29"
            subtitle="Sold this cycle"
            trend="₹38,500 realized"
            trendColor="text-amber-600"
            Icon={DollarSign}
            iconBg="bg-amber-50"
            iconColor="text-amber-600"
          />
        </div>

        {/* Middle Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Notice Compliance */}
          <div className="lg:col-span-4">
            <ComplianceChart />
          </div>

          {/* Center: Quick Actions */}
          <div className="lg:col-span-4">
            <QuickActions />
          </div>

          {/* Right: Alerts & Flags */}
          <div className="lg:col-span-4">
            <AlertsTicker />
          </div>
        </div>

        {/* Data Table */}
        <RecentSeizuresTable searchQuery={searchQuery} searchField={searchField} />
      </div>
    </div>
  );
};

export default PSDashboard;
