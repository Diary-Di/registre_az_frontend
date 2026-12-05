import { useState } from "react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useApi } from "../hooks";
import type { DemandeOuverture } from "../types";
import { CaseForm } from "./Forms";
import { ErrorMsg, Icon, Loading, NiveauBadge } from "../ui";

const STATUTS: Record<DemandeOuverture["statut"], string> = {
  en_attente_niveau_1: "En attente niveau 1",
  en_attente_niveau_2: "En attente niveau 2",
  active: "Activé",
  refusee: "Refusé",
};

export default function Openings() {
  const { user, hasRole } = useAuth();
  const { data: demandes, error, loading, reload } =
    useApi<DemandeOuverture[]>("/dossiers/ouvertures/");
  const [motifs, setMotifs] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const peutDemander = hasRole("analyste", "chef_cellule", "directeur_service");

  const decider = async (
    demande: DemandeOuverture,
    niveau: 1 | 2,
    decision: "accordee" | "refusee",
  ) => {
    const motif = motifs[demande.id]?.trim();
    if (!motif) return;
    setActionError(null);
    setBusyId(demande.id);
    try {
      const path = niveau === 1
        ? `/dossiers/ouvertures/${demande.id}/controle-niveau-1/`
        : `/dossiers/ouvertures/${demande.id}/visa-conformite/`;
      await api(path, { method: "POST", json: { decision, motif } });
      setMotifs((previous) => ({ ...previous, [demande.id]: "" }));
      reload();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "La décision n’a pas pu être enregistrée.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="page-stack">
      <div className="page-intro">
        <span className="eyebrow">MO 01 · DOUBLE CONTRÔLE</span>
        <p>Chaque ouverture suit une revue métier puis un visa conformité avant activation du dossier.</p>
      </div>
      {peutDemander && <CaseForm />}
      <div className="section-heading">
        <div><span className="eyebrow">SUIVI DES DEMANDES</span><h2>Ouvertures de dossier</h2></div>
        <span className="section-count">{demandes?.length ?? 0}</span>
      </div>
      <ErrorMsg msg={error ?? actionError} />
      {loading && <Loading />}
      {!loading && !error && !demandes?.length && (
        <div className="empty-state"><span className="empty-icon"><Icon name="folder" size={25} /></span>
          <h3>Aucune demande d’ouverture</h3><p>Les demandes que vous créez ou devez contrôler apparaîtront ici.</p>
        </div>
      )}
      {demandes?.map((demande) => {
        const firstDecision = demande.decisions.find((item) => item.niveau === 1);
        const isFirstReviewer = hasRole("chef_cellule")
          && demande.statut === "en_attente_niveau_1"
          && demande.demandeur_id !== user?.id;
        const isLegalReviewer = hasRole("conformite")
          && demande.statut === "en_attente_niveau_2"
          && demande.demandeur_id !== user?.id
          && firstDecision?.decideur_id !== user?.id;
        const needsReview = isFirstReviewer || isLegalReviewer;
        return (
          <article key={demande.id} className="review-card">
            <div className="review-topline">
              <span className="review-label">{STATUTS[demande.statut]}</span>
              <NiveauBadge n={demande.niveau} />
            </div>
            <div className="review-heading">
              <div><strong>{demande.titre}</strong><span className="result-dossier">
                Demande #{demande.id} · {demande.demandeur}
              </span></div>
              <span className="review-date">{new Date(demande.creee).toLocaleDateString("fr-FR")}</span>
            </div>
            <p className="review-summary">{demande.finalite}</p>
            {demande.echeance && <p className="source-meta">Échéance de conservation : {demande.echeance}</p>}
            {demande.statut === "active" && demande.identifiant_officiel !== null && (
              <p className="security-note"><Icon name="check" size={16} /> Dossier activé · identifiant officiel #{demande.identifiant_officiel}</p>
            )}
            {demande.decisions.length > 0 && <div className="opening-decisions">
              {demande.decisions.map((decision) => (
                <div key={decision.niveau} className="review-preview">
                  <strong>{decision.niveau === 1 ? "Contrôle niveau 1" : "Visa conformité"} · {decision.decision === "accordee" ? "Accordé" : "Refusé"}</strong>
                  <p>{decision.motif}</p>
                  <span>{decision.decideur} · {new Date(decision.date).toLocaleString("fr-FR")}</span>
                </div>
              ))}
            </div>}
            {needsReview && <div className="opening-review">
              <label className="label" htmlFor={`opening-reason-${demande.id}`}>
                {isFirstReviewer ? "Justification du besoin" : "Base légale et proportionnalité"}
              </label>
              <textarea id={`opening-reason-${demande.id}`} className="input" rows={3} required
                value={motifs[demande.id] ?? ""}
                onChange={(event) => setMotifs({ ...motifs, [demande.id]: event.target.value })} />
              <div className="review-actions">
                <button type="button" className="button button-primary" disabled={busyId === demande.id || !motifs[demande.id]?.trim()}
                  onClick={() => void decider(demande, isFirstReviewer ? 1 : 2, "accordee")}>
                  {busyId === demande.id ? "Traitement…" : "Approuver"}
                </button>
                <button type="button" className="button button-secondary button-danger" disabled={busyId === demande.id || !motifs[demande.id]?.trim()}
                  onClick={() => void decider(demande, isFirstReviewer ? 1 : 2, "refusee")}>
                  Refuser
                </button>
              </div>
            </div>}
          </article>
        );
      })}
    </section>
  );
}
