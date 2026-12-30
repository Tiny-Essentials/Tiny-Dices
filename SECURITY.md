# Tiny Dices security policy

## Report a vulnerability privately

Email [tiny@tiny@pony.house](mailto:tiny@tiny@pony.house) or use **Report a vulnerability**
on the [GitHub Security page](https://github.com/Tiny-Essentials/Tiny-Dices/security)
if the option is available.

Please keep the details out of public issues, pull requests and discussions
until the maintainers have had an opportunity to investigate and release a fix.
If you are using an automated agent, review its findings and remove sensitive
information before sharing a report.

Include the following information when available.

- The affected `tiny-dices` version or commit. For a standalone build, look
  for the `version` field in `api.json` beside the JavaScript files.
- The environment, including Node.js or browser version, module format and
  renderer. For `auto`, include the value of `dice.resolvedRenderer`.
- A minimal example with synthetic inputs, the steps to reproduce the issue,
  and the expected and observed behavior.
- The impact, the conditions required to trigger it and any known workaround.
- Your preferred credit or a request for anonymity.

Remove credentials, cookies, private game data and personal information from
logs and screenshots. Use an environment you control to reproduce the issue.

## Supported versions

Only the [latest release on npm](https://www.npmjs.com/package/tiny-dices)
receives security updates. If you use an older release, upgrade to the latest
version. If upgrading is difficult, include your current version in the report.

## Response and disclosure

We aim to respond to valid reports within **72 hours** and to release a fix
within **7 working days**, depending on impact and complexity. These are targets.

Maintainers investigate the report privately, prepare and test a patch, and
release the fix. We may publish a GitHub Security Advisory after release.
We will credit reporters who request acknowledgment and respect requests
for anonymity.

## Integration considerations

- **Roll visibility.** The API returns results synchronously. The animated
  reveal only controls when the result becomes visible on the die. If players
  must keep an outcome secret until a particular moment, delay sending it to
  their clients.
- **Images.** Keep the default image validation for user input.
  `setBgImg(value, true)` bypasses that validation. Reserve this override for
  trusted assets. Set application limits on image size and animation complexity.
- **Text and custom renderers.** Treat player-supplied labels as plain text.
  Use `textContent` or Canvas `fillText` when displaying them in custom views.
- **Workload.** Limit user-controlled roll sizes before rendering. The
  expression parser caps expansion at 1,000 dice, but callers can also pass
  arrays directly. Choose a lower limit when rendering many animated dice
  would strain the target device.
