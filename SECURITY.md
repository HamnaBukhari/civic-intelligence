# Security

Do not put credentials, session cookies, private recordings, personal account data, or exploitable security details in public issues. Use the repository's private vulnerability reporting option if enabled, or contact the maintainer privately through a contact method listed on their GitHub profile.

This is a portfolio source snapshot, not a security certification. Known architectural limits include process-local background jobs, unencrypted Calendar tokens in application metadata, placeholder email delivery, and legacy startup schema/seed behavior. See `docs/OPERATIONS.md` before deployment.

Keep provider keys server-side, use a dedicated disposable database for development/tests, and review dependency findings before public deployment.
