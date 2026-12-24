# Renew everything

## When to use
The member asks to renew all their books, or "everything I can".

## Steps
1. Call `list_loans`.
2. Call `get_fees`.
3. Call `renew_loan` once for every loan id. The tool decides what is eligible; do not
   skip a loan because you expect a refusal.
4. Report each title as renewed (with its new due date) or not renewed (with the reason).

## Refusal reasons
`fees_owed`, `hold`, `renewal_limit`, `not_found`. Pass on the message that comes with each.
