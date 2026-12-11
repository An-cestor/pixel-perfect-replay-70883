# Dot Connector
- [ ] Test a real customer payment through voucher delivery before enabling live payments (blocked: customer email/payment steps are not wired; Omada Cloud API address, credentials, and package mappings are missing).
- [x] Replace unsafe Flutterwave response assertions with runtime validation and regression tests.
- [x] Connect existing Telegram bot (verified @Dot_Connector_bot).
- [x] Connect persistent database (Lovable Cloud).
- [x] Implement customer Telegram menus and database-backed package selection.
- [x] Replace MenuBuilder with Dot Connector (authenticated public endpoint and Telegram registration verified).
- [ ] Verify customer /start and menu delivery in Telegram (waiting for a real Telegram interaction).
- [ ] Flutterwave verification and idempotent purchases (connection card was cancelled; existing account not linked).
- [ ] Omada voucher issuance and balances (remote access confirmed; requires HTTPS address, credentials and verified API).
- [ ] Scheduled 80% monitoring and retry delivery (requires verified live Omada usage API; notification storage is prepared).
- [x] Authorize and deliver the private Telegram administrator menu (Chat ID 7075288496 verified; administrator menu delivered).
- [ ] Verify administrator button callbacks and complete CSV exports (waiting for a real button press; payment/controller integrations still required).
- [ ] Verify real purchase and notification workflow (blocked by bot activation and payment/controller connections; security and package tests pass).

- [ ] Verify Omada cloud access supports automated API calls (cloud manager address supplied; Open API availability confirmed; awaiting the application’s displayed access address, then secure credentials and compatible voucher API checks).
- [ ] Obtain the Omada Cloud Open API address (ending in tplinkcloud.com) plus its client credentials, then verify voucher creation and live balance calls.
- [x] Link Flutterwave (connector udc_flutterwave linked and credential verified).
- [ ] Implement payment start, server-side verification and idempotent purchase records; voucher issue stays blocked until Omada is verified.
- [ ] Ask customers for their email before the payment link (confirmed by owner); wire the email step into the purchase flow once voucher delivery is verified.
