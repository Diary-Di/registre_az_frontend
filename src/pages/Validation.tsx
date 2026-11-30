import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { useApi } from "../hooks";
import type { Renseignement } from "../types";
import { ErrorMsg, Icon, Loading, NiveauBadge } from "../ui";

export default function Validation() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<Renseignement[]>("/renseignements/a-valider/");
  const [err, setErr] = useState<string | null>(null);
  const [comment, setComment] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const decide = async (id: number, decision: "accepte" | "rejet") => {
    setErr(null); setBusyId(id);
    try {
      await api(`/renseignements/${id}/valider/`, {
        method: "POST",
        json: { decision, commentaire: comment[id] ?? "" },
      });
      reload();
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
      {data?.map((r) => {
        const own = r.auteur === user?.id;
        const needComment = !comment[r.id]?.trim();
        return (
          <article key={r.id} className="review-card">
            <div className="review-topline"><span className="review-label"><span className="pending-dot" /> EN ATTENTE</span><NiveauBadge n={r.niveau} /></div>
            <div className="review-heading"><div><Link to={`/renseignements/${r.id}`} className="review-title">{r.titre}</Link>{r.dossier_titre && <span className="result-dossier">{r.dossier_titre}</span>}</div><span className="review-date">{r.date_fait ?? ""}</span></div>
            <p className="review-summary">{r.resume}</p>
            {own ? <p className="security-note">La validation par l’auteur est interdite.</p> : (
              <>
                <label className="label" htmlFor={`review-comment-${r.id}`}>Commentaire <span className="optional-label">obligatoire en cas de rejet</span></label>
                <textarea id={`review-comment-${r.id}`} className="input review-comment" rows={2} placeholder="Ajoutez une observation…" value={comment[r.id] ?? ""} onChange={(e) => setComment({ ...comment, [r.id]: e.target.value })} />
                <div className="review-actions">
                  <button className="button button-primary" disabled={busyId === r.id} onClick={() => decide(r.id, "accepte")}>{busyId === r.id ? "Traitement…" : "Valider"}<Icon name="check" size={17} /></button>
                  <button className="button button-secondary button-danger" disabled={busyId === r.id || needComment} onClick={() => decide(r.id, "rejet")}>Rejeter</button>
                </div>
              </>
            )}
          </article>
        );
      })}
    </section>
  );
}
