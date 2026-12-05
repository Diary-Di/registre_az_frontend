import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { api, apiDownload } from "../api";
import { useApi } from "../hooks";
import { useAuth } from "../auth";
import type { Piece, Renseignement } from "../types";
import { ErrorMsg, Icon, Loading, NiveauBadge, StatutBadge } from "../ui";

export default function EntryDetail() {
  const { id } = useParams();
  const { user, hasRole } = useAuth();
  const { data: r, error, loading, reload } = useApi<Renseignement>(`/renseignements/${id}/`);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({ titre: "", resume: "", contenu: "", motif: "" });
  const [exportForm, setExportForm] = useState({ destinataire: "", motif: "", canal: "interface_web" });
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRecipientRef = useRef<HTMLInputElement>(null);
  const exportTriggerRef = useRef<HTMLButtonElement>(null);
  const closeExport = () => {
    setExportOpen(false);
    requestAnimationFrame(() => exportTriggerRef.current?.focus());
  };

  useEffect(() => {
    if (!r) return;
    setEdit({
      titre: r.titre,
      resume: r.resume ?? "",
      contenu: r.version_courante?.contenu ?? "",
      motif: "",
    });
  }, [r?.id, r?.version_courante?.numero]);

  const open = async (piece: Piece) => {
    setErr(null);
    try {
      const { blob, filename } = await apiDownload(`/renseignements/pieces/${piece.id}/telecharger/`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (x) {
      setErr((x as Error).message);
    }
  };

  const submitForReview = async () => {
    if (!r) return;
    setErr(null); setBusy(true);
    try {
      await api(`/renseignements/${r.id}/soumettre/`, { method: "POST" });
      reload();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveCorrection = async (event: FormEvent) => {
    event.preventDefault();
    if (!r) return;
    setErr(null); setBusy(true);
    try {
      await api(`/renseignements/${r.id}/`, { method: "PATCH", json: edit });
      setEditing(false);
      reload();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const exportRenseignement = async (event: FormEvent) => {
    event.preventDefault();
    if (!r) return;
    setErr(null); setExportMessage(null); setBusy(true);
    try {
      const exported = await api<{ diffusion_id: number }>(`/renseignements/${r.id}/exporter/`, {
        method: "POST",
        json: exportForm,
      });
      const exportData = {
        renseignement: {
          id: r.id,
          titre: r.titre,
          resume: r.resume,
          contenu: r.version_courante?.contenu ?? "",
          version: r.version_courante?.numero ?? null,
          dossier: r.dossier_titre ?? null,
          niveau: r.niveau,
          date_fait: r.date_fait ?? null,
          zone: r.zone ?? null,
          sources: r.sources ?? [],
        },
        diffusion: {
          id: exported.diffusion_id,
          destinataire: exportForm.destinataire.trim(),
          motif: exportForm.motif.trim(),
          canal: exportForm.canal,
        },
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `renseignement-${r.id}-export-${exported.diffusion_id}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportMessage(`Export ${exported.diffusion_id} enregistré et journalisé.`);
      setExportForm({ destinataire: "", motif: "", canal: "interface_web" });
      setExportOpen(false);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!exportOpen) return;
    exportRecipientRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) {
        closeExport();
      } else if (event.key === "Tab") {
        const dialog = exportRecipientRef.current?.closest<HTMLElement>('[role="dialog"]');
        const focusable = dialog?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled)',
        );
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [exportOpen, busy]);

  if (loading) return <Loading />;
  if (error || !r) return <ErrorMsg msg={error ?? "Accès refusé"} />;
  const isAuthor = r.auteur === user?.id;
  const hasEvidence = r.sources?.some((source) =>
    Boolean(source.passage?.trim()) && Boolean(source.pieces?.length));

  return (
    <article className="detail-panel">
      <div className="detail-heading">
        <div><span className="eyebrow">RENSEIGNEMENT · #{r.id}</span><h2>{r.titre}</h2></div>
        <div className="result-badges"><NiveauBadge n={r.niveau} /><StatutBadge s={r.statut} /></div>
      </div>
      {r.dossier_titre && <p className="detail-dossier"><Icon name="folder" size={16} /> {r.dossier_titre}</p>}
      <p className="detail-summary">{r.resume}</p>
      {r.validation?.commentaire && <div className="review-preview">
        <strong>Dernière décision : {r.validation.decision}</strong>
        <p>{r.validation.commentaire}</p>
      </div>}
      <div className="detail-meta">
        {r.date_fait && <span><strong>Date du fait</strong>{r.date_fait}</span>}
        {r.zone && <span><strong>Zone</strong>{r.zone}</span>}
        <span><strong>Type</strong>{r.type}</span>
      </div>
      {r.statut === "brouillon" && isAuthor && (
        <div className="draft-callout">
          <div><strong>Ce renseignement est un brouillon.</strong><p>Soumettez-le lorsqu’il est prêt pour une revue indépendante.</p>
            {!hasEvidence && <p>Pour soumettre : ajoutez une source avec passage cité et au moins une pièce justificative.</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" className="button button-secondary" onClick={() => setEditing((current) => !current)}>Modifier</button>
            <button type="button" className="button button-primary" disabled={busy || !hasEvidence} onClick={submitForReview}>{busy ? "Envoi…" : "Soumettre"}<Icon name="arrow" size={17} /></button>
          </div>
        </div>
      )}
      {r.statut === "rejete" && isAuthor && <div className="draft-callout">
        <div><strong>Ce renseignement a été rejeté.</strong><p>Vous pouvez le corriger; l’original reste conservé dans l’historique.</p></div>
        <button type="button" className="button button-secondary" onClick={() => setEditing((current) => !current)}>Corriger</button>
      </div>}
      {editing && isAuthor && <form className="form-panel" onSubmit={saveCorrection}>
        <div className="form-fields">
          <div><label className="label" htmlFor="edit-title">Titre</label><input id="edit-title" className="input" required value={edit.titre} onChange={(e) => setEdit({ ...edit, titre: e.target.value })} /></div>
          <div><label className="label" htmlFor="edit-summary">Résumé</label><textarea id="edit-summary" className="input" rows={3} value={edit.resume} onChange={(e) => setEdit({ ...edit, resume: e.target.value })} /></div>
          <div><label className="label" htmlFor="edit-content">Contenu de la nouvelle version</label><textarea id="edit-content" className="input" rows={5} required value={edit.contenu} onChange={(e) => setEdit({ ...edit, contenu: e.target.value })} /></div>
          <div><label className="label" htmlFor="edit-motif">Motif de la modification</label><textarea id="edit-motif" className="input" rows={2} required value={edit.motif} onChange={(e) => setEdit({ ...edit, motif: e.target.value })} /></div>
        </div>
        <div className="form-actions"><button type="button" className="button button-secondary" onClick={() => setEditing(false)}>Annuler</button><button className="button button-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer la nouvelle version"}</button></div>
      </form>}
      {r.statut === "valide" && hasRole("directeur_service") && (
        <section className="form-panel">
          <h3>Export réglementé</h3>
          {exportMessage && <p role="status" className="security-note">{exportMessage}</p>}
          <p className="form-intro">Le motif et le destinataire sont enregistrés dans le journal avant le téléchargement du fichier.</p>
          <div className="form-actions"><button
            ref={exportTriggerRef}
            type="button"
            className="button button-primary"
            onClick={() => {
              setErr(null);
              setExportOpen(true);
            }}
          >Exporter <Icon name="arrow" size={17} /></button></div>
        </section>
      )}
      <ErrorMsg msg={exportOpen ? null : err} />
      {r.sources?.map((source) => (
        <section key={source.id} className="detail-section">
          <div className="detail-section-heading"><span className="detail-section-icon"><Icon name="search" size={17} /></span><div><h3>{source.titre}</h3><span>{source.editeur || "Source ouverte"}</span></div></div>
          {source.url && <a href={source.url} target="_blank" rel="noopener noreferrer" className="source-url">{source.url}</a>}
          {source.passage && <blockquote className="source-quote">{source.passage}</blockquote>}
          <p className="source-meta">Vérification : {source.degre_verification ?? "—"}{source.licence && ` · Licence ${source.licence}`}</p>
          {source.pieces && source.pieces.length > 0 && (
            <div className="piece-list">
              <h4>Pièces justificatives</h4>
              {source.pieces.map((piece) => (
                <div key={piece.id} className="piece-row">
                  <span className="piece-icon"><Icon name="file" size={17} /></span>
                  <div className="piece-main"><strong>{piece.type}</strong><span>{(piece.taille / 1024).toFixed(0)} Ko · SHA-256 {piece.empreinte}</span></div>
                  <NiveauBadge n={piece.niveau} />
                  <button type="button" className="button button-secondary" onClick={() => open(piece)}>Télécharger</button>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
      {r.sources?.length === 0 && <div className="empty-inline">Aucune source associée à ce renseignement.</div>}
      {r.versions && r.versions.length > 0 && <section className="detail-section">
        <h3>Historique des versions</h3>
        {r.versions.map((version) => <article key={version.numero} className="review-preview">
          <strong>Version {version.numero} · {version.horodatage ? new Date(version.horodatage).toLocaleString("fr-FR") : ""}</strong>
          {version.motif && <p>Motif : {version.motif}</p>}
          <p>{version.contenu}</p>
        </article>)}
      </section>}
      {r.validations && r.validations.length > 0 && <section className="detail-section">
        <h3>Décisions de validation</h3>
        {r.validations.map((validation, index) => <article key={`${validation.date}:${index}`} className="review-preview">
          <strong>{validation.decision} · {new Date(validation.date).toLocaleString("fr-FR")}</strong>
          {validation.commentaire && <p>{validation.commentaire}</p>}
        </article>)}
      </section>}
      {exportOpen && <div
        className="account-edit-backdrop"
        onClick={() => {
          if (!busy) closeExport();
        }}
      >
        <section
          className="account-edit-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-modal-title"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="account-edit-heading">
            <div><span className="eyebrow">MO 04 · DIFFUSION TRACÉE</span><h2 id="export-modal-title">Consigner l’export</h2></div>
            <button type="button" className="account-edit-close" aria-label="Fermer"
              disabled={busy} onClick={closeExport}>×</button>
          </div>
          <form className="account-edit-form" onSubmit={exportRenseignement}>
            <div><label className="label" htmlFor="export-destinataire">Identité du destinataire</label>
              <input ref={exportRecipientRef} id="export-destinataire" className="input" required maxLength={500}
                value={exportForm.destinataire}
                onChange={(e) => setExportForm({ ...exportForm, destinataire: e.target.value })} /></div>
            <div><label className="label" htmlFor="export-motif">Motif de l’export</label>
              <textarea id="export-motif" className="input" rows={3} required maxLength={2000}
                value={exportForm.motif}
                onChange={(e) => setExportForm({ ...exportForm, motif: e.target.value })} /></div>
            <div><label className="label" htmlFor="export-canal">Canal</label>
              <select id="export-canal" className="input" value={exportForm.canal}
                onChange={(e) => setExportForm({ ...exportForm, canal: e.target.value })}>
                <option value="interface_web">Interface web</option>
                <option value="courriel_securise">Courriel sécurisé</option>
                <option value="support_chiffre">Support chiffré</option>
              </select></div>
            <ErrorMsg msg={err} />
            <div className="account-edit-actions">
              <button type="button" className="button button-secondary" disabled={busy}
                onClick={closeExport}>Annuler</button>
              <button type="submit" className="button button-primary" disabled={busy || !exportForm.destinataire.trim() || !exportForm.motif.trim()}>
                {busy ? "Enregistrement…" : "Valider et télécharger"}
              </button>
            </div>
          </form>
        </section>
      </div>}
    </article>
  );
}
