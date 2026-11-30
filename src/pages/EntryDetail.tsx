import { useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { useApi } from "../hooks";
import { useAuth } from "../auth";
import type { Piece, Renseignement } from "../types";
import { ErrorMsg, Icon, Loading, NiveauBadge, StatutBadge } from "../ui";

export default function EntryDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: r, error, loading, reload } = useApi<Renseignement>(`/renseignements/${id}/`);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const open = async (piece: Piece) => {
    setErr(null);
    try {
      const blob = await api<Blob>(`/renseignements/pieces/${piece.id}/telecharger/`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `piece-${piece.id}`;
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

  if (loading) return <Loading />;
  if (error || !r) return <ErrorMsg msg={error ?? "Accès refusé"} />;
  const isAuthor = r.auteur === user?.id;

  return (
    <article className="detail-panel">
      <div className="detail-heading">
        <div><span className="eyebrow">RENSEIGNEMENT · #{r.id}</span><h2>{r.titre}</h2></div>
        <div className="result-badges"><NiveauBadge n={r.niveau} /><StatutBadge s={r.statut} /></div>
      </div>
      {r.dossier_titre && <p className="detail-dossier"><Icon name="folder" size={16} /> {r.dossier_titre}</p>}
      <p className="detail-summary">{r.resume}</p>
      <div className="detail-meta">
        {r.date_fait && <span><strong>Date du fait</strong>{r.date_fait}</span>}
        {r.zone && <span><strong>Zone</strong>{r.zone}</span>}
        <span><strong>Type</strong>{r.type}</span>
      </div>
      {r.statut === "brouillon" && isAuthor && (
        <div className="draft-callout">
          <div><strong>Ce renseignement est un brouillon.</strong><p>Soumettez-le lorsqu’il est prêt pour une revue indépendante.</p></div>
          <button type="button" className="button button-primary" disabled={busy} onClick={submitForReview}>{busy ? "Envoi…" : "Soumettre"}<Icon name="arrow" size={17} /></button>
        </div>
      )}
      <ErrorMsg msg={err} />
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
    </article>
  );
}
