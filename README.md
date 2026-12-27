# System Monitor

## Overview

Use System Monitor to check CPU usage, memory pressure and free space on a
Mac from an Aides Area. You choose the workspace host or a paired Mac.
The component reads aggregate counters and cannot inspect individual
processes or change the Mac.

## Features

- Ask **Check system resources** for a single reading in Chat. The reply
  identifies the Mac by role and gives the time in UTC. The temporary card
  shows the sample time, CPU status, memory pressure and, when available,
  CPU percentage, measurement interval and free space in bytes. Expanding
  the card or reopening Chat never requests another reading. Choose
  **Open in component** to view the trend on the same authorized binding.
- Open **Resource overview** to see up to 12 readings from the last two
  minutes, newest first. It refreshes every 5 seconds while visible.
- Use the **System snapshot** Widget to check CPU usage and memory pressure
  every 15 seconds while visible. Open the overview from the Widget for
  more detail. In **Edit widgets**, choose small, medium (default) or large.
  The preview uses fixed examples and never samples a Mac.
- 在「编辑小组件」中为「系统快照」选择小号、中号（默认）或大号。预览只使用
  示例，不会读取 Mac。将小组件添加到仪表盘后，只有获得授权且小组件可见时才会采样。

The host stops refreshing a page when you hide it, an error occurs or
access is revoked. The trend is temporary. A reading can remain in memory
until the host clears it. Both pages show local time and support English
and Simplified Chinese. English is the fallback.

## Getting started

1. Install System Monitor from the official signed Aides catalog. Add it
   to an Area. You can turn individual features on or off in its settings.
2. On the Mac you want to check, enable system resource access in
   **Settings → Devices**. File access can stay off.
3. In the Area, bind **Selected Mac** to that device and enable the
   `sample` operation. Attach the Skill, overview and Widget to this binding.
4. Open **Resource overview** or select **Check system resources** with
   that binding for a Chat turn. Use a local model unless you have
   explicitly approved sharing with a cloud model for this Mac.

Repeat the binding in each Area as needed. If the Mac is unavailable, check
its connection and permissions, then retry explicitly. Aides will not sample
a different Mac. After revocation, grant access again on the target Mac and
select the new authorization in the Area before retrying.

## Examples

- Ask “How much space is available on the selected Mac?” Check the available
  space on the startup data volume. Other APFS volumes can share that space.
  The overview uses decimal GB (1 GB = 1,000,000,000 bytes).
- Ask “所选 Mac 的内存压力如何？” to check memory pressure. The separate memory
  usage estimate counts non-purgeable anonymous, wired and compressed
  physical pages.
- If CPU shows **Collecting…** after waking the Mac, keep the overview open
  for another sample. CPU usage is the share of busy ticks across all cores,
  rounded to a whole percentage. The measured interval is 1–30 seconds and
  can differ from the refresh interval. A first reading or a counter reset
  can also require a second sample.

A dash means the value is unavailable. A displayed zero is a measurement.

## Requirements

Use Aides 0.8.6 or later with `system`, `chatSummary` and `widgetPresentation` v1 on
both client and server. The selected Mac must support system sampling and
be reachable. Chat requires a configured model. No separate account is needed.

## Permissions

The host checks the selected device and its grant before reading counters.
Only the device role, UTC timestamp, status and aggregate readings are
returned. A cloud model needs separate sharing consent for that device and
selection for the current turn.

The package has no scripts, network connection, credentials, file access,
automation, writes or dataset. Disable or remove the binding to stop access
in an Area. Uninstalling requires no migration. Existing Chat messages and
host records follow workspace retention settings.

## Development

Use Node.js 24.12+ and set `AIDES_COMPONENT_CLI` to the absolute path of the
reviewed components checkout's `cli/index.mts`. Pin both workflows to the
same tools revision with Chat summary and Widget presentation support for Aides 0.8.6.
Run the local checks below with matching tools before release.

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-chat.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Use the verified ZIP only in an isolated debug workspace. Test two Areas,
a host and a paired Mac with independent grants. Confirm revocation, stale
selection and unavailable capabilities stop access without fallback.

The native system formatter resolves the `ui.system.*` keys dynamically.
Check normal, empty, denied and error previews for both pages, then test
visibility, revocation and device selection in a disposable workspace.

For an opt-in integration check, set `AIDES_DEBUG_SERVER` to the absolute
path of an isolated debug AidesServer with system, chatSummary and widgetPresentation v1. Keep
`AIDES_COMPONENT_CLI` set to the matching CLI.

~~~sh
node scripts/isolated.mjs dist/system-monitor-1.1.0.zip --wait-for-expiry
~~~

This launches a temporary loopback server. It pairs two synthetic identities,
reads aggregate system counters on the local Mac, supplies synthetic readings
for the peer and uses no file grants. It checks that retired pause requests
fail and the overview and Widget can be turned off independently. It also
verifies replay denial, an unanswered
probe, revoked and renewed grants, a failed install, and disabled bindings
after a local test upgrade and rollback. The expiry option additionally waits
for the peer registration to become stale. No signed catalog is contacted.

## Contributing

Follow the [contribution guide](CONTRIBUTING.md) and [development checklist](AGENTS.md).
Include a synthetic regression case, permission and compatibility notes and
the verified ZIP digest. Keep generated archives out of Git. Official GitHub
Releases document changes only. Independent forks manage their own releases.

## License

[MIT](LICENSE). Retain the copyright and permission notice in copies.
