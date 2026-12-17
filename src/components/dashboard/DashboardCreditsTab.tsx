import React, { useState } from 'react';
import { CreditCard, Plus } from 'lucide-react';
import { useWemantche } from '../../context/WemantcheContext';
import { CREDIT_PACKS } from '../../data/defaultData';

export function DashboardCreditsTab() {
  const { creditsBalance, transactions, purchaseCredits } = useWemantche();
  const [filterType, setFilterType] = useState<'all' | 'credit' | 'debit'>('all');

  const filteredTx = transactions.filter((tx) => {
    if (filterType === 'credit') return tx.amount >= 0;
    if (filterType === 'debit') return tx.amount < 0;
    return true;
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Credit Packs */}
      <section className="lg:col-span-5 bg-white p-6 rounded-2xl border border-[#DCE7F0] space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#0B1F33] flex items-center gap-2">
              <CreditCard size={17} className="text-[#0057B8]" />
              <span>Recharger des crédits</span>
            </h2>
            <p className="text-xs text-[#5B7083]">
              Barème officiel : 1 crédit = 10 FCFA. Utilisable pour l&apos;import PDF/Word, l&apos;amélioration IA, le score ATS et la préparation d&apos;entretien.
            </p>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-[#EAF2F8] border border-[#DCE7F0] text-right shrink-0">
            <div className="text-lg font-extrabold text-[#0057B8] font-mono tabular-nums">
              {creditsBalance}
            </div>
            <div className="text-[10px] font-medium text-[#5B7083]">Crédits</div>
          </div>
        </div>

        <div className="space-y-2.5">
          {CREDIT_PACKS.map((pack) => (
            <div
              key={pack.id}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-xs"
            >
              <div>
                <div className="font-bold text-[#0B1F33] font-mono tabular-nums">
                  {pack.credits} crédits
                </div>
                <div className="text-[#5B7083]">Pack {pack.label}</div>
              </div>
              <button
                type="button"
                onClick={() => purchaseCredits(pack.credits, pack.price, pack.label)}
                className="px-3.5 py-2 bg-gradient-to-r from-[#0057B8] to-[#063B73] hover:from-[#063B73] hover:to-[#0057B8] text-white font-semibold rounded-full font-mono tabular-nums inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus size={12} />
                <span>{pack.price.toLocaleString('fr-FR')} FCFA</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Transaction Ledger */}
      <section className="lg:col-span-7 bg-white p-6 rounded-2xl border border-[#DCE7F0] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0B1F33]">
              Historique des opérations
            </h2>
            <p className="text-xs text-[#5B7083]">
              Suivi complet de vos crédits de bienvenue, recharges et usages IA.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F4F8FC] border border-[#DCE7F0] rounded-full self-start">
            {(
              [
                { id: 'all', label: 'Tout' },
                { id: 'credit', label: 'Ajouts' },
                { id: 'debit', label: 'Dépenses' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterType(opt.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-full cursor-pointer transition-colors ${
                  filterType === opt.id
                    ? 'bg-white text-[#0057B8] shadow-xs'
                    : 'text-[#5B7083] hover:text-[#0B1F33]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <div className="p-8 rounded-xl bg-[#F4F8FC] border border-[#DCE7F0] text-center text-xs text-[#5B7083]">
            Aucune opération enregistrée dans cette catégorie pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE7F0] text-[11px] font-bold uppercase tracking-wider text-[#5B7083]">
                  <th className="py-2.5 pr-3">Libellé</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 pl-3 text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7F0]/70 text-xs">
                {filteredTx.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 pr-3 font-medium text-[#0B1F33]">{tx.label}</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[#5B7083] whitespace-nowrap">
                      {new Date(tx.createdAt).toLocaleDateString('fr-FR')}
                    </td>
                    <td
                      className={`py-3 pl-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        tx.amount >= 0 ? 'text-[#0057B8]' : 'text-[#0B1F33]'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount} cr.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
