// L9: the only place that knows HTTP. It depends on L5's contract, not its code (A6).
import { API, type FeesResponse, type LoansResponse, type RenewResponse } from "@api/contract/api-contract";

export async function call(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(path, { ...init, headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error("The lending desk is not answering. Please try again.");
  return res;
}

const json = async <T>(response: Promise<Response>) => (await (await response).json()) as T;

export const apiClient = (token: string) => ({
  loans: () => json<LoansResponse>(call(token, API.loans)),
  fees: () => json<FeesResponse>(call(token, API.fees)),
  renew: (loanId: string) => json<RenewResponse>(call(token, API.renew(loanId), { method: "POST" })),
});
