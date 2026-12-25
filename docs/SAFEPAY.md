# Card payments (Safepay)

The code is finished and **switched off**. It turns on when the four keys below are
in Vercel. Until then customers and providers see nothing about card payments.

## Before real money: ask Safepay first

Safepay's own FAQ says it **does not support split payments**, and that a marketplace
must email **support@getsafepay.com** and explain how it works before it is set up.
Rego is a marketplace. All card money arrives in Rego's bank account, and Rego has to
send each provider their part. Ask them:

1. Is a tourism marketplace that collects for hotels, guides and drivers allowed?
2. Which documents do you need for a single-member company (SMC-PVT) LTD?
3. What is the fee per card payment, and is it returned when we refund?

Also decide, and put in the provider agreement and the refund policy:

- who bears the Safepay fee and what Rego keeps;
- how many days after the trip (or the payment) a provider is paid;
- who pays the guest back when a provider cancels after being paid.

A lawyer or accountant should look at holding other people's money before you go live.

## Turning on the test version

1. **Supabase → SQL Editor**: run `supabase/phase147-online-payments.sql`. The last
   table should list 2 tables and 8 triggers.
2. Open a test account at <https://sandbox.api.getsafepay.com/dashboard/login>.
3. **Vercel → Project → Settings → Environment Variables** (Production). Type them
   there yourself; never put them in a chat, an email or a file in this project.

   | Name | Value |
   | --- | --- |
   | `SAFEPAY_ENV` | `sandbox` |
   | `SAFEPAY_API_KEY` | starts with `sec_` – Developers → API |
   | `SAFEPAY_SECRET_KEY` | the secret key beside it |
   | `SAFEPAY_WEBHOOK_SECRET` | Developers → Endpoints → View shared secret |
   | `SAFEPAY_TEST_EMAILS` | the traveller and provider accounts you test with, comma between |

4. In Safepay: **Developers → Endpoints → Add an endpoint**
   `https://rego.services/api/payments/safepay/webhook`, version **2.0.0**, events
   `payment.succeeded`, `payment.failed`, `payment.refunded`, `void.succeeded`.
5. Redeploy. Sign in with the test **provider** → Payment settings → tick "Accept card
   payments through Rego". Sign in with the test **traveller**, book, choose Card, and use a
   card from <https://safepay-docs.netlify.app/developers/safepay/test-cards>.
6. Check: the booking says "Paid by card", the provider sees it as paid, and
   **Admin → Card payments** lists it. Then refund it in Safepay and see it change.

Only the accounts in `SAFEPAY_TEST_EMAILS` can use the test version. Test card numbers are
public, so without that anyone could "pay" for a real room with one.

## Going live

Replace all four values with the ones from the **live** dashboard
(<https://getsafepay.com/dashboard>), set `SAFEPAY_ENV` to `production`, remove
`SAFEPAY_TEST_EMAILS`, add the same webhook address in the live dashboard, and redeploy.
Test and live keys are different, the webhook secret included. If the site moves to
rego.pk, change the webhook address too. Make the first live payment a small one of your own,
and refund it.

To switch it off at any moment: delete `SAFEPAY_ENV` and redeploy.

## Day to day

- **Admin → Card payments → To send**: pay the provider from your bank, then write the
  transfer reference and press "Mark as sent". Rego moves no money by itself.
- **Needs checking**: paid, but something changed – booking cancelled meanwhile, paid twice,
  amount different. It says what to do.
- **Refunds** are made in the Safepay dashboard and appear here on their own.
- Cancelling a paid booking does **not** refund it. Someone has to.

## What can be paid by card

Hotels, homestays, hostels, tour packages, transport, rentals, independent guides,
photographers. In full, or the advance if the provider asks for one. **Not** company guides
(their booking does not record which service was chosen), restaurants, activities, co-working or
expeditions.

## How it is kept safe

- The amount is worked out on the server from the provider's prices. If the booking says less,
  the payment does not start.
- Card numbers are typed on Safepay's page and never reach Rego.
- "Paid" comes only from a signed Safepay message, or from asking Safepay with our key. The
  page a customer returns to is not believed.
- `phase147` also stops a customer's own browser from marking a booking paid, or changing its
  dates after paying. That was possible before, for every payment method.

Code: `src/lib/safepay/`, `src/app/api/payments/safepay/`, `src/app/pay/return/`,
`src/components/admin/admin-online-payments.tsx`. Tests: `tests/safepay.test.ts`.
Written from Safepay's documentation and `@sfpy/node-core` 0.4.0, 23 December 2026. It has been
run against a stand-in for Safepay, **not yet against Safepay itself** – step 5 is that test.
