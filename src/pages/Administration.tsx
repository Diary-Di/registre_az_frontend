import { FormEvent, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useApi } from "../hooks";
import type {
  Autorisation,
  Blocage,
  Compte,
  Dossier,
  JournalEvent,
  Membre,
  PaginatedResponse,
} from "../types";
import { ErrorMsg, Icon, Loading } from "../ui";

export default function Administration() {
  const { hasRole } = useAuth();
  const [tab, setTab] = useState(
    hasRole("admin_technique") ? "comptes" : hasRole("conformite") ? "blocages" : hasRole("auditeur") ? "journal" : "acces",
  );
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [accountLevels, setAccountLevels] = useState<Record<number, number>>({});
  const [accountRoles, setAccountRoles] = useState<Record<number, string[]>>({});

  const canAccess = hasRole("chef_cellule", "directeur_service", "admin_technique");
  const canBlocks = hasRole("conformite");
  const canAudit = hasRole("auditeur", "conformite");
  const canAccounts = hasRole("admin_technique");

  const tabs = [
    canAccess ? { id: "acces", label: "Gestion des accès" } : null,
    canBlocks ? { id: "blocages", label: "Blocages" } : null,
    canAudit ? { id: "journal", label: "Journaux" } : null,
    canAccounts ? { id: "comptes", label: "Comptes" } : null,
  ].filter((item): item is { id: string; label: string } => item !== null);

  const { data: comptes, error: comptesError, loading: comptesLoading, reload: reloadComptes } =
    useApi<Compte[]>(canAccounts ? "/admin/comptes/" : null);

  const { data: autorisations, error: accessError, loading: accessLoading, reload: reloadAccess } =
    useApi<Autorisation[]>(canAccess ? "/acces/autorisations/" : null);
  const { data: membres } = useApi<Membre[]>(hasRole("chef_cellule") ? "/membres/" : null);
  const { data: dossiersPage } =
    useApi<PaginatedResponse<Dossier>>(canAccess || canBlocks ? "/dossiers/?limit=100" : null);
  const dossiers = dossiersPage?.results ?? [];

  const [accessForm, setAccessForm] = useState({
    utilisateur_id: "",
    dossier_id: "",
    approbateur_id: "",
    motif: "",
    expiration: "",
  });
  const demanderAcces = async (event: FormEvent) => {
    event.preventDefault();
    setErr(null); setBusy(true);
    try {
      await api("/acces/autorisations/", {
        method: "POST",
        json: {
          utilisateur_id: +accessForm.utilisateur_id,
          dossier_id: +accessForm.dossier_id,
          approbateur_id: +accessForm.approbateur_id,
          motif: accessForm.motif,
          expiration: new Date(accessForm.expiration).toISOString(),
        },
      });
      setAccessForm({ utilisateur_id: "", dossier_id: "", approbateur_id: "", motif: "", expiration: "" });
      reloadAccess();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const approuver = async (id: number) => {
    setErr(null); setBusy(true);
    try {
      await api(`/acces/autorisations/${id}/approuver/`, { method: "POST" });
      reloadAccess();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const appliquer = async (id: number) => {
    setErr(null); setBusy(true);
    try {
      await api(`/acces/autorisations/${id}/appliquer/`, { method: "POST" });
      reloadAccess();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const revoquer = async (id: number) => {
    setErr(null); setBusy(true);
    try {
      await api(`/acces/autorisations/${id}/`, { method: "DELETE" });
      reloadAccess();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const { data: blocages, error: blockError, loading: blockLoading, reload: reloadBlocks } =
    useApi<Blocage[]>(canBlocks ? "/admin/blocages/" : null);
  const [blockForm, setBlockForm] = useState({ dossier_id: "", type: "suspension", motif: "", fin: "" });
  const creerBlocage = async (event: FormEvent) => {
    event.preventDefault();
    setErr(null); setBusy(true);
    try {
      await api("/admin/blocages/", {
        method: "POST",
        json: {
          dossier_id: +blockForm.dossier_id,
          type: blockForm.type,
          motif: blockForm.motif,
          fin: blockForm.fin ? new Date(blockForm.fin).toISOString() : null,
        },
      });
      setBlockForm({ dossier_id: "", type: "suspension", motif: "", fin: "" });
      reloadBlocks();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const leverBlocage = async (id: number) => {
    setErr(null); setBusy(true);
    try {
      await api(`/admin/blocages/${id}/lever/`, { method: "PATCH" });
      reloadBlocks();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const [journalFilters, setJournalFilters] = useState({ acteur: "", action: "", resultat: "", debut: "", fin: "" });
  const [journal, setJournal] = useState<{ count: number; results: JournalEvent[] } | null>(null);
  const [offset, setOffset] = useState(0);
  const chargerJournal = async (start = offset) => {
    if (!canAudit) return;
    setErr(null); setBusy(true);
    const params = new URLSearchParams({ limit: "25", offset: String(start) });
    for (const [key, value] of Object.entries(journalFilters)) if (value) params.set(key, value);
    try {
      setJournal(await api<{ count: number; results: JournalEvent[] }>(`/audit/journal/?${params}`));
      setOffset(start);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page-stack">
      <div className="page-intro">
        <span className="eyebrow">ADMINISTRATION · CONTRÔLE</span>
        <h2>Gestion sécurisée</h2>
        <p>Les fonctions visibles sont limitées aux rôles autorisés.</p>
      </div>
      <div className="review-actions">
        {tabs.map((item) => (
          <button key={item.id} type="button"
            className={`button ${tab === item.id ? "button-primary" : "button-secondary"}`}
            onClick={() => setTab(item.id)}>{item.label}</button>
        ))}
      </div>
      <ErrorMsg msg={err} />

      {tab === "acces" && <div className="page-stack">
        {hasRole("chef_cellule") && <form onSubmit={demanderAcces} className="form-panel">
          <h3>Demander une autorisation nominative</h3>
          <div className="form-fields">
            <div><label className="label">Utilisateur bénéficiaire</label>
              <select className="input" required value={accessForm.utilisateur_id} onChange={(e) => setAccessForm({ ...accessForm, utilisateur_id: e.target.value })}>
                <option value="">Sélectionner</option>{membres?.map((m) => <option key={m.id} value={m.id}>{m.identifiant}</option>)}
              </select></div>
            <div><label className="label">Dossier</label>
              <select className="input" required value={accessForm.dossier_id} onChange={(e) => setAccessForm({ ...accessForm, dossier_id: e.target.value })}>
                <option value="">Sélectionner</option>{dossiers.map((d) => <option key={d.id} value={d.id}>{d.titre}</option>)}
              </select></div>
            <div><label className="label">Identifiant numérique de l’approbateur Directeur</label>
              <input className="input" required inputMode="numeric" value={accessForm.approbateur_id} onChange={(e) => setAccessForm({ ...accessForm, approbateur_id: e.target.value })} /></div>
            <div><label className="label">Motif</label><textarea className="input" required rows={3} value={accessForm.motif} onChange={(e) => setAccessForm({ ...accessForm, motif: e.target.value })} /></div>
            <div><label className="label">Expiration</label><input className="input" required type="datetime-local" value={accessForm.expiration} onChange={(e) => setAccessForm({ ...accessForm, expiration: e.target.value })} /></div>
          </div>
          <div className="form-actions"><button className="button button-primary" disabled={busy}>{busy ? "Envoi…" : "Envoyer la demande"}</button></div>
        </form>}
        {accessLoading && <Loading />}
        <ErrorMsg msg={accessError} />
        {!accessLoading && autorisations?.map((item) => (
          <article key={item.id} className="review-card">
            <div className="review-heading"><div><strong>{item.utilisateur}</strong><span className="result-dossier">{item.dossier}</span></div>
              <span className={item.active ? "status-active" : "status-inactive"}>{item.active ? "Actif" : "Expiré / révoqué"}</span></div>
            <p className="review-summary">{item.motif}</p>
            <p className="source-meta">Expiration : {new Date(item.expiration).toLocaleString("fr-FR")}</p>
            <div className="review-actions">
              {hasRole("directeur_service") && item.active && <button className="button button-primary" disabled={busy} onClick={() => approuver(item.id)}>Approuver</button>}
              {hasRole("admin_technique") && item.active && <button className="button button-primary" disabled={busy} onClick={() => appliquer(item.id)}>Appliquer</button>}
              {hasRole("admin_technique") && item.active && <button className="button button-secondary button-danger" disabled={busy} onClick={() => revoquer(item.id)}>Révoquer</button>}
            </div>
          </article>
        ))}
      </div>}

      {tab === "blocages" && <div className="page-stack">
        <form onSubmit={creerBlocage} className="form-panel">
          <h3>Créer un blocage</h3>
          <div className="form-fields">
            <div><label className="label">Dossier</label><select className="input" required value={blockForm.dossier_id} onChange={(e) => setBlockForm({ ...blockForm, dossier_id: e.target.value })}>
              <option value="">Sélectionner</option>{dossiers.map((d) => <option key={d.id} value={d.id}>{d.titre}</option>)}</select></div>
            <div><label className="label">Type</label><select className="input" value={blockForm.type} onChange={(e) => setBlockForm({ ...blockForm, type: e.target.value })}>
              <option value="suspension">Suspension</option><option value="gel litige">Gel pour litige</option></select></div>
            <div><label className="label">Motif</label><textarea className="input" required rows={3} value={blockForm.motif} onChange={(e) => setBlockForm({ ...blockForm, motif: e.target.value })} /></div>
            <div><label className="label">Fin facultative</label><input className="input" type="datetime-local" value={blockForm.fin} onChange={(e) => setBlockForm({ ...blockForm, fin: e.target.value })} /></div>
          </div>
          <div className="form-actions"><button className="button button-primary" disabled={busy}>{busy ? "Création…" : "Créer le blocage"}</button></div>
        </form>
        {blockLoading && <Loading />}
        <ErrorMsg msg={blockError} />
        {blocages?.map((item) => (
          <article key={item.id} className="review-card">
            <div className="review-heading"><div><strong>{item.dossier}</strong><span className="result-dossier">{item.type}</span></div>
              <span className={item.actif ? "status-inactive" : "status-active"}>{item.actif ? "Actif" : "Clos"}</span></div>
            <p className="review-summary">{item.motif}</p>
            <p className="source-meta">Décideur : {item.decideur} · Début : {new Date(item.debut).toLocaleString("fr-FR")}</p>
            {item.actif && <div className="review-actions"><button className="button button-secondary" disabled={busy} onClick={() => leverBlocage(item.id)}>Lever le blocage</button></div>}
          </article>
        ))}
      </div>}

      {tab === "comptes" && <div className="page-stack">
        {comptesLoading && <Loading />}
        <ErrorMsg msg={comptesError} />
        {comptes?.map((compte) => (
          <article key={compte.id} className="review-card">
            <div className="review-heading"><div><strong>{compte.identifiant}</strong><span className="result-dossier">{compte.roles.join(", ") || "Sans rôle"}</span></div>
              <span className={compte.statut === "actif" ? "status-active" : "status-inactive"}>{compte.statut}</span></div>
            <p className="review-summary">Habilitation : {compte.niveau_max ?? "non définie"} · MFA : {compte.mfa_actif ? "actif" : "désactivé"}</p>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <select className="input" aria-label={`Habilitation de ${compte.identifiant}`}
                value={accountLevels[compte.id] ?? compte.niveau_max ?? 0}
                onChange={(e) => setAccountLevels({ ...accountLevels, [compte.id]: +e.target.value })}>
                {[0,1,2,3,4].map((niveau) => <option key={niveau} value={niveau}>Niveau {niveau}</option>)}
              </select>
              <button className="button button-secondary" disabled={busy} onClick={async () => {
                setBusy(true); setErr(null);
                try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, niveau_max: accountLevels[compte.id] ?? compte.niveau_max ?? 0 } }); reloadComptes(); }
                catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
              }}>Appliquer l’habilitation</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <select className="input" multiple aria-label={`Rôles de ${compte.identifiant}`}
                value={accountRoles[compte.id] ?? compte.roles}
                onChange={(e) => setAccountRoles({ ...accountRoles, [compte.id]: Array.from(e.target.selectedOptions, (option) => option.value) })}>
                {["analyste","chef_cellule","directeur_service","conformite","admin_technique","auditeur"].map((role) =>
                  <option key={role} value={role}>{role}</option>)}
              </select>
              <button className="button button-secondary" disabled={busy} onClick={async () => {
                setBusy(true); setErr(null);
                try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, roles: accountRoles[compte.id] ?? compte.roles } }); reloadComptes(); }
                catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
              }}>Appliquer les rôles</button>
            </div>
            <div className="review-actions">
              {compte.statut !== "actif" && <button className="button button-primary" disabled={busy} onClick={async () => {
                setBusy(true); setErr(null);
                try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, statut: "actif" } }); reloadComptes(); }
                catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
              }}>Activer</button>}
              {compte.statut === "actif" && <button className="button button-secondary" disabled={busy} onClick={async () => {
                setBusy(true); setErr(null);
                try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, statut: "suspendu" } }); reloadComptes(); }
                catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
              }}>Suspendre</button>}
              {compte.statut !== "clos" && <button className="button button-secondary button-danger" disabled={busy} onClick={async () => {
                setBusy(true); setErr(null);
                try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, statut: "clos" } }); reloadComptes(); }
                catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
              }}>Clore</button>}
            </div>
          </article>
        ))}
      </div>}

      {tab === "journal" && <div className="page-stack">
        <form className="form-panel" onSubmit={(event) => { event.preventDefault(); void chargerJournal(0); }}>
          <h3>Filtrer le journal</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="input" placeholder="Identifiant acteur" value={journalFilters.acteur} onChange={(e) => setJournalFilters({ ...journalFilters, acteur: e.target.value })} />
            <input className="input" placeholder="Action" value={journalFilters.action} onChange={(e) => setJournalFilters({ ...journalFilters, action: e.target.value })} />
            <select className="input" value={journalFilters.resultat} onChange={(e) => setJournalFilters({ ...journalFilters, resultat: e.target.value })}><option value="">Tous les résultats</option><option value="autorisé">Autorisé</option><option value="refusé">Refusé</option></select>
            <input className="input" type="date" value={journalFilters.debut} onChange={(e) => setJournalFilters({ ...journalFilters, debut: e.target.value })} />
          </div>
          <div className="form-actions"><button className="button button-primary" disabled={busy}>{busy ? "Chargement…" : "Afficher"}</button></div>
        </form>
        {journal && <div className="page-stack">
          <div className="results-heading"><h3>Événements</h3><span>{journal.count}</span></div>
          {journal.results.map((item) => (
            <article key={item.id} className={item.resultat === "refusé" ? "review-card journal-alert" : "review-card"}>
              <div className="review-heading"><div><strong>{item.action}</strong><span className="result-dossier">{item.type_objet} #{item.objet_id ?? "—"}</span></div>
                <span>{new Date(item.horodatage).toLocaleString("fr-FR")}</span></div>
              <p className="review-summary">{item.acteur ?? "Anonyme"} · {item.resultat}</p>
              {item.contexte && <details><summary>Voir le contexte JSON</summary><pre>{JSON.stringify(item.contexte, null, 2)}</pre></details>}
            </article>
          ))}
          {journal.count > 25 && <div className="form-actions form-actions-between">
            <button className="button button-secondary" disabled={busy || offset === 0} onClick={() => void chargerJournal(Math.max(0, offset - 25))}>Précédent</button>
            <button className="button button-secondary" disabled={busy || offset + 25 >= journal.count} onClick={() => void chargerJournal(offset + 25)}>Suivant</button>
          </div>}
        </div>}
      </div>}
    </section>
  );
}
