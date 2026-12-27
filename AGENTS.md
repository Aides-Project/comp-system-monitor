# System Monitor development

Read the README, manifest, Skill, connector and tests before editing. Use the
same reviewed full tools commit for both workflows. Keep schema 1, Aides 0.8.6
or later and host system, chatSummary and widgetPresentation v1. Run every README check against
clean files.

Keep system.sample a single read with strict empty input. Use only the startup
slot selected in a native binding. The host owns grants, target checks, cloud
consent, rate limits and the counters. Add no scripts, HTTP, file permissions,
device identifiers, background jobs, automation or persisted samples. Use
synthetic fixtures, never production accounts or personal data.

Keep all runtime files under component/. Test changes to supported callers,
output bounds, unknown fields, missing data, reset, denial, stale devices,
revocation and explicit selection in a disposable debug host. Update tests,
docs, compatibility and changelog with every behavior change. Review the ZIP
contents and digest. If storage ever changes, design backup, copy migration,
conflict checks, verification and rollback first.

Publish only with separate explicit permission through the official signed
catalog. A tag, a fork or a matching component ID grants no privileges.

Use presentation 4, one samples data source per page, no actions and no
package timers. Keep locales/en.json complete. Include the eight dynamic
ui.system.* keys in translations. Use `ui.<field>.<enum>` for Chat and keep
the seven approved fields in overview. Test raw Chat units alongside native
preformatted readings. Check the Widget target and accessible
labels in English and Simplified Chinese with narrow widths and large type.
