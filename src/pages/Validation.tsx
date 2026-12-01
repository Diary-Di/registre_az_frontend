import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useApi } from "../hooks";
import type { PaginatedResponse, Renseignement } from "../types";
import { ErrorMsg, Icon, Loading, NiveauBadge } from "../ui";

export default function Validation() {
  const { user } = useAuth();
  const [offset, setOffset] = useState(0);
  const { data: page, error, loading, reload } = useApi<PaginatedResponse<Renseignement>>(
    `/renseignements/a-valider/?limit=25&offset=${offset}`);
  const data = page?.results ?? [];
  const [err, setErr] = useState<string | null>(null);
  const [comment, setComment] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const decide = async (id: number, decision: "accepte" | "correction" | "rejet") => {
    setErr(null); setBusyId(id);
    try {
      await api(`/renseignements/${id}/valider/`, {
        method: "POST",
        json: { decision, commentaire: comment[id] ?? "" },
      });
      reload();
      window.dispatchEvent(new Event("az:refresh-pending"));
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusyId(null);
    }
  };
  return (
    <section className="page-stack">
      <div className="page-intro"><span className="eyebrow">MO 03 · REVUE INDÉPENDANTE</span><h2>À valider</h2><p>Examinez les renseignements soumis dans votre périmètre.</p></div>
      <ErrorMsg msg={error ?? err} />
      {loading && <Loading />}
      {!loading && !error && data?.length === 0 && (
        <div className="empty-state"><span className="empty-icon"><Icon name="check" size={25} /></span><h3>Tout est à jour</h3><p>Aucun renseignement ne nécessite votre validation.</p></div>
      )}
      {data.map((r) => {
        const own = r.auteur === user?.id;
        const needComment = !comment[r.id]?.trim();
        return (
          <article key={r.id} className="review-card">
            <div className="review-topline"><span className="review-label"><span className="pending-dot" /> EN ATTENTE</span><NiveauBadge n={r.niveau} /></div>
            <div className="review-heading"><div><Link to={`/renseignements/${r.id}`} className="review-title">{r.titre}</Link>{r.dossier_titre && <span className="result-dossier">{r.dossier_titre}</span>}</div><span className="review-date">{r.date_fait ?? ""}</span></div>
            <p className="review-summary">{r.resume}</p>
            {own ? <p className="security-note">La validation par l’auteur est interdite.</p> : (
              <>
                <label className="label" htmlFor={`review-comment-${r.id}`}>Commentaire <span className="optional-label">obligatoire pour correction ou rejet</span></label>
                <textarea id={`review-comment-${r.id}`} className="input review-comment" rows={2} placeholder="Ajoutez une observation…" value={comment[r.id] ?? ""} onChange={(e) => setComment({ ...comment, [r.id]: e.target.value })} />
                {r.version_courante?.contenu && <div className="review-preview">
                  <strong>Contenu soumis — version {r.version_courante.numero}</strong>
                  <p>{r.version_courante.contenu}</p>
                </div>}
                {r.sources?.map((source) => <div key={source.id} className="review-preview">
                  <strong>Source : {source.titre}</strong>
                  {source.passage && <blockquote>{source.passage}</blockquote>}
                  <span>{source.pieces?.length ?? 0} pièce(s) justificative(s)</span>
                </div>)}
                <div className="review-actions">
                  <button className="button button-primary" disabled={busyId === r.id} onClick={() => decide(r.id, "accepte")}>{busyId === r.id ? "Traitement…" : "Valider"}<Icon name="check" size={17} /></button>
                  <button className="button button-secondary" disabled={busyId === r.id || needComment} onClick={() => decide(r.id, "correction")}>Demander une correction</button>
                  <button className="button button-secondary button-danger" disabled={busyId === r.id || needComment} onClick={() => decide(r.id, "rejet")}>Rejeter définitivement</button>
                </div>
              </>
            )}
          </article>
        );
      })}
      {(page?.count ?? 0) > 25 && <div className="form-actions form-actions-between">
        <button type="button" className="button button-secondary" disabled={loading || offset === 0}
          onClick={() => setOffset(Math.max(0, offset - 25))}>Précédent</button>
        <span>{offset + 1}–{Math.min(offset + data.length, page?.count ?? 0)} sur {page?.count}</span>
        <button type="button" className="button button-secondary" disabled={loading || offset + data.length >= (page?.count ?? 0)}
          onClick={() => setOffset(offset + 25)}>Suivant</button>
      </div>}
    </section>
  );
}
