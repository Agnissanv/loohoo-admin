import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { recupererFormulesFournisseurs, recupererPrixFormules, traiterDemandeFormule, definirFormule } from '../api/admin.js';
import { useAdminDonnees } from '../hooks/useAdminDonnees.js';
import { formatDate, formatPrix } from '../utils/format.js';

const NOMS = { depart: 'Départ', plus: 'Plus', pro: 'Pro', elite: 'Élite' };

// Formules d'abonnement (décision du client du 22 nov 2026) : elles remplacent la commission de 2 %.
// Quatre formules plafonnées par nouvelles demandes reçues par mois. Pas de paiement en ligne pour l'instant : le fournisseur
// demande une formule depuis son espace, l'équipe le contacte, convient du paiement puis l'active ici.
export default function Formules() {
  const { superAdmin, rafraichir } = useOutletContext();
  const { donnees, erreur, recharger } = useAdminDonnees(recupererFormulesFournisseurs);
  const { donnees: prix } = useAdminDonnees(recupererPrixFormules);
  const [erreurAction, setErreurAction] = useState('');
  const [choix, setChoix] = useState({}); // fournisseur -> formule choisie dans la liste

  const mensuel = useMemo(() => Object.fromEntries((prix || []).map((n) => [n.code, Number(n.mensuel) || 0])), [prix]);
  const lignes = donnees || [];
  const demandes = lignes.filter((l) => l.demande_en_attente);
  const parFormule = (code) => lignes.filter((l) => l.formule === code).length;
  // Revenu mensuel estimé : prix mensuel de chaque abonnement actif (paiements annuels et réels hors plateforme : à rapprocher à la main)
  const revenu = lignes.filter((l) => l.abonnement_actif).reduce((somme, l) => somme + (mensuel[l.formule] || 0), 0);

  async function agir(action) {
    setErreurAction('');
    try { await action(); await recharger(); rafraichir?.(); } catch (err) { setErreurAction(err.message || 'Action impossible.'); }
  }

  return (
    <>
      <h1 className="esp-titre-page">Formules d'abonnement</h1>
      <p className="esp-aide" style={{ marginBottom: '1rem', maxWidth: '75ch' }}>
        Chaque fournisseur a une formule (Départ gratuite, Plus, Pro, Élite) qui plafonne ses nouvelles demandes d'acheteurs par mois.
        Quand un fournisseur choisit une formule dans son espace, sa demande apparaît ici : contactez-le, convenez du paiement, puis activez-la.
        Le plafond est mesuré et affiché au fournisseur, pas encore appliqué automatiquement. Il n'y a plus de commission sur les ventes.
      </p>

      {!superAdmin && <p className="esp-carte" style={{ marginBottom: '1rem', fontSize: '0.9rem' }}>Lecture seule : le changement de formule est réservé aux super-administrateurs.</p>}

      <div className="esp-kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', marginBottom: '1rem' }}>
        {Object.keys(NOMS).map((code) => (
          <div key={code} className="esp-carte"><div className="esp-kpi-etiquette">{NOMS[code]}</div><div className="esp-kpi-valeur">{donnees ? parFormule(code) : '–'}</div></div>
        ))}
        <div className="esp-carte"><div className="esp-kpi-etiquette">Demandes à traiter</div><div className="esp-kpi-valeur" style={{ color: demandes.length ? 'var(--loo-rouge)' : undefined }}>{donnees ? demandes.length : '–'}</div></div>
        <div className="esp-carte"><div className="esp-kpi-etiquette">Revenu mensuel estimé</div><div className="esp-kpi-valeur" style={{ fontSize: '1.2rem' }}>{donnees ? formatPrix(revenu) : '–'}</div></div>
      </div>

      {(erreur || erreurAction) && <p role="alert" style={{ color: 'var(--loo-rouge)', fontWeight: 600 }}>{erreur || erreurAction}</p>}
      {donnees === undefined && <div className="loo-squelette" style={{ height: '200px' }} />}
      {donnees && lignes.length === 0 && <p style={{ opacity: 0.7 }}>Aucun fournisseur pour l'instant.</p>}

      {lignes.length > 0 && (
        <div className="esp-carte adm-defile" style={{ padding: 0 }}>
          <table className="adm-table">
            <thead><tr><th>Fournisseur</th><th>Formule</th><th>Demandes ce mois-ci</th><th>Abonnement</th><th>Demande en attente</th>{superAdmin && <th>Changer</th>}</tr></thead>
            <tbody>
              {lignes.map((l) => {
                const plafond = l.demandes_max;
                const pourcent = plafond ? Math.round((l.demandes_utilisees / plafond) * 100) : 0;
                const d = l.demande_en_attente;
                const selection = choix[l.id] ?? l.formule;
                return (
                  <tr key={l.id}>
                    <td><Link to={`/f/fournisseurs/${l.id}`} style={{ textDecoration: 'underline' }}>{l.nom}</Link></td>
                    <td><span className={`esp-puce ${l.formule === 'depart' ? 'esp-puce-neutre' : 'esp-puce-vert'}`}>{NOMS[l.formule] || l.formule}</span></td>
                    <td>
                      <strong style={{ color: plafond && pourcent >= 100 ? 'var(--loo-rouge)' : plafond && pourcent >= 80 ? 'var(--loo-orange)' : undefined }}>
                        {l.demandes_utilisees}{plafond ? ` / ${plafond}` : ''}
                      </strong>
                      {plafond ? <div className="esp-aide">{pourcent} %</div> : <div className="esp-aide">illimité</div>}
                    </td>
                    <td>{l.abonnement_actif ? <>Actif{l.date_debut_abonnement ? <div className="esp-aide">depuis le {formatDate(l.date_debut_abonnement)}</div> : null}</> : <span className="esp-aide">Gratuit</span>}</td>
                    <td>
                      {d ? (
                        <>
                          <strong>{NOMS[d.formule] || d.formule}</strong> <span className="esp-aide">({d.periode === 'annuel' ? 'annuel' : 'mensuel'}, le {formatDate(d.date)})</span>
                          {superAdmin && (
                            <div className="adm-actions" style={{ marginTop: '0.3rem' }}>
                              <button type="button" className="btn adm-bouton-petit adm-bouton-succes" onClick={() => agir(() => traiterDemandeFormule(d.id, true))}>Activer</button>
                              <button type="button" className="btn btn-outline adm-bouton-petit" onClick={() => agir(() => traiterDemandeFormule(d.id, false))}>Refuser</button>
                            </div>
                          )}
                        </>
                      ) : <span className="esp-aide">–</span>}
                    </td>
                    {superAdmin && (
                      <td>
                        <div className="adm-actions">
                          <select className="champ" style={{ width: 'auto', padding: '0.35em 0.6em' }} value={selection} onChange={(e) => setChoix((c) => ({ ...c, [l.id]: e.target.value }))} aria-label={`Formule de ${l.nom}`}>
                            {Object.entries(NOMS).map(([code, nom]) => <option key={code} value={code}>{nom}</option>)}
                          </select>
                          <button type="button" className="btn btn-outline adm-bouton-petit" disabled={selection === l.formule}
                            onClick={() => agir(() => definirFormule(l.id, selection))}>Appliquer</button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
