import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, Route, Routes, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import { useApi } from "./hooks";
import type { PaginatedResponse, Renseignement } from "./types";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import { CaseForm, EntryForm } from "./pages/Forms";
import Validation from "./pages/Validation";
import Search from "./pages/Search";
import EntryDetail from "./pages/EntryDetail";
import Administration from "./pages/Administration";
import Openings from "./pages/Openings";
import CelluleControls from "./pages/CelluleControls";
import { Icon } from "./ui";
import MfaDialog from "./MfaDialog";

const navigation = [
  { to: "/", label: "Vue d’ensemble", icon: "grid", end: true },
  { to: "/saisie", label: "Saisie", icon: "plus" },
  { to: "/recherche", label: "Recherche", icon: "search" },
];

function Layout() {
  const { user, logout, hasRole } = useAuth();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mfaDialogOpen, setMfaDialogOpen] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const canReview = hasRole("chef_cellule", "directeur_service");
  const isCellLead = hasRole("chef_cellule");
  const isAccessRequestOnly = isCellLead && !hasRole("conformite", "securite", "admin_technique", "auditeur");
  const canOpen = hasRole("analyste", "chef_cellule", "directeur_service", "conformite");
  const canAdmin = hasRole("chef_cellule", "directeur_service", "conformite", "securite", "admin_technique", "auditeur");
  const isAdminAccount = hasRole("admin_technique");
  const isAuditorOnly = user?.roles.length === 1 && user.roles[0] === "auditeur";
  const { data: pendingPage, reload: reloadPending } =
    useApi<PaginatedResponse<Renseignement>>(canReview ? "/renseignements/a-valider/?limit=1" : null);
  useEffect(() => {
    window.addEventListener("az:refresh-pending", reloadPending);
    return () => window.removeEventListener("az:refresh-pending", reloadPending);
  }, [reloadPending]);
  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
        accountMenuRef.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);
  const isValidation = location.pathname.startsWith("/validation");
  const isCases = location.pathname === "/dossiers/nouveau";
  const isAdministration = location.pathname.startsWith("/administration");
  const isCellControls = location.pathname.startsWith("/controle-cellule");
  const isOpening = location.pathname.startsWith("/ouverture");
  const title = isValidation ? "Validation"
    : isCellControls ? "Contrôles · Chef de cellule"
    : location.pathname === "/ouverture/controle-metier" ? "1er contrôle · Justification du besoin"
      : location.pathname === "/ouverture/visa-conformite" ? "2e contrôle · Visa conformité"
        : isOpening ? "Demandes d’ouverture"
          : isCases ? "Nouveau dossier"
            : isAdministration ? isAccessRequestOnly ? "Demande d’accès" : "Administration · audit"
              : location.pathname.startsWith("/renseignements/") ? "Détail du renseignement"
                : location.pathname.startsWith("/recherche") ? "Recherche"
                  : location.pathname.startsWith("/saisie") ? "Saisie" : "Vue d’ensemble";
  const items = isAdminAccount || isAuditorOnly
    ? []
    : canReview && !isCellLead
      ? [...navigation, { to: "/validation", label: "Validation", icon: "check", end: false }]
      : navigation;
  const openingItems = canOpen ? [...items, {
    to: "/ouverture",
    label: "Demandes d’ouverture",
    icon: "folder",
    end: true,
  }] : items;
  const openingReviewItems = [
    ...(isCellLead ? [{
      to: "/controle-cellule",
      label: "Contrôles",
      icon: "check",
      end: false,
    }] : []),
    ...(hasRole("conformite") ? [{
      to: "/ouverture/visa-conformite",
      label: "2e contrôle · Conformité",
      icon: "shield",
      end: true,
    }] : []),
  ];
  const adminItems = canAdmin ? [{
    to: "/administration",
    label: isAuditorOnly ? "Administration · Audit" : isAccessRequestOnly ? "Demande d’accès" : "Administration",
    icon: "shield",
    end: false,
  }] : [];
  const roleItems = isAdminAccount || isAuditorOnly
    ? adminItems
    : [...openingItems, ...openingReviewItems, ...adminItems];
  const closeMfaDialog = () => {
    setMfaDialogOpen(false);
    requestAnimationFrame(() => {
      accountMenuRef.current?.querySelector<HTMLButtonElement>(".account-avatar-trigger")?.focus();
    });
  };

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-header">
          <button
            type="button"
            className="brand"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            aria-label={sidebarCollapsed ? "Développer le menu Registre AZ" : "Réduire le menu Registre AZ"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="primary-navigation"
            title={sidebarCollapsed ? "Développer le menu" : "Réduire le menu"}
          >
            <span className="brand-mark"><Icon name="shield" size={22} /></span>
            <span className="brand-copy"><strong>Registre AZ</strong><small>Gestion sécurisée</small></span>
          </button>
        </div>
        <div className="nav-caption">ESPACE DE TRAVAIL</div>
        <nav className="side-nav" id="primary-navigation" aria-label="Navigation principale">
          {roleItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} aria-label={item.label} title={item.label} className={({ isActive }) => `nav-item ${isActive ? "nav-item-active" : ""}`}>
              <Icon name={item.icon} size={19} /><span className="nav-label">{item.label}</span>
              {(item.to === "/validation" || item.to === "/controle-cellule") && (pendingPage?.count ?? 0) > 0 && (
                <span className="nav-dot" aria-label={`${pendingPage?.count} éléments à valider`}>
                  {pendingPage?.count}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="security-card"><Icon name="shield" size={18} /><div className="security-copy"><strong>Accès protégé</strong><span>Habilitation active</span></div></div>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title"><span className="eyebrow">REGISTRE DE RENSEIGNEMENT</span><h1>{title}</h1></div>
          <div className="topbar-actions">
            <div className="topbar-status"><span className="online-dot" /> Session sécurisée</div>
            <div className="account-menu" ref={accountMenuRef}>
              <button
                type="button"
                className="avatar account-avatar-trigger"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-label={`Ouvrir le compte${user?.identifiant ? ` de ${user.identifiant}` : ""}`}
                aria-haspopup="dialog"
                aria-expanded={accountMenuOpen}
                aria-controls="account-popover"
                title="Compte utilisateur"
              >
                {user?.identifiant.slice(0, 1).toUpperCase()}
              </button>
              {accountMenuOpen && (
                <div className="account-popover" id="account-popover" role="dialog" aria-label="Compte utilisateur">
                  <div className="account-popover-details">
                    <strong>{user?.identifiant}</strong>
                    <span>{user?.niveau_max == null ? "Habilitation non définie" : `Niveau ${user.niveau_max}`}</span>
                  </div>
                  {!isAuditorOnly && <button
                    type="button"
                    className="account-mfa-button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      setMfaDialogOpen(true);
                    }}
                  >
                    <Icon name="shield" size={17} />
                    <span className="account-mfa-copy">
                      <strong>Authentification multifacteur</strong>
                      <small>{user?.mfa_actif || mfaEnabled ? "Activée" : "Non activée"}</small>
                    </span>
                  </button>}
                  <button
                    type="button"
                    className="account-logout-button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      void logout();
                    }}
                  >
                    <Icon name="logout" size={17} /> Déconnexion
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="main-content"><Outlet /></main>
        <footer className="app-footer"><span>Registre AZ</span><span>Les accès et consultations sont journalisés.</span></footer>
      </div>
      {mfaDialogOpen && !isAuditorOnly && (
        <MfaDialog
          active={Boolean(user?.mfa_actif || mfaEnabled)}
          onClose={closeMfaDialog}
          onEnabled={() => setMfaEnabled(true)}
        />
      )}
      <nav className="mobile-nav" aria-label="Navigation mobile">
        {roleItems.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `mobile-nav-item ${isActive ? "mobile-nav-active" : ""}`}>
            <Icon name={item.icon} size={20} /><span>{item.label}</span>
          </NavLink>
        ))}
        <button type="button" className="mobile-nav-item" onClick={() => void logout()}><Icon name="logout" size={20} /><span>Sortir</span></button>
      </nav>
    </div>
  );
}

function Protected() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="loading-screen"><span className="loading-mark"><Icon name="shield" size={24} /></span><p>Vérification de votre session…</p></div>;
  return user ? <Layout /> : <Navigate to="/connexion" replace />;
}

function BusinessAccess() {
  const { user } = useAuth();
  const isAuditorOnly = user?.roles.length === 1 && user.roles[0] === "auditeur";
  return isAuditorOnly ? <Navigate to="/administration" replace /> : <Outlet />;
}

function Home() {
  const { hasRole } = useAuth();
  return hasRole("admin_technique") ? <Navigate to="/administration" replace /> : <Dashboard />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      <Route element={<Protected />}>
        <Route element={<BusinessAccess />}>
          <Route path="/" element={<Home />} />
          <Route path="/dossiers/nouveau" element={<CaseForm />} />
          <Route path="/ouverture" element={<Openings />} />
          <Route path="/ouverture/controle-metier" element={<Openings />} />
          <Route path="/ouverture/visa-conformite" element={<Openings />} />
          <Route path="/controle-cellule" element={<CelluleControls />} />
          <Route path="/saisie" element={<EntryForm />} />
          <Route path="/validation" element={<Validation />} />
          <Route path="/recherche" element={<Search />} />
          <Route path="/renseignements/:id" element={<EntryDetail />} />
        </Route>
        <Route path="/administration" element={<Administration />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
