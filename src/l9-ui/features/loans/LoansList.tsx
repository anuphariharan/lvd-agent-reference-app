// L9: shows what the API says. It computes no totals and judges no eligibility.
import { useCallback, useEffect, useState } from "react";
import type { Fees, Loan } from "@schema/loans";
import { formatDueDate } from "@utils/dates";
import { formatCents } from "@utils/fees";
import { apiClient } from "../../services/api-client";

export function LoansList({ token, changes }: { token: string; changes: number }) {
  const [data, setData] = useState<{ loans: Loan[]; fees: Fees }>();
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    const api = apiClient(token);
    const [{ loans }, fees] = await Promise.all([api.loans(), api.fees()]);
    setData({ loans, fees });
  }, [token]);

  useEffect(() => {
    load().catch((error: Error) => setNotice(error.message));
  }, [load, changes]);

  async function renew(loan: Loan) {
    try {
      const result = await apiClient(token).renew(loan.id);
      setNotice(result.ok ? `Renewed ${loan.title}.` : `${loan.title}: ${result.message}`);
      await load();
    } catch (error) {
      setNotice((error as Error).message);
    }
  }

  return (
    <section aria-labelledby="loans-heading">
      <h2 id="loans-heading">Your loans</h2>
      {!data ? (
        <p>Loading…</p>
      ) : (
        <>
          <ul className="loans">
            {data.loans.map((loan) => (
              <li key={loan.id}>
                <div>
                  <strong>{loan.title}</strong>
                  <small>{loan.author} · due {formatDueDate(loan.dueDate)} · renewed {loan.renewalCount}×</small>
                </div>
                <button onClick={() => renew(loan)}>Renew</button>
              </li>
            ))}
          </ul>
          <p>Fees owed: {formatCents(data.fees.totalCents)}</p>
        </>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
