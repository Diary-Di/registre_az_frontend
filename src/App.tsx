import { useEffect } from "react";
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
import { Icon } from "./ui";

const navigation = [
  { to: "/", label: "Vue d’ensemble", icon: "grid", end: true },
  { to: "/saisie", label: "Saisie", icon: "plus" },
  { to: "/recherche", label: "Recherche", icon: "search" },
];

function Layout() {
  const { user, logout, hasRole } = useAuth();
  const location = useLocation();
  const canReview = hasRole("chef_cellule", "directeur_service");
  const canAdmin = hasRole("chef_cellule", "directeur_service", "conformite", "admin_technique", "auditeur");
  const { data: pendingPage, reload: reloadPending } =
    useApi<PaginatedResponse<Renseignement>>(canReview ? "/renseignements/a-valider/?limit=1" : null);
  useEffect(() => {
    window.addEventListener("az:refresh-pending", reloadPending);
    return () => window.removeEventListener("az:refresh-pending", reloadPending);
  }, [reloadPending]);
  const isValidation = location.pathname.startsWith("/validation");
  const isCases = location.pathname === "/dossiers/nouveau";
  const isAdministration = location.pathname.startsWith("/administration");
  const title = isValidation ? "Validation" : isCases ? "Nouveau dossier" : isAdministration ? "Administration · audit" : location.pathname.startsWith("/renseignements/") ? "Détail du renseignement" : location.pathname.startsWith("/recherche") ? "Recherche" : location.pathname.startsWith("/saisie") ? "Saisie" : "Vue d’ensemble";
  const items = canReview
    ? [...navigation, { to: "/validation", label: "Validation", icon: "check", end: false }]
    : navigation;
  const roleItems = canAdmin
    ? [...items, { to: "/administration", label: "Administration", icon: "shield", end: false }]
    : items;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <span className="brand-mark"><Icon name="shield" size={22} /></span>
          <span><strong>Registre AZ</strong><small>Gestion sécurisée</small></span>
        </NavLink>
        <div className="nav-caption">ESPACE DE TRAVAIL</div>
        <nav className="side-nav" aria-label="Navigation principale">
          {roleItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-item ${isActive ? "nav-item-active" : ""}`}>
              <Icon name={item.icon} size={19} /><span>{item.label}</span>
              {item.to === "/validation" && (pendingPage?.count ?? 0) > 0 && (
                <span className="nav-dot" aria-label={`${pendingPage?.count} éléments à valider`}>
                  {pendingPage?.count}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="security-card"><Icon name="shield" size={18} /><div><strong>Accès protégé</strong><span>Habilitation active</span></div></div>
          <div className="account-row">
            <span className="avatar">{user?.identifiant.slice(0, 1).toUpperCase()}</span>
            <div className="account-copy"><strong>{user?.identifiant}</strong><span>{user?.niveau_max == null ? "Habilitation non définie" : `Niveau ${user.niveau_max}`}</span></div>
            <button type="button" className="icon-button logout-button" onClick={() => void logout()} aria-label="Se déconnecter" title="Se déconnecter"><Icon name="logout" size={18} /></button>
          </div>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title"><span className="eyebrow">REGISTRE DE RENSEIGNEMENT</span><h1>{title}</h1></div>
          <div className="topbar-status"><span className="online-dot" /> Session sécurisée</div>
        </header>
        <main className="main-content"><Outlet /></main>
        <footer className="app-footer"><span>Registre AZ</span><span>Les accès et consultations sont journalisés.</span></footer>
      </div>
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

export default function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      <Route element={<Protected />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/dossiers/nouveau" element={<CaseForm />} />
        <Route path="/saisie" element={<EntryForm />} />
        <Route path="/validation" element={<Validation />} />
        <Route path="/recherche" element={<Search />} />
        <Route path="/renseignements/:id" element={<EntryDetail />} />
        <Route path="/administration" element={<Administration />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
