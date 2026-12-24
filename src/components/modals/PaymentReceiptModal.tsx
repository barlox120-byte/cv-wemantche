import React from 'react';
import { Printer, X } from 'lucide-react';
import type { FedapayPaymentRecord, UserAccount } from '../../types/wemantche';

interface PaymentReceiptModalProps {
  payment: FedapayPaymentRecord;
  user: UserAccount | null;
  onClose: () => void;
}

export function PaymentReceiptModal({
  payment,
  user,
  onClose,
}: PaymentReceiptModalProps) {
  const paidDate = new Date(payment.paidAt || payment.createdAt).toLocaleDateString(
    'fr-FR',
    { day: '2-digit', month: 'long', year: 'numeric' }
  );
  const receiptNumber = `WM-${String(payment.fedapayTxId || payment.id).slice(-8).toUpperCase()}`;

  const label = payment.packId?.startsWith('sub:')
    ? `Pass / Formule Wemantche (${payment.packId.replace('sub:', '').replace(/_/g, ' ')})`
    : `Pack de crédits modèles (${payment.credits} cr.)`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050A38]/55 backdrop-blur-xs flex items-center justify-center p-4 receipt-print-root"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white rounded-2xl border border-[#DCE7F0] shadow-2xl overflow-hidden receipt-print-sheet"
      >
        <div className="no-print px-5 py-3.5 bg-[#F4F8FF] border-b border-[#E1EAF8] flex items-center justify-between gap-3">
          <span className="text-sm font-bold text-[#050A38]">
            Reçu de paiement officiel
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-8 px-3 rounded-lg bg-[#0B56A4] hover:bg-[#082A73] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={13} />
              <span>Imprimer / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le reçu"
              className="w-8 h-8 rounded-lg hover:bg-white text-[#64748B] flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Clean Printable Receipt Sheet */}
        <div className="p-7 sm:p-8 space-y-6 text-[#0F172A] bg-white">
          <div className="flex items-start justify-between gap-4 pb-5 border-b-2 border-[#0B56A4]">
            <div className="space-y-1">
              <div className="font-display text-xl font-extrabold tracking-tight text-[#050A38]">
                Agence Wemantche
              </div>
              <div className="text-xs text-[#64748B] leading-snug">
                Cotonou, République du Bénin
                <br />
                contact@wemantche.com · +229 01 49 48 98 71
              </div>
            </div>
            <div className="text-right space-y-0.5">
              <div className="text-xs font-bold uppercase tracking-[0.08em] text-[#0B56A4]">
                Reçu acquitté
              </div>
              <div className="font-mono text-sm font-bold text-[#050A38]">
                {receiptNumber}
              </div>
              <div className="text-xs text-[#64748B]">{paidDate}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-[#64748B]">Client</div>
              <div className="font-semibold text-[#050A38]">
                {user?.fullName || 'Client Wemantche'}
              </div>
              <div className="text-[#475569]">{user?.email || '—'}</div>
            </div>
            <div className="space-y-1 sm:text-right">
              <div className="font-bold text-[#64748B]">Référence FedaPay</div>
              <div className="font-mono font-semibold text-[#050A38]">
                #{payment.fedapayTxId}
              </div>
              <div className="text-[#475569]">
                Mode : {payment.paymentMode || 'FedaPay'}
              </div>
            </div>
          </div>

          <div className="border border-[#E2E8F0] rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="py-2.5 px-4 font-semibold">Désignation</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Montant</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-3.5 px-4 text-[#0F172A] font-medium">{label}</td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-[#050A38] whitespace-nowrap">
                    {payment.amountXof.toLocaleString('fr-FR')} {payment.currency || 'XOF'}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="bg-[#EFF6FF] border-t border-[#DCE9FD]">
                  <td className="py-3 px-4 font-bold text-[#050A38]">
                    Total payé (TTC · paiement unique)
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-sm font-extrabold tabular-nums text-[#0B56A4] whitespace-nowrap">
                    {payment.amountXof.toLocaleString('fr-FR')} {payment.currency || 'XOF'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-[11px] text-[#64748B] leading-relaxed">
            Paiement unique sans prélèvement automatique traité via FedaPay. Ce document
            tient lieu de justificatif d’achat numérique émis par l’Agence Wemantche.
          </p>
        </div>
      </div>
    </div>
  );
}
