# System Monitor

Check a Mac's CPU, memory and startup data volume from an Aides Area.
Requires Aides 0.8.0 or later with host capability `system` version 1 on
the client and server, and a Mac that supports system sampling.

## Setup

1. Install System Monitor from the signed official catalog when available.
   Add it to an Area and enable components there.
2. On the target Mac, enable system resource access in Settings → Devices.
   Keep file access off unless another feature needs it.
3. In the Area, bind Selected Mac to that specific device and enable the
   sample operation. Attach Check system resources to this binding.
4. Select it for the Chat turn. Ask “How much space is available on the
   selected Mac?” or “所选 Mac 的内存压力如何？” Use a local model by default.
   Sharing with a cloud model requires separate consent for this device.

Repeat the binding in each Area as needed. If the target is unavailable, check
its connection and permission, then retry explicitly. After revoking access
on that Mac, grant it again and select the new authorization before retrying.
Check the device each time you change bindings. No substitute Mac is sampled.

## Measurement and privacy

The host reads aggregate counters on demand. CPU is busy ticks divided by
total elapsed ticks across cores, rounded to a whole percentage. A valid
interval is 1–30 seconds. First reads, resets and sleep gaps can require a
second sample. Absent metrics are unknown. Treat an explicit zero as measured.
Memory used estimates non-purgeable anonymous, wired and compressed physical
pages. Memory pressure is reported separately. Used and available bytes refer
to the startup data volume. Other APFS volumes can share free space.

The package has no scripts, network connection, credentials, file access,
process details, automation, writes or dataset. It cannot modify your Mac.
The host uses the device and grant internally. Only the role, UTC timestamp,
status and aggregate measurements are returned. Disable or remove the binding
to stop access for an Area. Uninstalling requires no data migration. Existing
Chat messages and host records follow workspace retention settings.

## Development

Use Node.js 24.12+ and set AIDES_COMPONENT_CLI to the absolute path of the
reviewed components checkout's cli/index.mts. Keep the workflow revision
pinned. This development build needs the host v1 tools with the 0.8.0
compatibility floor. The inherited workflow still requires 0.9.0 and must
be repinned to the reviewed tools revision once it is available upstream.
Run the local checks below with matching tools before release.

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Use the verified ZIP only in an isolated debug workspace. Test two Areas,
a host and a paired Mac with independent grants. Confirm revocation, stale
selection and unavailable capabilities stop access without fallback.

## Resource overview and System snapshot

Attach each page to the same connector as the Skill. The overview shows the
latest reading and up to 12 samples from the last two minutes, newest first.
It refreshes every 5 seconds while visible. The Widget shows a single sample
every 15 seconds while visible and opens the overview. The host schedules
reads and stops on error, loss of visibility or revocation. The trend is
temporary and a previous sample can remain in memory until host eviction.
The display uses local time and decimal GB (one billion bytes). A dash marks
a missing value. The CPU interval is the measured time between counters and
can differ from the refresh interval.

English is the source and fallback. Simplified Chinese covers both pages.
The native system formatter resolves the ui.system.* keys dynamically.
Check normal, empty, denied and error previews for both pages, then test
visibility, revocation and device selection in a disposable workspace.

For an opt-in integration check, use an absolute path to an isolated debug
AidesServer with system v1 and a local test build of the matching CLI.

~~~sh
node scripts/isolated.mjs dist/system-monitor-1.0.0.zip --wait-for-expiry
~~~

This launches a temporary loopback server. It pairs two synthetic identities,
reads aggregate system counters on the local Mac, supplies synthetic readings
for the peer and uses no file grants. It verifies replay denial, an unanswered
probe, revoked and renewed grants, a failed install, and disabled bindings
after a local test upgrade and rollback. The expiry option additionally waits
for the peer registration to become stale. No signed catalog is contacted.
