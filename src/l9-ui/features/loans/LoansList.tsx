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
          <p className="owed">Fees owed: <b>{formatCents(data.fees.totalCents)}</b></p>
          <div className="cards">
            {data.loans.map((loan) => (
              <article key={loan.id}>
                <p className="due">Due {formatDueDate(loan.dueDate)}</p>
                <h3>{loan.title}</h3>
                <p>{loan.author}</p>
                <button onClick={() => renew(loan)}>Renew</button>
                <small>Renewed {loan.renewalCount}×</small>
              </article>
            ))}
          </div>
        </>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
