---
status: accepted
---
# Audit events are stored as kind plus operands, not prose

Route handlers used to compose English sentences and the client reverse-parsed them with regexes to translate them. New Audit events store an event kind and a JSON object of operands; the client renders them from locale keys. Existing rows keep their English `action` text and are rendered raw. No migration of old rows.
