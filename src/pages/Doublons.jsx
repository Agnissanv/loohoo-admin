import React from 'react';
import { Link } from 'react-router-dom';
import { recupererDoublons } from '../api/admin.js';
import { useAdminDonnees } from '../hooks/useAdminDonnees.js';

const GENRES = { telephone: 'Téléphone partagé', produit: 'Produit en double' };

// Où ouvrir chaque compte ou produit signalé
const lien = (c) => (c.type === 'fournisseur' ? `/f/fournisseurs/${c.id}` : c.type === 'acheteur' ? '/f/acheteurs' : '/f/produits');

// Doublons à vérifier avant de publier ou de vérifier un compte (rapport de test du 22 nov 2026, B3 et B4) :
// un même numéro de téléphone sur plusieurs comptes (fournisseurs et acheteurs), un même produit deux fois chez un fournisseur.
// La comparaison porte sur les 8 derniers chiffres, donc « 0757814848 » et « 2250757814848 » sont reconnus comme le même numéro.
export default function Doublons() {
  const { donnees, erreur } = useAdminDonnees(recupererDoublons);

  return (
    <>
      <h1 className="esp-titre-page">Doublons</h1>
      <p className="esp-aide" style={{ marginBottom: '1rem', maxWidth: '75ch' }}>
        Un même numéro de téléphone sur plusieurs comptes, ou un produit enregistré deux fois chez un fournisseur. Vérifiez chaque cas :
        ce peut être normal (un fournisseur qui achète aussi) ou un compte à fusionner ou à suspendre.
      </p>

      {erreur && <p role="alert" style={{ color: 'var(--loo-rouge)', fontWeight: 600 }}>{erreur}</p>}
      {donnees === undefined && <div className="loo-squelette" style={{ height: '160px' }} />}
      {donnees && donnees.length === 0 && <p className="esp-carte" style={{ color: '#1f7a3d', fontWeight: 600 }}>Aucun doublon détecté.</p>}

      {donnees && donnees.length > 0 && (
        <div className="esp-carte adm-defile" style={{ padding: 0 }}>
          <table className="adm-table">
            <thead><tr><th>Type</th><th>Valeur</th><th>Comptes concernés</th></tr></thead>
            <tbody>
              {donnees.map((d) => (
                <tr key={`${d.genre}-${d.valeur}-${d.comptes?.[0]?.id}`}>
                  <td><span className="esp-puce esp-puce-orange">{GENRES[d.genre] || d.genre}</span></td>
                  <td><strong>{d.valeur}</strong><div className="esp-aide">{d.nb} fois</div></td>
                  <td>
                    {(d.comptes || []).map((c) => (
                      <div key={c.id}>
                        <Link to={lien(c)} style={{ textDecoration: 'underline' }}>{c.nom}</Link>
                        <span className="esp-aide"> · {c.type}{c.type === 'produit' ? ` de ${c.fournisseur}${c.actif === false ? ' (désactivé)' : ''}` : ''}</span>
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
