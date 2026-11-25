# Docs

- networking-api-requirements.md: every API the frontend needs, in prose and tables. Core sections first, then plans and entitlements, then one section per module.
- openapi.yaml: the OpenAPI 3.1 contract (123 operations + 4 outgoing webhooks). Generated: edit scripts/openapi/{schemas,paths,build}.cjs, then run npm run api:contract (hand edits to the YAML are overwritten). Lint: npx --yes @redocly/cli@1 lint docs/openapi.yaml (0 errors, 3 known warnings).
