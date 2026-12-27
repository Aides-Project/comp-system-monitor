# Changelog

## Unreleased

### Added

- Preview System snapshot in three sizes in English or Simplified Chinese.
  The preview uses synthetic readings and requires no device access.
- 系统快照支持中英文三档尺寸预览，使用合成读数，无需访问设备。

### Upgrade

- This source build requires Aides 0.8.6 or later for the new `connectors/`
  package path. Device bindings and permissions are unchanged.
- 当前开发版使用新的 `connectors/` 目录，要求 Aides 0.8.6 或更高版本，设备绑定和权限不变。

## 1.1.0

### Added

- See a temporary Chat summary for the selected Mac in English or Simplified
  Chinese. Check the sample time, CPU, memory pressure and available startup
  volume space. Open the authorized overview for recent readings.

### Upgrade

- Requires Aides 0.8.3 or later with system v1 and chatSummary v1 on both
  client and server. Chat uses one authorized read and never auto-refreshes.
  No new permissions or data migration are required.

## 1.0.0

### Added

- Check CPU usage, memory pressure and startup volume space on one authorized
  Mac in Chat.
- View recent readings in Resource overview and check CPU usage and memory
  pressure in the System snapshot Widget. Both support English and Simplified
  Chinese and refresh only while visible.

### Upgrade

- Use a client and server with the `system` host capability version 1. Grant
  system resource access on the selected Mac. There is no previous data to migrate.
