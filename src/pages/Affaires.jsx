import React, { useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { recupererAffaires, trancherAffaire } from '../api/admin.js';
import { useAdminDonnees } from '../hooks/useAdminDonnees.js';
import { exporterCsv, formatDate, formatPrix } from '../utils/format.js';

const FILTRES = [['contestee', 'À arbitrer'], ['proposee', 'En attente de confirmation'], ['confirmee', 'Confirmées'], ['tous', 'Toutes']];
const STATUTS = {
  proposee: { texte: 'En attente', classe: 'esp-puce-orange' },
  confirmee: { texte: 'Confirmée', classe: 'esp-puce-vert' },
  contestee: { texte: 'Contestée', classe: 'esp-puce-rouge' },
  annulee: { texte: 'Annulée', classe: 'esp-puce-neutre' },
};

// Affaires conclues. La commission de 2 % est supprimée (décision du client du 22 nov 2026) : LOOHOO fonctionne par abonnement,
// voir la page Formules. Cet écran garde le suivi des ventes déclarées (volume, arbitrage des affaires contestées).
export default function Affaires() {
  const { compteurs, rafraichir, superAdmin } = useOutletContext();
  const [params, setParams] = useSearchParams();
  const filtre = FILTRES.some(([k]) => k === params.get('filtre')) ? params.get('filtre') : 'confirmee';
  const [erreurAction, setErreurAction] = useState('');
  const { donnees, erreur, recharger } = useAdminDonnees(recupererAffaires);

  const visibles = useMemo(() => (donnees || []).filter((a) => filtre === 'tous' || a.statut === filtre), [donnees, filtre]);
  const aff = compteurs?.affaires;

  async function agir(action) {
    setErreurAction('');
    try { await action(); await recharger(); rafraichir(); } catch (err) { setErreurAction(err.message || 'Action impossible.'); }
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem', marginBottom: '1rem' }}>
        <h1 className="esp-titre-page" style={{ margin: 0 }}>Affaires conclues</h1>
        <button type="button" className="btn btn-outline" disabled={!visibles.length} onClick={() => exporterCsv('affaires', [
          { titre: 'Date', valeur: (a) => formatDate(a.date_declaration) }, { titre: 'Fournisseur', valeur: (a) => a.grossiste_nom }, { titre: 'Acheteur', valeur: (a) => a.vendeur_nom },
          { titre: 'Produit', valeur: (a) => a.produit_nom }, { titre: 'Montant', valeur: (a) => a.montant_fcfa }, { titre: 'Statut', valeur: (a) => STATUTS[a.statut]?.texte },
        ], visibles)}><Download size={16} /> Exporter</button>
      </div>

      <p className="esp-aide" style={{ marginBottom: '1rem', maxWidth: '75ch' }}>
        Une affaire est déclarée par l'acheteur ou le fournisseur dans la conversation, puis confirmée par l'autre partie. Elle sert aux statistiques et à la confiance
        (affaires confirmées affichées sur le profil du fournisseur). LOOHOO ne prélève plus de commission : le revenu vient des abonnements, à suivre dans la page{' '}
        <Link to="/f/formules" style={{ textDecoration: 'underline' }}>Formules</Link>.
      </p>

      {aff && (
        <div className="esp-kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: '1rem' }}>
          <div className="esp-carte"><div className="esp-kpi-etiquette">Affaires confirmées</div><div className="esp-kpi-valeur">{aff.confirmees}</div></div>
          <div className="esp-carte"><div className="esp-kpi-etiquette">Volume confirmé</div><div className="esp-kpi-valeur" style={{ fontSize: '1.2rem' }}>{formatPrix(aff.volume_fcfa)}</div></div>
        </div>
      )}

      <div className="adm-onglets">
        {FILTRES.map(([cle, texte]) => (
          <button key={cle} type="button" className={`adm-onglet${filtre === cle ? ' adm-onglet-actif' : ''}`} onClick={() => setParams({ filtre: cle })}>
            {texte}{donnees ? ` (${donnees.filter((a) => cle === 'tous' || a.statut === cle).length})` : ''}
          </button>
        ))}
      </div>

      {(erreur || erreurAction) && <p role="alert" style={{ color: 'var(--loo-rouge)', fontWeight: 600 }}>{erreur || erreurAction}</p>}
      {donnees === undefined && <div className="loo-squelette" style={{ height: '200px' }} />}
      {donnees && visibles.length === 0 && <p style={{ opacity: 0.7 }}>Aucune affaire dans cette catégorie.</p>}

      {visibles.length > 0 && (
        <div className="esp-carte adm-defile" style={{ padding: 0 }}>
          <table className="adm-table">
            <thead><tr><th>Date</th><th>Fournisseur</th><th>Acheteur</th><th>Montant</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody>
              {visibles.map((a) => {
                const st = STATUTS[a.statut] || STATUTS.proposee;
                return (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(a.date_declaration)}<div className="esp-aide">par {a.declaree_par === 'fournisseur' ? 'le fournisseur' : "l'acheteur"}</div></td>
                    <td>{a.grossiste_id ? <Link to={`/f/fournisseurs/${a.grossiste_id}`} style={{ textDecoration: 'underline' }}>{a.grossiste_nom}</Link> : a.grossiste_nom}</td>
                    <td>{a.vendeur_nom}{a.produit_nom && <div className="esp-aide">{a.produit_nom}</div>}</td>
                    <td><strong>{formatPrix(a.montant_fcfa)}</strong>{a.description && <div className="esp-aide">{a.description}</div>}</td>
                    <td><span className={`esp-puce ${st.classe}`}>{st.texte}</span></td>
                    <td>
                      <div className="adm-actions">
                        {superAdmin && (a.statut === 'contestee' || a.statut === 'proposee') && (
                          <>
                            <button type="button" className="btn adm-bouton-petit adm-bouton-succes" onClick={() => agir(() => trancherAffaire(a.id, 'confirmee'))}>Confirmer</button>
                            <button type="button" className="btn btn-outline adm-bouton-petit" onClick={() => agir(() => trancherAffaire(a.id, 'annulee'))}>Annuler</button>
                          </>
                        )}
                      </div>
                    </td>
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
