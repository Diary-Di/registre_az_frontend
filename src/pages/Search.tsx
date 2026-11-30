import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import type { Renseignement, SearchResponse } from "../types";
import { ErrorMsg, Icon, Loading, NiveauBadge, StatutBadge } from "../ui";

export default function Search() {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Renseignement[] | null>(null);
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) {
      setErr("Saisissez au moins 2 caractères.");
      return;
    }
    setBusy(true); setErr(null); setHits(null); setTotal(0);
    try {
      const response = await api<SearchResponse>(`/renseignements/recherche/?q=${encodeURIComponent(q.trim())}`);
      setHits(response.resultats);
      setTotal(response.total);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="page-stack">
      <div className="page-intro"><span className="eyebrow">MO 04 · CORPUS AUTORISÉ</span><h2>Recherche</h2><p>Explorez les renseignements accessibles à votre profil.</p></div>
      <form onSubmit={submit} className="search-panel">
        <Icon name="search" size={22} />
        <input aria-label="Rechercher dans les renseignements" placeholder="Thème, zone, mot-clé…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="button button-primary" disabled={busy || q.trim().length < 2}>{busy ? "Recherche…" : "Rechercher"}<Icon name="arrow" size={17} /></button>
      </form>
      <ErrorMsg msg={err} />
      {busy && <Loading />}
      {hits && !busy && (
        <>
          <div className="results-heading"><h3>Résultats</h3><span>{total} résultat{total > 1 ? "s" : ""}</span></div>
          {hits.length === 0 ? (
            <div className="empty-state"><span className="empty-icon"><Icon name="search" size={25} /></span><h3>Aucun résultat</h3><p>Essayez un autre terme de recherche.</p></div>
          ) : (
            <ul className="result-list">{hits.map((hit) => (
              <li key={hit.id} className="result-card">
                <div className="result-icon"><Icon name="file" size={19} /></div>
                <div className="result-main">
                  <Link className="result-title" to={`/renseignements/${hit.id}`}>{hit.titre}</Link>
                  {hit.dossier_titre && <span className="result-dossier">{hit.dossier_titre}</span>}
                  {hit.resume && <p>{hit.resume}</p>}
                  {hit.date_fait && <span className="result-date">Fait du {hit.date_fait}{hit.zone && ` · ${hit.zone}`}</span>}
                </div>
                <div className="result-badges"><NiveauBadge n={hit.niveau} /><StatutBadge s={hit.statut} /></div>
              </li>
            ))}</ul>
          )}
        </>
      )}
      {!hits && !busy && !err && <div className="search-hint"><Icon name="shield" size={18} /><span>Les résultats sont automatiquement limités à votre périmètre d’accès.</span></div>}
    </section>
  );
}
