import { FormEvent, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useApi } from "../hooks";
import type {
  Autorisation,
  Blocage,
  Compte,
  ConservationDossier,
  Dossier,
  JournalEvent,
  Membre,
  Niveau,
  PaginatedResponse,
} from "../types";
import { ErrorMsg, Icon, Loading, NiveauBadge } from "../ui";

const accountRoleOptions = [
  "analyste",
  "chef_cellule",
  "directeur_service",
  "conformite",
  "securite",
  "admin_technique",
  "auditeur",
];

export default function Administration() {
  const { hasRole, user } = useAuth();
  const [tab, setTab] = useState(
    hasRole("admin_technique") ? "comptes" : hasRole("conformite", "securite") ? "blocages" : hasRole("auditeur") ? "journal" : "acces",
  );
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Compte | null>(null);
  const [accountEditLevel, setAccountEditLevel] = useState<Niveau>(0);
  const [accountEditRoles, setAccountEditRoles] = useState<string[]>([]);
  const [accountEditError, setAccountEditError] = useState<string | null>(null);
  const accountLevelRef = useRef<HTMLSelectElement>(null);

  const canAccess = hasRole("chef_cellule", "directeur_service", "admin_technique");
  const canBlocks = hasRole("conformite", "securite");
  const canRetention = hasRole("conformite");
  const canAudit = hasRole("auditeur", "conformite", "admin_technique");
  const canAccounts = hasRole("admin_technique");

  const tabs = [
    canAccounts ? { id: "comptes", label: "Comptes" } : null,
    canAccess ? { id: "acces", label: "Gestion des accès" } : null,
    canAudit ? { id: "journal", label: "Journaux" } : null,
    canBlocks ? { id: "blocages", label: "Blocages" } : null,
    canRetention ? { id: "conservation", label: "Conservation" } : null,
  ].filter((item): item is { id: string; label: string } => item !== null);
  const accessRequestOnly = hasRole("chef_cellule")
    && tabs.length === 1
    && tabs[0].id === "acces";

  const { data: comptes, error: comptesError, loading: comptesLoading, reload: reloadComptes } =
    useApi<Compte[]>(canAccounts ? "/admin/comptes/" : null);

  useEffect(() => {
    if (editingAccount) accountLevelRef.current?.focus();
  }, [editingAccount]);

  useEffect(() => {
    if (!editingAccount) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) setEditingAccount(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [editingAccount, busy]);

  const editAccount = (compte: Compte) => {
    setAccountEditError(null);
    setAccountEditLevel(compte.niveau_max ?? 0);
    setAccountEditRoles(compte.roles);
    setEditingAccount(compte);
  };
  const enregistrerCompte = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingAccount) return;
    setBusy(true);
    setAccountEditError(null);
    try {
      await api("/admin/comptes/", {
        method: "PATCH",
        json: {
          utilisateur_id: editingAccount.id,
          niveau_max: accountEditLevel,
          roles: accountEditRoles,
        },
      });
      setEditingAccount(null);
      reloadComptes();
    } catch (error) {
      setAccountEditError(error instanceof Error ? error.message : "Une erreur inattendue est survenue.");
    } finally {
      setBusy(false);
    }
  };

  const { data: autorisations, error: accessError, loading: accessLoading, reload: reloadAccess } =
    useApi<Autorisation[]>(canAccess ? "/acces/autorisations/" : null);
  const { data: membres } = useApi<Membre[]>(hasRole("chef_cellule") ? "/membres/" : null);
  const { data: approbateurs } = useApi<Membre[]>(
    hasRole("chef_cellule") ? "/acces/approbateurs/" : null,
  );
  const { data: dossiersData } =
    useApi<PaginatedResponse<Dossier> | Dossier[]>(
      canBlocks
        ? "/admin/dossiers/"
        : hasRole("chef_cellule")
          ? "/dossiers/?limit=100"
          : null,
    );
  const dossiers = Array.isArray(dossiersData)
    ? dossiersData
    : dossiersData?.results ?? [];
  const [decisionReasons, setDecisionReasons] = useState<Record<number, string>>({});

  const [accessForm, setAccessForm] = useState({
    utilisateur_id: "",
    dossier_id: "",
    approbateur_id: "",
    fonction: "",
    niveau_requis: "0",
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
          fonction: accessForm.fonction,
          niveau_requis: +accessForm.niveau_requis,
          motif: accessForm.motif,
          expiration: new Date(accessForm.expiration).toISOString(),
        },
      });
      setAccessForm({ utilisateur_id: "", dossier_id: "", approbateur_id: "", fonction: "", niveau_requis: "0", motif: "", expiration: "" });
      reloadAccess();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const approuver = async (id: number, decision: "accordee" | "refusee") => {
    setErr(null); setBusy(true);
    try {
      await api(`/acces/autorisations/${id}/approuver/`, {
        method: "POST",
        json: { decision, motif: decisionReasons[id] ?? "" },
      });
      setDecisionReasons((previous) => ({ ...previous, [id]: "" }));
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
  const { data: conservation, error: conservationError, loading: conservationLoading, reload: reloadConservation } =
    useApi<ConservationDossier[]>(canRetention ? "/admin/conservation/" : null);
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
  const [journalContext, setJournalContext] = useState<JournalEvent | null>(null);
  const [offset, setOffset] = useState(0);
  const journalFilterTimer = useRef<number | null>(null);
  const journalLoaded = useRef(false);
  const journalContextTriggerRef = useRef<HTMLButtonElement | null>(null);
  const journalContextCloseRef = useRef<HTMLButtonElement | null>(null);
  const chargerJournal = async (start = offset) => {
    if (!canAudit) return;
    if (journalFilterTimer.current !== null) {
      window.clearTimeout(journalFilterTimer.current);
      journalFilterTimer.current = null;
    }
    setErr(null); setBusy(true);
    const params = new URLSearchParams({ limit: "25", offset: String(start) });
    for (const [key, value] of Object.entries(journalFilters)) if (value) params.set(key, value);
    try {
      setJournal(await api<{ count: number; results: JournalEvent[] }>(`/audit/journal/?${params}`));
      journalLoaded.current = true;
      setOffset(start);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const fermerContexteJournal = () => {
    setJournalContext(null);
    requestAnimationFrame(() => journalContextTriggerRef.current?.focus());
  };
  useEffect(() => {
    if (!journalContext) return;
    journalContextCloseRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") fermerContexteJournal();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [journalContext]);
  useEffect(() => {
    const hasFilters = Object.values(journalFilters).some(Boolean);
    if (tab !== "journal" || (!journalLoaded.current && !hasFilters)) return;

    journalFilterTimer.current = window.setTimeout(() => {
      journalFilterTimer.current = null;
      void chargerJournal(0);
    }, 300);
    return () => {
      if (journalFilterTimer.current !== null) {
        window.clearTimeout(journalFilterTimer.current);
        journalFilterTimer.current = null;
      }
    };
  }, [journalFilters, tab]);

  return (
    <section className="page-stack">
      {!accessRequestOnly && <div className="review-actions">
        {tabs.map((item) => (
          <button key={item.id} type="button"
            className={`button ${tab === item.id ? "button-primary" : "button-secondary"}`}
            onClick={() => setTab(item.id)}>{item.label}</button>
        ))}
      </div>}
      <ErrorMsg msg={err} />

      {tab === "acces" && <div className="page-stack">
        {hasRole("chef_cellule") && <form onSubmit={demanderAcces} className="form-panel access-request-form">
          <h3>Demander une autorisation nominative</h3>
          <div className="form-fields">
            <div><label className="label">Utilisateur bénéficiaire</label>
              <select className="input" required value={accessForm.utilisateur_id} onChange={(e) => setAccessForm({ ...accessForm, utilisateur_id: e.target.value })}>
                <option value="">Sélectionner</option>{membres?.map((m) => <option key={m.id} value={m.id}>{m.identifiant}</option>)}
              </select></div>
            <div><label className="label">Dossier</label>
              <select className="input" required value={accessForm.dossier_id} onChange={(e) => {
                const dossierId = e.target.value;
                const dossier = dossiers.find((item) => item.id === +dossierId);
                setAccessForm({ ...accessForm, dossier_id: dossierId, niveau_requis: String(dossier?.niveau ?? 0) });
              }}>
                <option value="">Sélectionner</option>{dossiers.map((d) => <option key={d.id} value={d.id}>{d.titre}</option>)}
              </select></div>
            <div><label className="label">Directeur approbateur</label>
              <select className="input" required value={accessForm.approbateur_id} onChange={(e) => setAccessForm({ ...accessForm, approbateur_id: e.target.value })}>
                <option value="">Sélectionner un Directeur</option>
                {approbateurs?.map((approbateur) => <option key={approbateur.id} value={approbateur.id}>{approbateur.identifiant}</option>)}
              </select></div>
            <div><label className="label">Fonction dans le dossier</label>
              <input className="input" required maxLength={200} value={accessForm.fonction} onChange={(e) => setAccessForm({ ...accessForm, fonction: e.target.value })} /></div>
            <div><label className="label">Niveau requis</label>
              <select className="input" required value={accessForm.niveau_requis} onChange={(e) => setAccessForm({ ...accessForm, niveau_requis: e.target.value })}>
                {[0, 1, 2, 3, 4].filter((level) => level >= (dossiers.find((item) => item.id === +accessForm.dossier_id)?.niveau ?? 0))
                  .map((level) => <option key={level} value={level}>Niveau {level}</option>)}
              </select></div>
            <div><label className="label">Motif</label><textarea className="input" required rows={3} value={accessForm.motif} onChange={(e) => setAccessForm({ ...accessForm, motif: e.target.value })} /></div>
            <div><label className="label">Expiration</label><input className="input" required type="datetime-local" value={accessForm.expiration} onChange={(e) => setAccessForm({ ...accessForm, expiration: e.target.value })} /></div>
          </div>
          <div className="form-actions"><button className="button button-primary" disabled={busy}>
            {busy ? "Envoi…" : <><Icon name="send" size={16} /> Envoyer la demande</>}
          </button></div>
        </form>}
        {accessLoading && <Loading />}
        <ErrorMsg msg={accessError} />
        <div className="access-grid">
          {!accessLoading && autorisations?.map((item) => (
            <article key={item.id} className="review-card">
              <div className="review-heading"><div><strong>{item.utilisateur}</strong><span className="result-dossier">{item.dossier}</span></div>
                <span className={item.active ? "status-active" : "status-inactive"}>{item.active ? "Actif" : "Expiré / révoqué"}</span></div>
              <p className="review-summary">{item.motif}</p>
              <p className="source-meta">Fonction : {item.fonction} · Niveau requis : {item.niveau_requis} · Expiration : {new Date(item.expiration).toLocaleString("fr-FR")}</p>
              {item.motif_decision && <p className="security-note">Motif de décision : {item.motif_decision}</p>}
              <div className="review-actions">
                <span className={item.statut === "appliquee" ? "status-active" : "status-inactive"}>{item.statut.replace(/_/g, " ")}</span>
                {hasRole("admin_technique") && item.statut === "approuvee" && item.active && <button className="button button-primary" disabled={busy} onClick={() => appliquer(item.id)}><Icon name="check" size={16} /> Appliquer</button>}
                {hasRole("directeur_service") && item.statut === "en_attente" && item.active && item.approbateur_id === user?.id && item.demandeur_id !== user.id && <>
                  <label className="label access-decision-label" htmlFor={`access-decision-${item.id}`}>Motif de décision obligatoire</label>
                  <textarea id={`access-decision-${item.id}`} className="input" rows={2} value={decisionReasons[item.id] ?? ""}
                    onChange={(event) => setDecisionReasons({ ...decisionReasons, [item.id]: event.target.value })} />
                  <button className="button button-primary" disabled={busy || !decisionReasons[item.id]?.trim()} onClick={() => approuver(item.id, "accordee")}>Approuver</button>
                  <button className="button button-secondary button-danger" disabled={busy || !decisionReasons[item.id]?.trim()} onClick={() => approuver(item.id, "refusee")}>Refuser</button>
                </>}
                {hasRole("directeur_service") && item.statut === "en_attente" && item.demandeur_id === user?.id && <span className="security-note">Vous ne pouvez pas approuver votre propre demande.</span>}
                {hasRole("admin_technique") && item.statut === "appliquee" && item.active && <button className="button button-secondary button-danger" disabled={busy} onClick={() => revoquer(item.id)}><Icon name="close" size={16} /> Révoquer</button>}
              </div>
            </article>
          ))}
        </div>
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
        <div className="accounts-grid">
          {comptes?.map((compte) => (
            <article key={compte.id} className="review-card">
              <div className="review-heading"><div><strong>{compte.identifiant}</strong><span className="result-dossier">{compte.roles.join(", ") || "Sans rôle"}</span></div>
                <span className={compte.statut === "actif" ? "status-active" : "status-inactive"}>{compte.statut}</span></div>
              <p className="review-summary">Habilitation : {compte.niveau_max ?? "non définie"} · MFA : {compte.mfa_actif ? "actif" : "désactivé"}</p>
              <div className="review-actions">
                <button type="button" className="button button-secondary" disabled={busy} onClick={() => editAccount(compte)}><Icon name="edit" size={16} /> Modifier</button>
                {compte.statut !== "actif" && <button className="button button-primary" disabled={busy} onClick={async () => {
                  setBusy(true); setErr(null);
                  try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, statut: "actif" } }); reloadComptes(); }
                  catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
                }}>Activer</button>}
                {compte.statut === "actif" && <button className="button button-secondary button-suspend" disabled={busy} onClick={async () => {
                  setBusy(true); setErr(null);
                  try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, statut: "suspendu" } }); reloadComptes(); }
                  catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
                }}><Icon name="pause" size={16} /> Suspendre</button>}
                {compte.statut !== "clos" && <button className="button button-secondary button-danger" disabled={busy} onClick={async () => {
                  setBusy(true); setErr(null);
                  try { await api("/admin/comptes/", { method: "PATCH", json: { utilisateur_id: compte.id, statut: "clos" } }); reloadComptes(); }
                  catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
                }}><Icon name="close" size={16} /> Clore</button>}
              </div>
            </article>
          ))}
        </div>
        {editingAccount && <div className="account-edit-backdrop" onClick={() => !busy && setEditingAccount(null)}>
          <section
            className="account-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-edit-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="account-edit-heading">
              <div>
                <span className="eyebrow">ADMINISTRATION DES COMPTES</span>
                <h2 id="account-edit-title">Modifier {editingAccount.identifiant}</h2>
              </div>
              <button type="button" className="account-edit-close" aria-label="Fermer"
                disabled={busy} onClick={() => setEditingAccount(null)}>×</button>
            </div>
            <form className="account-edit-form" onSubmit={(event) => void enregistrerCompte(event)}>
              <div>
                <label className="label" htmlFor="account-edit-level">Habilitation maximale</label>
                <select
                  ref={accountLevelRef}
                  id="account-edit-level"
                  className="input"
                  value={accountEditLevel}
                  onChange={(event) => setAccountEditLevel(Number(event.target.value) as Niveau)}
                >
                  {[0, 1, 2, 3, 4].map((niveau) => <option key={niveau} value={niveau}>Niveau {niveau}</option>)}
                </select>
              </div>
              <fieldset className="account-role-fieldset">
                <legend className="label">Rôles du compte</legend>
                <div className="account-role-options">
                  {accountRoleOptions.map((role) => (
                    <label key={role} className={`account-role-option ${accountEditRoles.includes(role) ? "account-role-selected" : ""}`}>
                      <input
                        type="checkbox"
                        checked={accountEditRoles.includes(role)}
                        onChange={(event) => setAccountEditRoles((roles) =>
                          event.target.checked ? [...roles, role] : roles.filter((item) => item !== role)
                        )}
                      />
                      <span>{role}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <ErrorMsg msg={accountEditError} />
              <div className="account-edit-actions">
                <button type="button" className="button button-secondary" disabled={busy} onClick={() => setEditingAccount(null)}>Annuler</button>
                <button type="submit" className="button button-primary" disabled={busy}>
                  {busy ? "Enregistrement…" : "Appliquer les modifications"}
                </button>
              </div>
            </form>
          </section>
        </div>}
      </div>}

      {tab === "journal" && <div className="page-stack">
        <form className="form-panel journal-filter-panel" onSubmit={(event) => { event.preventDefault(); void chargerJournal(0); }}>
          <h3>Filtrer le journal</h3>
          <div className="journal-filter-row">
            <input className="input" placeholder="Identifiant acteur" value={journalFilters.acteur} onChange={(e) => setJournalFilters({ ...journalFilters, acteur: e.target.value })} />
            <input className="input" placeholder="Action" value={journalFilters.action} onChange={(e) => setJournalFilters({ ...journalFilters, action: e.target.value })} />
            <select className="input" value={journalFilters.resultat} onChange={(e) => setJournalFilters({ ...journalFilters, resultat: e.target.value })}><option value="">Tous les résultats</option><option value="autorisé">Autorisé</option><option value="refusé">Refusé</option></select>
            <input className="input" type="date" value={journalFilters.debut} onChange={(e) => setJournalFilters({ ...journalFilters, debut: e.target.value })} />
            <input className="input" type="date" aria-label="Horodatage jusqu’au" value={journalFilters.fin} onChange={(e) => setJournalFilters({ ...journalFilters, fin: e.target.value })} />
            <button className="button button-primary" disabled={busy}>{busy ? "Chargement…" : "Afficher"}</button>
          </div>
        </form>
        {journal && <div className="page-stack">
          <div className="results-heading"><h3>Événements</h3><span>{journal.count}</span></div>
          {journal.results.map((item) => (
            <article key={item.id} className={item.resultat === "refusé" ? "review-card journal-alert" : "review-card"}>
              <div className="review-heading"><div><strong>{item.action}</strong><span className="result-dossier">{item.type_objet} #{item.objet_id ?? "—"}</span></div>
                <span>{new Date(item.horodatage).toLocaleString("fr-FR")}</span></div>
              <p className="review-summary">{item.acteur ?? "Anonyme"} · {item.resultat}</p>
              {item.contexte !== null && <button
                type="button"
                className="button button-secondary"
                onClick={(event) => {
                  journalContextTriggerRef.current = event.currentTarget;
                  setJournalContext(item);
                }}
              >
                Inspecter le contexte JSON
              </button>}
            </article>
          ))}
          {journal.count > 25 && <div className="form-actions form-actions-between">
            <button className="button button-secondary" disabled={busy || offset === 0} onClick={() => void chargerJournal(Math.max(0, offset - 25))}>Précédent</button>
            <button className="button button-secondary" disabled={busy || offset + 25 >= journal.count} onClick={() => void chargerJournal(offset + 25)}>Suivant</button>
          </div>}
        </div>}
      </div>}
      {tab === "conservation" && <div className="page-stack">
        <div className="page-intro"><span className="eyebrow">MO 05 · SORT FINAL</span>
          <p>Les dossiers à échéance sont arbitrés par la Conformité. Un blocage actif suspend toute décision de sort. La décision est journalisée; la purge physique suit la politique de rétention du stockage.</p></div>
        {conservationLoading && <Loading />}
        <ErrorMsg msg={conservationError} />
        {!conservationLoading && !conservationError && !conservation?.length && (
          <div className="empty-state"><span className="empty-icon"><Icon name="check" size={25} /></span>
            <h3>Aucun dossier à arbitrer</h3><p>Les dossiers arrivés à échéance apparaîtront ici.</p>
          </div>
        )}
        {conservation?.map((item) => <ConservationCard
          key={item.id}
          item={item}
          busy={busy}
          onDecide={async (sort, motif) => {
            setErr(null); setBusy(true);
            try {
              await api(`/admin/conservation/${item.id}/arbitrer/`, { method: "POST", json: { sort, motif } });
              reloadConservation();
            } catch (reason) {
              setErr(reason instanceof Error ? reason.message : "L’arbitrage a échoué.");
            } finally {
              setBusy(false);
            }
          }}
        />)}
      </div>}
      {journalContext && <div className="account-edit-backdrop" onClick={fermerContexteJournal}>
        <section
          className="account-edit-modal journal-context-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="journal-context-title"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="account-edit-heading">
            <div>
              <span className="eyebrow">JOURNAL · LECTURE SEULE</span>
              <h2 id="journal-context-title">Contexte de l’événement</h2>
            </div>
            <button
              ref={journalContextCloseRef}
              type="button"
              className="account-edit-close"
              aria-label="Fermer"
              onClick={fermerContexteJournal}
            >×</button>
          </div>
          <p className="journal-context-meta">
            {journalContext.action} · {journalContext.acteur ?? "Anonyme"} · {new Date(journalContext.horodatage).toLocaleString("fr-FR")}
          </p>
          <pre className="journal-context-json">{JSON.stringify(journalContext.contexte, null, 2)}</pre>
        </section>
      </div>}
    </section>
  );
}

function ConservationCard({
  item,
  busy,
  onDecide,
}: {
  item: ConservationDossier;
  busy: boolean;
  onDecide(sort: "archivage_permanent" | "destruction", motif: string): Promise<void>;
}) {
  const [motif, setMotif] = useState("");
  return (
    <article className="review-card">
      <div className="review-heading"><div><strong>{item.titre}</strong><span className="result-dossier">Dossier #{item.id} · Échéance {item.echeance}</span></div>
        <span className={item.arbitrable ? "status-active" : "status-inactive"}>{item.arbitrable ? "À arbitrer" : `Bloqué · ${item.blocages.join(", ")}`}</span>
      </div>
      <div className="review-topline"><NiveauBadge n={item.niveau} /></div>
      <label className="label conservation-reason-label" htmlFor={`conservation-reason-${item.id}`}>Motif de l’arbitrage</label>
      <textarea id={`conservation-reason-${item.id}`} className="input" rows={2} required value={motif}
        onChange={(event) => setMotif(event.target.value)} />
      <div className="review-actions">
        <button type="button" className="button button-primary" disabled={busy || !item.arbitrable || !motif.trim()}
          onClick={() => void onDecide("archivage_permanent", motif.trim())}>Archiver définitivement</button>
        <button type="button" className="button button-secondary button-danger" disabled={busy || !item.arbitrable || !motif.trim()}
          onClick={() => void onDecide("destruction", motif.trim())}>Décider la destruction</button>
      </div>
    </article>
  );
}
