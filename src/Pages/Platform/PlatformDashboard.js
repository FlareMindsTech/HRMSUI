import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Col, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import {
  MdAccountTree,
  MdArrowForward,
  MdBusiness,
  MdCheckCircle,
  MdLock,
  MdPeople,
  MdRefresh,
  MdRequestQuote,
  MdShield,
  MdWarningAmber,
} from 'react-icons/md';
import AppModal from '../../Components/Common/AppModal';
import Button from '../../Components/Common/Button';
import FeedbackAlert from '../../Components/Common/FeedbackAlert';
import LoadingSpinner from '../../Components/Common/LoadingSpinner';
import {
  getPlatformAuditLogs,
  getPlatformConfig,
  getPlatformOverview,
  updatePlatformConfig,
} from '../../services/platformService';
import { useSocket } from '../../context/SocketContext';
import './PlatformDashboard.css';

const DEFAULT_OVERVIEW = {
  billingMode: 'FREE_BETA',
  totalOrganizations: 0,
  activeOrganizations: 0,
  suspendedOrganizations: 0,
  totalUsersCount: 0,
  totalPlatformUsers: 0,
  totalBranchesCount: 0,
  organizations: { total: 0, active: 0, suspended: 0, trial: 0, complimentary: 0 },
  growthSeries: [],
  planDistribution: [],
  subscriptionStatusBreakdown: {
    ACTIVE: 0,
    TRIAL: 0,
    COMPLIMENTARY: 0,
    SUSPENDED: 0,
    EXPIRED: 0,
  },
  moduleAdoption: [],
  funnel: { signedUp: 0, setupCompleted: 0, withStaff: 0, activeUsage: 0 },
  systemHealth: null,
};

const PLAN_COLORS = ['#B08A3E', '#2563EB', '#16A34A', '#7C3AED', '#0D9488', '#D97706'];

const STATUS_META = [
  { key: 'ACTIVE', label: 'Active', tone: 'is-success' },
  { key: 'TRIAL', label: 'Trial', tone: 'is-brand' },
  { key: 'COMPLIMENTARY', label: 'Complimentary', tone: 'is-info' },
  { key: 'SUSPENDED', label: 'Suspended', tone: 'is-danger' },
  { key: 'EXPIRED', label: 'Expired', tone: 'is-neutral' },
];

const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatUptime = (seconds) => {
  const total = Number(seconds) || 0;
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

const actionLabel = (action = '') =>
  String(action)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

function GrowthAnalyticsChart({ series = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!Array.isArray(series) || series.length === 0) {
    return (
      <div className="platform-chart-empty">
        Monthly tenant growth data will appear as organizations sign up.
      </div>
    );
  }

  const width = 560;
  const height = 225;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxOrgs = Math.max(1, ...series.map((d) => Number(d.organizationsCount) || 0));
  const maxUsers = Math.max(1, ...series.map((d) => Number(d.usersCount) || 0));
  const yMax = Math.max(4, Math.ceil(Math.max(maxOrgs, maxUsers) / 4) * 4);
  const slotW = plotW / series.length;
  const barW = Math.min(20, Math.max(10, slotW * 0.24));

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
    value: Math.round(yMax * ratio),
    y: padTop + plotH - ratio * plotH,
  }));

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div className="platform-chart-wrap">
      <div className="platform-chart-legend-row">
        <div className="platform-chart-legends">
          <span className="platform-legend-item">
            <span className="platform-legend-dot is-brand" />
            New Organizations
          </span>
          <span className="platform-legend-item">
            <span className="platform-legend-dot is-blue" />
            New Tenant Users
          </span>
        </div>
        {activePoint ? (
          <div className="platform-chart-hover-pill">
            <strong>{activePoint.month}:</strong> {activePoint.organizationsCount} orgs ·{' '}
            {activePoint.usersCount} users
          </div>
        ) : (
          <div className="platform-chart-hover-pill is-muted">Hover a month for totals</div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="platform-growth-svg"
        role="img"
        aria-label="Organizations and user growth over the last 6 months"
      >
        {yTicks.map((tick) => (
          <g key={tick.value}>
            <line
              x1={padLeft}
              y1={tick.y}
              x2={width - padRight}
              y2={tick.y}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={tick.y + 4}
              textAnchor="end"
              fontSize="10.5"
              fill="#94A3B8"
            >
              {tick.value}
            </text>
          </g>
        ))}

        {series.map((item, idx) => {
          const cx = padLeft + idx * slotW + slotW / 2;
          const orgVal = Number(item.organizationsCount) || 0;
          const userVal = Number(item.usersCount) || 0;
          const orgH = Math.max(orgVal > 0 ? 4 : 0, (orgVal / yMax) * plotH);
          const userH = Math.max(userVal > 0 ? 4 : 0, (userVal / yMax) * plotH);
          const isHovered = hoveredIdx === idx;
          const shortMonth = String(item.month || '').split(' ')[0] || item.month;

          return (
            <g
              key={item.monthKey || item.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              {isHovered && (
                <rect
                  x={padLeft + idx * slotW + 4}
                  y={padTop}
                  width={Math.max(slotW - 8, 12)}
                  height={plotH}
                  rx="8"
                  fill="#F8FAFC"
                />
              )}

              <rect
                x={cx - barW - 3}
                y={padTop + plotH - orgH}
                width={barW}
                height={orgH}
                rx="4"
                fill="#B08A3E"
                opacity={hoveredIdx === null || isHovered ? 1 : 0.65}
              />
              {orgVal > 0 && (
                <text
                  x={cx - barW / 2 - 3}
                  y={padTop + plotH - orgH - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#8C6B29"
                >
                  {orgVal}
                </text>
              )}

              <rect
                x={cx + 3}
                y={padTop + plotH - userH}
                width={barW}
                height={userH}
                rx="4"
                fill="#2563EB"
                opacity={hoveredIdx === null || isHovered ? 1 : 0.65}
              />
              {userVal > 0 && (
                <text
                  x={cx + barW / 2 + 3}
                  y={padTop + plotH - userH - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="#1D4ED8"
                >
                  {userVal}
                </text>
              )}

              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fontWeight={isHovered ? '700' : '500'}
                fill={isHovered ? '#0F172A' : '#64748B'}
              >
                {shortMonth}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function PlanMixDonut({ plans = [], statusBreakdown = {} }) {
  const totalOrgs = plans.reduce((sum, item) => sum + (Number(item.organizationCount) || 0), 0);
  const nonZeroPlans = plans.filter((item) => (Number(item.organizationCount) || 0) > 0);
  const chartItems = nonZeroPlans.length > 0 ? nonZeroPlans : plans;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const segments = chartItems.map((item, idx) => {
    const count = Number(item.organizationCount) || 0;
    const fraction = totalOrgs > 0 ? count / totalOrgs : 0;
    const arcLen = fraction * circumference;
    const segment = {
      ...item,
      color: PLAN_COLORS[idx % PLAN_COLORS.length],
      dashArray: `${arcLen} ${circumference}`,
      dashOffset: -runningOffset,
      percent: totalOrgs > 0 ? Math.round(fraction * 100) : 0,
    };
    runningOffset += arcLen;
    return segment;
  });

  return (
    <div className="platform-plan-mix-body">
      <div className="platform-donut-layout">
        <div className="platform-donut-box">
          <svg
            viewBox="0 0 148 148"
            className="platform-donut-svg"
            role="img"
            aria-label="Organizations by subscription plan"
          >
            <circle
              cx="74"
              cy="74"
              r={radius}
              fill="none"
              stroke="#F1F5F9"
              strokeWidth="18"
            />
            {totalOrgs > 0 &&
              segments.map((seg) => (
                <circle
                  key={seg.planCode}
                  cx="74"
                  cy="74"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="18"
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  transform="rotate(-90 74 74)"
                />
              ))}
          </svg>
          <div className="platform-donut-center">
            <span className="platform-donut-total">{totalOrgs}</span>
            <span className="platform-donut-label">Tenants</span>
          </div>
        </div>

        <div className="platform-plan-legend">
          {segments.length === 0 ? (
            <div className="platform-chart-empty">No subscription plans configured yet.</div>
          ) : (
            segments.map((seg) => (
              <div className="platform-plan-legend-item" key={seg.planCode}>
                <span
                  className="platform-legend-dot"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="platform-plan-legend-name">{seg.planName}</span>
                <span className="platform-plan-legend-val">
                  {seg.organizationCount} <small>({seg.percent}%)</small>
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="platform-status-strip">
        {STATUS_META.map((item) => (
          <div className={`platform-status-pill ${item.tone}`} key={item.key}>
            <span className="platform-status-dot" />
            <span>{item.label}</span>
            <strong>{statusBreakdown?.[item.key] ?? 0}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PlatformDashboard() {
  const { socket } = useSocket();
  const [overview, setOverview] = useState(DEFAULT_OVERVIEW);
  const [config, setConfig] = useState({ billingMode: 'FREE_BETA' });
  const [auditLogs, setAuditLogs] = useState([]);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [auditLoading, setAuditLoading] = useState(true);
  const [configSaving, setConfigSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmBilling, setConfirmBilling] = useState(false);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const payload = await getPlatformOverview();
      setOverview({ ...DEFAULT_OVERVIEW, ...(payload?.data || {}) });
    } catch (err) {
      setError(err?.message || 'Failed to load platform overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      const payload = await getPlatformConfig();
      setConfig(payload?.data || { billingMode: 'FREE_BETA' });
    } catch (err) {
      setError(err?.message || 'Failed to load platform configuration.');
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const payload = await getPlatformAuditLogs({ limit: 5, source: 'platform' });
      setAuditLogs(Array.isArray(payload?.data) ? payload.data : []);
    } catch (err) {
      setError(err?.message || 'Failed to load platform audit logs.');
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
    loadConfig();
    loadAuditLogs();
  }, [loadOverview, loadConfig, loadAuditLogs]);

  // Live platform counters: tenant lifecycle changes are broadcast to the
  // zero-PII platform room, so the overview can refresh without polling.
  useEffect(() => {
    if (!socket) return undefined;
    const handleOverviewUpdated = () => {
      loadOverview();
      loadAuditLogs();
    };
    socket.on('platform:overview_updated', handleOverviewUpdated);
    return () => socket.off('platform:overview_updated', handleOverviewUpdated);
  }, [socket, loadOverview, loadAuditLogs]);

  const handleRefresh = () => {
    setError('');
    loadOverview();
    loadConfig();
    loadAuditLogs();
  };

  const handleToggleBillingMode = async () => {
    const nextMode = config.billingMode === 'ENFORCED' ? 'FREE_BETA' : 'ENFORCED';
    setConfigSaving(true);
    setError('');
    try {
      const payload = await updatePlatformConfig({ billingMode: nextMode });
      setConfig(payload?.data || { ...config, billingMode: nextMode });
      setSuccess(
        nextMode === 'ENFORCED'
          ? 'Enforcement is now ON. Plan quotas are actively checked.'
          : 'Beta mode is now ON. All tenants can use the product without quota blocks.'
      );
      setConfirmBilling(false);
      await loadOverview();
    } catch (err) {
      setError(err?.message || 'Failed to update billing mode.');
    } finally {
      setConfigSaving(false);
    }
  };

  const isEnforced = config.billingMode === 'ENFORCED';
  const totalOrgs = overview.organizations?.total ?? overview.totalOrganizations ?? 0;

  const kpis = useMemo(
    () => [
      {
        key: 'total',
        label: 'Organizations',
        value: overview.organizations?.total ?? overview.totalOrganizations,
        meta: `${overview.organizations?.suspended ?? 0} suspended`,
        icon: MdBusiness,
        tone: 'brand',
      },
      {
        key: 'active',
        label: 'Active Tenants',
        value: overview.organizations?.active ?? overview.activeOrganizations,
        meta: 'Tenants with platform access',
        icon: MdCheckCircle,
        tone: 'success',
      },
      {
        key: 'trial',
        label: 'On Trial',
        value: overview.organizations?.trial ?? 0,
        meta: 'Evaluating the product',
        icon: MdWarningAmber,
        tone: 'info',
      },
      {
        key: 'complimentary',
        label: 'Complimentary',
        value: overview.organizations?.complimentary ?? 0,
        meta: 'Lifetime-free tenants',
        icon: MdShield,
        tone: 'success',
      },
      {
        key: 'users',
        label: 'Total Tenant Users',
        value: overview.totalUsersCount ?? 0,
        meta: `${overview.totalPlatformUsers ?? 0} platform admins`,
        icon: MdPeople,
        tone: 'info',
      },
      {
        key: 'branches',
        label: 'Active Branches',
        value: overview.totalBranchesCount ?? 0,
        meta: `${overview.activePlans ?? 0} active plans`,
        icon: MdAccountTree,
        tone: 'brand',
      },
    ],
    [overview]
  );

  const funnelSteps = [
    {
      key: 'signedUp',
      label: 'Signed up',
      value: overview.funnel?.signedUp ?? totalOrgs,
    },
    { key: 'setupCompleted', label: 'Setup completed', value: overview.funnel?.setupCompleted ?? 0 },
    { key: 'withStaff', label: 'Staff added', value: overview.funnel?.withStaff ?? 0 },
    { key: 'activeUsage', label: 'Active in 30 days', value: overview.funnel?.activeUsage ?? 0 },
  ];

  const moduleAdoption = Array.isArray(overview.moduleAdoption) ? overview.moduleAdoption : [];

  return (
    <div className="platform-dashboard">
      <div className="platform-header">
        <div>
          <h1 className="platform-title">Overview</h1>
          <p className="platform-subtitle">
            SaaS product growth, subscription mix, module adoption, and platform health.
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="secondary"
            icon={MdRefresh}
            onClick={handleRefresh}
            loading={overviewLoading || auditLoading}
          >
            Refresh
          </Button>
        </div>
      </div>

      <FeedbackAlert variant="danger" message={error} dismissible onClose={() => setError('')} />
      <FeedbackAlert variant="success" message={success} dismissible onClose={() => setSuccess('')} />

      <div className={`platform-mode-banner ${isEnforced ? 'is-enforced' : 'is-beta'}`}>
        <div className="platform-mode-copy">
          <span className="platform-mode-icon">
            {isEnforced ? <MdShield /> : <MdLock />}
          </span>
          <div>
            <div className="platform-mode-title">
              {isEnforced ? 'Enforced mode is active' : 'Free beta mode is active'}
            </div>
            <div className="platform-mode-desc">
              {isEnforced
                ? 'Plan seat and branch limits are actively enforced. Tenants over quota receive HTTP 402 for new resources.'
                : 'Every tenant can use all enabled features. Live usage is still measured so you can switch to enforcement safely.'}
            </div>
          </div>
        </div>
        <div className="platform-mode-actions">
          <Link className="platform-mode-link" to="/platform/organizations">
            View organizations <MdArrowForward />
          </Link>
          <Button
            variant={isEnforced ? 'outline-success' : 'outline-danger'}
            size="sm"
            onClick={() => setConfirmBilling(true)}
          >
            {isEnforced ? 'Switch to Free Beta' : 'Enable Enforcement'}
          </Button>
        </div>
      </div>

      <Row className="g-3 platform-kpi-row">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Col key={kpi.key} xs={12} sm={6} xl={2}>
              <div className={`platform-kpi-card is-${kpi.tone}`}>
                <div className="platform-kpi-icon">
                  <Icon size={22} />
                </div>
                <div className="platform-kpi-copy">
                  <span className="platform-kpi-label">{kpi.label}</span>
                  <span className="platform-kpi-value">
                    {overviewLoading ? '—' : kpi.value}
                  </span>
                  <span className="platform-kpi-meta">{kpi.meta}</span>
                </div>
              </div>
            </Col>
          );
        })}
      </Row>

      <Row className="g-3 mb-3">
        <Col lg={6}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Organizations &amp; User Growth (Last 6 Months)</h2>
                <p className="platform-card-subtitle">
                  Monthly tenant signups alongside newly provisioned organization user accounts.
                </p>
              </div>
            </div>
            {overviewLoading ? (
              <div className="py-5 text-center">
                <LoadingSpinner message="Loading growth trends..." />
              </div>
            ) : (
              <GrowthAnalyticsChart series={overview.growthSeries} />
            )}
          </div>
        </Col>

        <Col lg={6}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Subscription &amp; Plan Mix</h2>
                <p className="platform-card-subtitle">
                  Organization distribution across configured pricing tiers and lifecycle statuses.
                </p>
              </div>
              <Link to="/platform/plans" className="platform-table-link">
                Manage plans <MdArrowForward />
              </Link>
            </div>
            {overviewLoading ? (
              <div className="py-5 text-center">
                <LoadingSpinner message="Loading plan mix..." />
              </div>
            ) : (
              <PlanMixDonut
                plans={overview.planDistribution}
                statusBreakdown={overview.subscriptionStatusBreakdown}
              />
            )}
          </div>
        </Col>

        <Col lg={6}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Feature &amp; Module Adoption Across Tenants</h2>
                <p className="platform-card-subtitle">
                  Number of organizations actively utilizing each core HRMS module.
                </p>
              </div>
            </div>
            <div className="platform-adoption-list">
              {overviewLoading ? (
                <div className="py-4 text-center">
                  <LoadingSpinner message="Calculating adoption..." />
                </div>
              ) : moduleAdoption.length === 0 ? (
                <div className="platform-chart-empty">
                  Module adoption metrics will appear once tenants enable core workflows.
                </div>
              ) : (
                moduleAdoption.map((mod) => {
                  const pct = Math.min(Number(mod.adoptionRate) || 0, 100);
                  return (
                    <div className="platform-adoption-row" key={mod.key || mod.label}>
                      <div className="platform-adoption-meta">
                        <span className="platform-adoption-name">{mod.label}</span>
                        <span className="platform-adoption-stat">
                          <strong>{mod.organizationCount ?? 0}</strong> orgs
                          <span className="platform-adoption-pct">{pct}%</span>
                        </span>
                      </div>
                      <div className="platform-adoption-track">
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </Col>

        <Col lg={6}>
          <div className="platform-card h-100">
            <div className="platform-card-head">
              <div>
                <h2 className="platform-card-title">Activation Funnel &amp; System Health</h2>
                <p className="platform-card-subtitle">
                  Tenant onboarding progression paired with live runtime and database telemetry.
                </p>
              </div>
              <span
                className={`platform-chip ${
                  overview.systemHealth?.status === 'HEALTHY' ? 'is-gold' : ''
                }`}
              >
                {overview.systemHealth?.status || 'CHECKING'}
              </span>
            </div>

            <div className="platform-funnel-health-split">
              <div className="platform-funnel">
                {funnelSteps.map((step, index) => {
                  const base = funnelSteps[0].value || 1;
                  const percent = Math.min(Math.round((step.value / base) * 100), 100);
                  return (
                    <div className="platform-funnel-step" key={step.key}>
                      <div className="platform-funnel-copy">
                        <span className="platform-funnel-index">{index + 1}</span>
                        <span className="platform-funnel-label">{step.label}</span>
                        <span className="platform-funnel-value">
                          {step.value} <small className="text-muted">({percent}%)</small>
                        </span>
                      </div>
                      <div className="platform-funnel-track">
                        <span style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="platform-health-grid platform-health-compact">
                <div className="platform-health-item">
                  <span className="platform-health-label">API / Database</span>
                  <span
                    className={`platform-health-value ${
                      overview.systemHealth?.status === 'HEALTHY' ? 'is-ok' : 'is-warn'
                    }`}
                  >
                    {overview.systemHealth?.status || '—'}
                  </span>
                </div>
                <div className="platform-health-item">
                  <span className="platform-health-label">Uptime</span>
                  <span className="platform-health-value">
                    {formatUptime(overview.systemHealth?.uptimeSeconds)}
                  </span>
                </div>
                <div className="platform-health-item">
                  <span className="platform-health-label">Heap Used</span>
                  <span className="platform-health-value">
                    {overview.systemHealth?.memoryUsedMB ?? '—'} MB
                  </span>
                </div>
                <div className="platform-health-item">
                  <span className="platform-health-label">Node</span>
                  <span className="platform-health-value">
                    {overview.systemHealth?.nodeVersion || '—'}
                  </span>
                </div>
              </div>
              <div className="platform-health-foot">
                Checked {formatDateTime(overview.systemHealth?.checkedAt)}
              </div>
            </div>
          </div>
        </Col>
      </Row>

      <div className="platform-card">
        <div className="platform-card-head">
          <div>
            <h2 className="platform-card-title">Recent Platform Activity</h2>
            <p className="platform-card-subtitle">
              Plan, billing, and organization changes made through the control plane.
            </p>
          </div>
          <Link to="/platform/audit-logs" className="platform-table-link">
            View all logs <MdArrowForward />
          </Link>
        </div>
        <div className="platform-activity-list">
          {auditLoading ? (
            <LoadingSpinner message="Loading activity..." />
          ) : auditLogs.length === 0 ? (
            <div className="platform-empty-note">No platform audit events yet.</div>
          ) : (
            auditLogs.map((log) => (
              <div className="platform-activity-item" key={log._id}>
                <span className="platform-activity-icon">
                  {String(log.action || '').includes('BILLING') ||
                  String(log.action || '').includes('PLAN') ? (
                    <MdRequestQuote />
                  ) : (
                    <MdBusiness />
                  )}
                </span>
                <div className="platform-activity-copy">
                  <div className="platform-activity-title">{actionLabel(log.action)}</div>
                  <div className="platform-activity-detail">{log.details || '—'}</div>
                </div>
                <div className="platform-activity-time">{formatDateTime(log.createdAt)}</div>
              </div>
            ))
          )}
        </div>
      </div>

      <AppModal
        show={confirmBilling}
        onClose={() => {
          if (!configSaving) setConfirmBilling(false);
        }}
        size="sm"
        title={isEnforced ? 'Switch to Free Beta?' : 'Enable plan enforcement?'}
        subtitle="Platform-wide billing mode"
        icon={isEnforced ? <MdLock /> : <MdShield />}
        footer={
          <>
            <button
              type="button"
              className="fm-modal-btn-cancel"
              onClick={() => setConfirmBilling(false)}
              disabled={configSaving}
            >
              Cancel
            </button>
            <button
              type="button"
              className="fm-modal-btn-submit"
              onClick={handleToggleBillingMode}
              disabled={configSaving}
            >
              {configSaving ? 'Updating...' : isEnforced ? 'Use Free Beta' : 'Enable Enforcement'}
            </button>
          </>
        }
      >
        <p className="mb-2">
          {isEnforced
            ? 'FREE_BETA disables all plan quota checks while still recording live usage.'
            : 'ENFORCED mode caps new employees and branches at each tenant’s effective plan limit. Tenants over quota receive HTTP 402 until upgraded or given an override.'}
        </p>
        <p className="small text-muted mb-0">
          This changes behavior for every tenant immediately. The action is recorded
          in the platform audit log.
        </p>
      </AppModal>
    </div>
  );
}
