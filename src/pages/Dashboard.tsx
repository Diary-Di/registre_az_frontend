import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { useApi } from "../hooks";
import type { Dossier } from "../types";
import { ErrorMsg, Icon, Loading, NiveauBadge, StatutBadge } from "../ui";

export default function Dashboard() {
  const { user, hasRole } = useAuth();
  const { data, error, loading } = useApi<Dossier[]>("/dossiers/");
  const dossiers = data ?? [];

  return (
    <section className="page-stack">
      <div className="welcome-panel">
        <div className="welcome-copy">
          <span className="eyebrow">ESPACE DE TRAVAIL</span>
          <h1>Bonjour, {user?.identifiant}</h1>
          <p>Retrouvez vos dossiers et poursuivez votre travail en toute sécurité.</p>
        </div>
        {hasRole("chef_cellule", "directeur_service") && (
          <Link to="/dossiers/nouveau" className="button button-light">
            <Icon name="plus" size={18} />
            Ouvrir un dossier
          </Link>
        )}
        <div className="welcome-orbit" aria-hidden="true" />
      </div>

      <div className="stat-grid" aria-label="Résumé de l'activité">
        <article className="stat-card">
          <span className="stat-icon stat-icon-blue"><Icon name="folder" /></span>
          <div><p className="stat-label">Dossiers accessibles</p><p className="stat-value">{loading ? "—" : dossiers.length}</p></div>
        </article>
        <article className="stat-card">
          <span className="stat-icon stat-icon-violet"><Icon name="file" /></span>
          <div><p className="stat-label">En cours</p><p className="stat-value">{loading ? "—" : dossiers.filter((d) => d.statut.toLowerCase() === "actif").length}</p></div>
        </article>
        <article className="stat-card">
          <span className="stat-icon stat-icon-green"><Icon name="shield" /></span>
          <div><p className="stat-label">Votre habilitation</p><p className="stat-value stat-value-small">{user?.niveau_max == null ? "—" : `N${user.niveau_max}`}</p></div>
        </article>
      </div>

      <div className="section-heading">
        <div>
          <span className="eyebrow">VOTRE PÉRIMÈTRE</span>
          <h2>Mes dossiers</h2>
        </div>
        <span className="section-count">{loading ? "…" : `${dossiers.length} dossier${dossiers.length > 1 ? "s" : ""}`}</span>
      </div>

      {loading && <Loading />}
      <ErrorMsg msg={error} />
      {!loading && !error && dossiers.length === 0 && (
        <div className="empty-state">
          <span className="empty-icon"><Icon name="folder" size={25} /></span>
          <h3>Aucun dossier accessible</h3>
          <p>Les dossiers auxquels vous êtes affecté apparaîtront ici.</p>
        </div>
      )}
      <div className="case-grid">
        {dossiers.map((d) => (
          <article key={d.id} className="case-card">
            <div className="case-card-top">
              <span className="case-card-icon"><Icon name="folder" size={19} /></span>
              <NiveauBadge n={d.niveau} />
            </div>
            <h3>{d.titre}</h3>
            <p className="case-description">{d.finalite}</p>
            <div className="case-meta">
              <StatutBadge s={d.statut.toLowerCase()} />
              {d.echeance && <span>Échéance · {d.echeance}</span>}
            </div>
            <Link className="case-link" to={`/saisie?dossier=${d.id}`}>
              Saisir un renseignement <Icon name="arrow" size={16} />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
